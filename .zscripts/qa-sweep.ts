#!/usr/bin/env bun
/**
 * qa-sweep.ts (wave 143) — production-readiness sweep, phase A.
 *
 * Walks the SAME nav plan ui-nav-sweep.ts built (.zscripts/nav-plan.json),
 * but instead of only checking module-switch + overflow, it captures per
 * leaf:
 *   • module actually switched (persisted store, retry once)
 *   • page errors          (agent-browser errors, cleared per leaf)
 *   • console errors       (agent-browser console, cleared per leaf)
 *   • failed API requests  (network requests diffed by request id: any
 *                           non-2xx/3xx /api/ call first seen this leaf)
 *   • horizontal overflow  (page-level)
 *   • render sanity        (main has real content; no error boundary)
 *
 * Results append to .zscripts/qa-results.jsonl; the tail of stdout carries
 * a one-line PASS/FAIL summary per leaf so long runs are resumable by eye.
 *
 * Usage: bun .zscripts/qa-sweep.ts [start] [end]
 * Requires: a signed-in browser (agent-browser) on the console route.
 */
import { $ } from "bun";
import { appendFileSync } from "node:fs";

const OUT = new URL("./qa-results.jsonl", import.meta.url).pathname;
const PLAN_FILE = new URL("./nav-plan.json", import.meta.url).pathname;

