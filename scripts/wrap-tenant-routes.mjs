/* ── Wave 112 · codemod: wrap tenant-capable route handlers ────────────────
 * Rewrites every HTTP verb export in src/app/api/**\/route.ts
 *
 *     export async function GET(req: NextRequest) { … }
 *       ↓
 *     async function GET_impl(req: NextRequest) { … }
 *     export const GET = tenantRoute(GET_impl);
 *
 * so the handler runs inside the request's tenant AsyncLocalStorage scope
 * (see src/lib/tenant-route.ts). AST-based (typescript compiler API): brace
 * counting over 1,200-line handlers is not trusted. Idempotent: files whose
 * verbs are already wrapped (an `export const GET = tenantRoute(` marker or
 * a `_impl` declaration) are left untouched. Excluded paths keep their
 * hand-written semantics (auth/onboard enter tenancy themselves; public and
 * webhook routes never carry a session).
 *
 * Run: node scripts/wrap-tenant-routes.mjs
 * ──────────────────────────────────────────────────────────────────────── */
import ts from "typescript";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const API_DIR = path.join(ROOT, "src", "app", "api");
const VERBS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);
const IMPORT_LINE = 'import { tenantRoute } from "@/lib/tenant-route";\n';

const EXCLUDED = (p) =>
  p.includes(`${path.sep}api${path.sep}auth${path.sep}`) ||
  p.includes(`${path.sep}api${path.sep}onboard${path.sep}`) ||
  p.includes(`${path.sep}api${path.sep}public${path.sep}`) ||
  p.includes(`${path.sep}api${path.sep}webhooks${path.sep}`);

function listRouteFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listRouteFiles(p));
    else if (e.name === "route.ts") out.push(p);
  }
  return out;
}

function wrapFile(file) {
  const rel = path.relative(ROOT, file);
  if (EXCLUDED(rel)) return { skipped: "excluded" };
  const src = fs.readFileSync(file, "utf8");
  if (src.includes("tenantRoute(")) return { skipped: "already-wrapped" };

  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true);
  const decls = [];
  for (const st of sf.statements) {
    if (!ts.isFunctionDeclaration(st) || !st.name || !st.body || !st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    if (!VERBS.has(st.name.text)) continue;
    decls.push({ name: st.name.text, start: st.getStart(sf), end: st.getEnd() });
  }
  if (!decls.length) return { skipped: "no-verb" };

  // single back-to-front pass over the ORIGINAL text: every edit reads and
  // writes original offsets, later (higher-offset) decls first, so no edit
  // shifts a range another edit still needs
  let out = src;
  for (const d of decls.sort((a, b) => b.start - a.start)) {
    const fn = src.slice(d.start, d.end);
    const head = `export async function ${d.name}`;
    if (!fn.startsWith(head)) return { skipped: `unexpected-modifiers@${d.name}` };
    const renamed = `async function ${d.name}_impl` + fn.slice(head.length);
    const after = `\nexport const ${d.name} = tenantRoute(${d.name}_impl);`;
    out = out.slice(0, d.start) + renamed + after + out.slice(d.end);
  }
  out = IMPORT_LINE + out;

  fs.writeFileSync(file, out);
  return { wrapped: decls.map((d) => d.name) };
}

function unwrapFile(file) {
  const src = fs.readFileSync(file, "utf8");
  if (!src.includes("tenantRoute(")) return false;
  let out = src.replace(IMPORT_LINE, "")
    .replace(/\n?export const (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) = tenantRoute\(\w+_impl\);/g, "")
    .replace(/async function (\w+)_implasync function \w+\(/g, "export async function $1(") // legacy glue
    .replace(/async function (\w+)_impl/g, "export async function $1");
  fs.writeFileSync(file, out);
  return true;
}

const UNWRAP = process.argv.includes("--unwrap");
const files = listRouteFiles(API_DIR);
let wrapped = 0, verbs = 0, skipped = 0, unwrapped = 0;
const reasons = {};
for (const f of files) {
  if (UNWRAP) {
    if (unwrapFile(f)) { unwrapped++; console.log(`unwrapped ${path.relative(ROOT, f)}`); }
    continue;
  }
  const r = wrapFile(f);
  if (r.wrapped) {
    wrapped++;
    verbs += r.wrapped.length;
    console.log(`wrapped ${path.relative(ROOT, f)}: ${r.wrapped.join(", ")}`);
  } else {
    skipped++;
    reasons[r.skipped] = (reasons[r.skipped] ?? 0) + 1;
    if (r.skipped !== "excluded" && r.skipped !== "already-wrapped") console.log(`skip ${r.skipped}: ${path.relative(ROOT, f)}`);
  }
}
console.log(`\ndone: ${wrapped}/${files.length} files wrapped (${verbs} handlers), ${skipped} skipped`, reasons);
