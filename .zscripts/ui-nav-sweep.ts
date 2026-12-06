#!/usr/bin/env bun
/**
 * Cross-platform nav sweep (wave 102) — walks the REAL nav tree.
 * Pass 1: enumerate each collapsible group's children via before/after diff
 *         (collapses the group afterwards so later diffs stay clean).
 * Pass 2: click every leaf, verify the module actually switched (persisted
 *         store), retry once, settle, measure page-level horizontal overflow.
 * Usage: bun .zscripts/ui-nav-sweep.ts [start] [end] [--plan-only]
 */
import { $ } from "bun";

const ab = async (args: string) => {
  const p = await $`bash -lc ${"agent-browser " + args}`.quiet().nothrow();
  return p.stdout.toString().replace(/^✓ /, "").trim();
};
// agent-browser receives the raw text as JS source: literal \n bytes are
// invalid tokens there — keep JS single-line.
const oneLine = (js: string) => js.replace(/\s*\n\s*/g, " ");
const abQuiet = async (js: string) => {
  await $`bash -lc ${"agent-browser eval " + JSON.stringify(oneLine(js))}`.quiet().nothrow();
};
const abOut = async (js: string) => {
  const raw = ab(`eval ${JSON.stringify(oneLine(js))}`);
  // agent-browser prints a JS string return value JSON-quoted — unwrap it.
  let out = await raw;
  out = out.replace(/^✓ /, "").trim();
  if (out.startsWith('"') && out.endsWith('"')) {
    try { out = JSON.parse(out); } catch {}
  }
  return out;
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const openDrawer = () =>
  abQuiet(`(() => { const open=!!document.querySelector('[role="dialog"][data-state="open"]'); if(open) return 'already'; const h=[...document.querySelectorAll('button')].find(b=>b.querySelector('.lucide-menu')&&b.offsetParent!==null); if(h){h.click(); return 'opened';} return 'no-hamburger'; })()`);

const TOP_LEAVES = ["Dashboard","Conductor Portal","Admissions & Transfers","MoMo & Payment Links","Transportation","HR & Payroll","Inventory & Stores","School Shop","Finance & Analytics","Accounts & Ledger","Budgets & Fiscal Years","Guidance & Counselling","Gradebook","Homework & Assignments","Results & Report Cards","Early-Warning Radar","Graduation Center","Exams & Reports","Online Exams","Library","SMS Centre","Messages","AI Assistant","My Staff Portal","Users & Access","Audit Trail","Setup & Import"];
const GROUPS = ["Cashier Console","Students","Staff Attendance & Duty","NTC Licences & CPD","Front Office","Fees & Billing","Daily Services & Tuck","Boarding Houses","Attendance","Discipline & Conduct","Health & Sick Bay","Clubs & Societies","Classes & Timetable","Timetable Intelligence","Certificates & Documents","Curriculum & Notes","WAEC Candidacy","Website","Siren & Bells","Office Suite","Settings","EMIS Returns","Sync Center"];

const visibleLeaves = async (): Promise<string[]> => {
  const out = await abOut(`(() => {
    const tops = ${JSON.stringify(TOP_LEAVES)};
    const els=[...document.querySelectorAll('nav button')].filter(e=>e.offsetParent!==null&&e.getAttribute('aria-expanded')===null);
    return JSON.stringify(els.map(e=>(e.textContent||'').trim()).filter(t=>t&&!tops.includes(t)&&!t.startsWith('Collapse sidebar')));
  })()`);
  try { return JSON.parse(out); } catch { return []; }
};

const moduleNow = async (): Promise<string> => {
  const out = await abOut(`(() => { try { const s=JSON.parse(localStorage.getItem('nyansapo-store')||'{}'); return (s&&s.state&&s.state.module)||'?'; } catch(e){ return 'err'; } })()`);
  return out.replace(/"/g, "");
};

// Pass 1 — build the plan
type Item = { group: string; label: string };
// Reuse the saved plan when present (drawer toggle races make re-enumeration
// flaky); only rebuild when explicitly asked with --plan-only.
const PLAN_FILE = new URL("./nav-plan.json", import.meta.url).pathname;
let plan: Item[] = [];
if (!process.argv.includes("--plan-only") && await Bun.file(PLAN_FILE).exists()) {
  plan = JSON.parse(await Bun.file(PLAN_FILE).text());
  console.error(`loaded saved plan (${plan.length} items)`);
} else {
plan = TOP_LEAVES.map((l) => ({ group: "", label: l }));
// normalize: collapse every expanded group so before/after diffs are clean
await openDrawer();
await sleep(450);
await abQuiet(`(() => { const els=[...document.querySelectorAll('nav button')].filter(e=>e.offsetParent!==null&&e.getAttribute('aria-expanded')==='true'); els.forEach(e=>e.click()); return els.length; })()`);
await sleep(500);
for (const g of GROUPS) {
  await openDrawer();
  await sleep(450);
  const before = new Set(await visibleLeaves());
  await abQuiet(`(() => { const els=[...document.querySelectorAll('nav button')].filter(e=>e.offsetParent!==null); const g=els.find(e=>(e.textContent||'').trim()===${JSON.stringify(g)}&&e.getAttribute('aria-expanded')!==null); if(!g) return 'nf'; if(g.getAttribute('aria-expanded')==='false') g.click(); return 'x'; })()`);
  await sleep(650);
  const after = await visibleLeaves();
  const kids = after.filter((t) => !before.has(t));
  for (const k of kids) plan.push({ group: g, label: k });
  // collapse again to keep later diffs clean
  await abQuiet(`(() => { const els=[...document.querySelectorAll('nav button')].filter(e=>e.offsetParent!==null); const g=els.find(e=>(e.textContent||'').trim()===${JSON.stringify(g)}&&e.getAttribute('aria-expanded')===true+'' ); if(g) g.click(); return 1; })()`);
  await sleep(300);
  console.error(`plan: ${g} → ${kids.length} children`);
}
if (process.argv.includes("--plan-only")) {
  await Bun.write(PLAN_FILE, JSON.stringify(plan));
  console.log(JSON.stringify(plan));
  process.exit(0);
}
}

// Pass 2 — sweep
const start = Number(process.argv[2] ?? 0);
const end = Number(process.argv[3] ?? plan.length);
for (let i = start; i < Math.min(end, plan.length); i++) {
  const item = plan[i];
  await openDrawer();
  await sleep(450);
  if (item.group) {
    await abQuiet(`(() => { const els=[...document.querySelectorAll('nav button')].filter(e=>e.offsetParent!==null); const g=els.find(e=>(e.textContent||'').trim()===${JSON.stringify(item.group)}&&e.getAttribute('aria-expanded')!==null); if(g&&g.getAttribute('aria-expanded')==='false') g.click(); return 1; })()`);
    await sleep(550);
  }
  await abQuiet(`(() => { const els=[...document.querySelectorAll('nav button')].filter(e=>e.offsetParent!==null&&e.getAttribute('aria-expanded')===null); const n=els.find(e=>(e.textContent||'').trim()===${JSON.stringify(item.label)}); if(n){n.click(); return 1;} return 0; })()`);
  await sleep(1700);
  // verify the module actually switched; retry once on miss
  let mod = await moduleNow();
  const want = item.group ? null : item.label.toLowerCase().replace(/[^a-z]/g, "");
  const got = mod.toLowerCase().replace(/[^a-z]/g, "");
  if (want && got !== want) {
    await openDrawer();
    await sleep(400);
    await abQuiet(`(() => { const els=[...document.querySelectorAll('nav button')].filter(e=>e.offsetParent!==null&&e.getAttribute('aria-expanded')===null); const n=els.find(e=>(e.textContent||'').trim()===${JSON.stringify(item.label)}); if(n){n.click(); return 1;} return 0; })()`);
    await sleep(1800);
    mod = await moduleNow();
  }
  const rep = await abOut(`(() => {
    const vw=window.innerWidth;
    const over=Math.round(document.documentElement.scrollWidth-vw);
    const off=[];
    for (const el of document.querySelectorAll('main div, main table, main section, main form')) {
      const r=el.getBoundingClientRect();
      if (r.right>vw+2 && r.width>60) {
        const c=(typeof el.className==='string')?el.className.slice(0,110):'';
        const t=(el.textContent||'').trim().slice(0,45);
        off.push({c,t,w:Math.round(r.width)});
        if(off.length>=2)break;
      }
    }
    return JSON.stringify({label:${JSON.stringify(item.label)},module:${JSON.stringify("mod")},over,off});
  })()`);
  console.log(`[${i}] ${item.group ? item.group + " > " : ""}${item.label} (m=${mod}) → ${rep}`);
}
console.log(`plan-total=${plan.length}`);