const run = async (args: string) => {
  const p = await $`bash -lc ${"agent-browser " + args}`.quiet().nothrow();
  return p.stdout.toString().replace(/^✓ /, "").trim();
};
const oneLine = (js: string) => js.replace(/\s*\n\s*/g, " ");
const ev = async (js: string) => {
  const out = await run(`eval ${JSON.stringify(oneLine(js))}`);
  if (out.startsWith('"') && out.endsWith('"')) { try { return JSON.parse(out); } catch {} }
  return out;
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// results append synchronously: a SIGTERM mid-segment loses nothing
const logRec = (r: any) => appendFileSync(OUT, JSON.stringify(r) + "\n");

const openDrawer = () =>
  ev(`(() => { const open=!!document.querySelector('[role="dialog"][data-state="open"]'); if(open) return 'already'; const h=[...document.querySelectorAll('button')].find(b=>b.querySelector('.lucide-menu')&&b.offsetParent!==null); if(h){h.click(); return 'opened';} return 'no-hamburger'; })()`);

const moduleNow = async (): Promise<string> =>
  (await ev(`(() => { try { const s=JSON.parse(localStorage.getItem('nyansapo-store')||'{}'); return (s&&s.state&&s.state.module)||'?'; } catch(e){ return 'err'; } })()`)).toString().replace(/"/g, "");

const clickLeaf = (label: string) =>
  ev(`(() => { const els=[...document.querySelectorAll('nav button')].filter(e=>e.offsetParent!==null&&e.getAttribute('aria-expanded')===null); const n=els.find(e=>(e.textContent||'').trim()===${JSON.stringify(label)}); if(n){n.click(); return 1;} return 0; })()`);
const expandGroup = (group: string) =>
  ev(`(() => { const els=[...document.querySelectorAll('nav button')].filter(e=>e.offsetParent!==null); const g=els.find(e=>(e.textContent||'').trim()===${JSON.stringify(group)}&&e.getAttribute('aria-expanded')!==null); if(g&&g.getAttribute('aria-expanded')==='false') g.click(); return 1; })()`);

// network request lines look like: [id] METHOD url (Type) status
const netLines = async (): Promise<Map<string, string>> => {
  const out = await run("network requests");
  const m = new Map<string, string>();
  for (const ln of out.split("\n")) {
    const mm = ln.match(/^\[([^\]]+)\]\s+(.*)$/);
    if (mm) m.set(mm[1], ln);
  }
  return m;
};

const clearDiagnostics = async () => { await run("errors --clear"); await run("console --clear"); };
const readErrors = async () => (await run("errors")).split("\n").filter((l) => l.trim() && !l.startsWith("✓"));
const readConsole = async () =>
  (await run("console")).split("\n").filter((l) => /\[error\]|\[warn\]/i.test(l) && !/Download the React DevTools/.test(l));

// Page health: the SPA tab must be on the console (localStorage parses and a
// nav exists). When an OOM/revival window reloads the tab to chrome-error,
// recover: wait for the server, reopen localhost:3000, wait for the console.
const pageHealthy = async (): Promise<boolean> => {
  const r = await ev(`(() => { try { const s=JSON.parse(localStorage.getItem('nyansapo-store')||'{}'); const nav=document.querySelector('nav'); return (s&&s.state&&s.state.session&&nav)?1:0; } catch(e){ return 0; } })()`);
  return r === 1 || r === "1";
};
const waitForApi = async (maxMs = 200000): Promise<void> => {
  const t0 = Date.now();
  while (Date.now() - t0 < maxMs) {
    const h = await $`bash -lc ${"curl -s -o /dev/null -w %{http_code} --max-time 4 http://localhost:3000/api"}`.quiet().nothrow();
    if (h.stdout.toString().trim() === "200") return;
    await sleep(6000);
  }
};
const ensureConsole = async (): Promise<void> => {
  if (await pageHealthy()) return;
  // Recovery on a flapped box: the OOM killer took the tab to chrome-error
  // (or the platform build wiped .next). Free the browser's ~800MB, warm the
  // landing route server-side (a cold "/" compile with Chrome resident is a
  // guaranteed OOM), then reopen with the saved session.
  await run("close");
  await waitForApi();
  const t0 = Date.now();
  while (Date.now() - t0 < 300000) {
    const r = await $`bash -lc ${"curl -s -o /dev/null -w %{http_code} --max-time 120 http://localhost:3000/"}`.quiet().nothrow();
    if (r.stdout.toString().trim() === "200") break;
    await waitForApi(120000);
    await sleep(4000);
  }
  await run("open http://localhost:3000/");
  await run("state load /tmp/qa/head-auth2.json");
  await run("reload");
  for (let k = 0; k < 20; k++) {
    await sleep(2500);
    if (await pageHealthy()) return;
  }
};

type Item = { group: string; label: string };
const plan: Item[] = JSON.parse(await Bun.file(PLAN_FILE).text());
const start = Number(process.argv[2] ?? 0);
const end = Number(process.argv[3] ?? plan.length);

const f = Bun.file(OUT, { append: true });
let pass = 0, fail = 0, consecFail = 0;
let abortAt = -1;
for (let i = start; i < Math.min(end, plan.length); i++) {
  const item = plan[i];
  const t0 = Date.now();
  await ensureConsole();
  await clearDiagnostics();
  const netBefore = await netLines();
  await openDrawer(); await sleep(450);
  if (item.group) { await expandGroup(item.group); await sleep(550); }
  let clicked = await clickLeaf(item.label);
  if (clicked !== 1) {
    await openDrawer(); await sleep(400);
    // after a mid-sweep reload the app needs a beat to render its nav
    await ev(`(() => new Promise(r => { const t0=Date.now(); const iv=setInterval(()=>{ if(document.querySelectorAll('nav button').length>3||Date.now()-t0>9000){clearInterval(iv);r(1);} },250); }))()`);
    clicked = await clickLeaf(item.label);
  }
  await sleep(2400);

  const mod = await moduleNow();
  const netAfter = await netLines();
  const newReqs: string[] = [];
  for (const [id, ln] of netAfter) if (!netBefore.has(id)) newReqs.push(ln);
  const apiFails = newReqs.filter((ln) => /\/api\//.test(ln) && !/\)\s+(2\d\d|3\d\d|101|pending|-)$/.test(ln.trim()));
  const pageErrors = await readErrors();
  const consoleErrs = await readConsole();
  const metrics = await ev(`(() => {
    const vw=window.innerWidth;
    const over=Math.round(document.documentElement.scrollWidth-vw);
    const host=document.querySelector('main')||document.body;
    const txt=(host&&host.textContent||'').trim();
    const boundary=/Application error|Something went wrong|Unhandled Runtime Error/i.test(document.body.innerText||'');
    return JSON.stringify({over, mainLen:txt.length, boundary, h1:(document.querySelector('main h1,h2,h3,[role=tablist]')?.textContent||'').trim().slice(0,60)});
  })()`);

  let m: any = {};
  try { m = JSON.parse(metrics); } catch { m = { parseFail: true, raw: String(metrics).slice(0, 120) }; }
  const ok = (clicked === 1 || mod !== "err") && mod !== "err" && m.boundary !== true && (m.mainLen ?? 0) > 80 && pageErrors.length === 0 && apiFails.length === 0;
  ok ? pass++ : fail++;
  consecFail = ok ? 0 : consecFail + 1;
  const rec = { i, ...item, module: mod, clicked: clicked === 1, h1: m.h1 ?? "", over: m.over ?? -1, mainLen: m.mainLen ?? -1, boundary: !!m.boundary, pageErrors, consoleErrs: consoleErrs.slice(0, 4), apiFails: apiFails.slice(0, 6), ok, ms: Date.now() - t0 };
  logRec(rec);
  console.log(`[${i}] ${ok ? "PASS" : "FAIL"} ${item.group ? item.group + " > " : ""}${item.label} (m=${mod} over=${rec.over} len=${rec.mainLen} errs=${pageErrors.length} apiFail=${apiFails.length}${apiFails.length ? " :: " + apiFails[0].slice(0, 110) : ""}${pageErrors.length ? " :: " + pageErrors[0].slice(0, 110) : ""})`);
  if (consecFail >= 3) { abortAt = i + 1; break; }
}
if (abortAt >= 0) console.log(`SWEEP ABORT next=${Math.min(abortAt, plan.length)} consecFail=3`);
else console.log(`SWEEP DONE start=${start} end=${Math.min(end, plan.length)} plan=${plan.length} pass=${pass} fail=${fail}`);
