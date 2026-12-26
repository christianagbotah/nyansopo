import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cwd } from "node:process";

/* ── Wave 91 · Schema-aware data import ──────────────────────────────────
 * Schools arriving with an existing database upload it (CSV per table — the
 * universal export format — or a SQLite .db file). We ANALYSE the schema:
 * column headers are scored against Nyansapo entity profiles (students,
 * staff, classrooms) using synonym matching, the best entity per table is
 * chosen, and a column→field mapping is proposed with a confidence score.
 * The operator can correct the mapping in the UI before anything is written.
 * ──────────────────────────────────────────────────────────────────────── */

export type FieldDef = {
  field: string;
  label: string;
  synonyms: string[];
  required?: boolean;
};

export type EntityProfile = {
  entity: "students" | "staff" | "classrooms";
  label: string;
  fields: FieldDef[];
  /** wave 149 — required field → other fields whose presence satisfies it.
   *  Real school exports rarely split names the way the schema does: a
   *  students table with ONE `pupil_name` column satisfies both the
   *  firstName and lastName requirements via its fullName match, and a
   *  staff table with first_name/last_name satisfies fullName. */
  alternatives?: Record<string, string[]>;
};

export const PROFILES: EntityProfile[] = [
  {
    entity: "students", label: "Students",
    alternatives: { firstName: ["fullName"], lastName: ["fullName"] },
    fields: [
      { field: "fullName", label: "Full name (one column)", synonyms: ["full name", "fullname", "name", "pupil name", "student name", "child name", "learner name"] },
      { field: "firstName", label: "First name", synonyms: ["first name", "firstname", "fname", "given name"], required: true },
      { field: "lastName", label: "Last name / surname", synonyms: ["last name", "lastname", "surname", "lname", "family name"], required: true },
      { field: "otherNames", label: "Other names", synonyms: ["middle name", "other names", "othername", "middlename"] },
      { field: "gender", label: "Gender", synonyms: ["gender", "sex"], required: true },
      { field: "dateOfBirth", label: "Date of birth", synonyms: ["date of birth", "dob", "birthdate", "birth date", "born"] },
      { field: "classroomName", label: "Class / grade / form", synonyms: ["class", "classroom", "class name", "grade", "form", "level", "std", "standard"] },
      { field: "guardianName", label: "Guardian / parent name", synonyms: ["guardian name", "guardian", "parent name", "parent", "father name", "mother name"] },
      { field: "guardianPhone", label: "Guardian / parent phone", synonyms: ["guardian phone", "parent phone", "parent contact", "contact", "phone", "telephone", "tel", "mobile"] },
      { field: "guardianEmail", label: "Guardian email", synonyms: ["guardian email", "parent email", "email", "mail"] },
      { field: "admissionNumber", label: "Admission number (external)", synonyms: ["admission number", "admission no", "adm no", "student id", "index number", "id number"] },
      { field: "residenceType", label: "Boarding / day", synonyms: ["residence", "boarding", "day or boarding", "residency"] },
      { field: "hometown", label: "Hometown", synonyms: ["hometown", "home town", "village", "town"] },
      { field: "previousSchool", label: "Previous school", synonyms: ["previous school", "last school", "former school"] },
    ],
  },
  {
    entity: "staff", label: "Staff",
    alternatives: { fullName: ["firstName", "lastName"] },
    fields: [
      { field: "fullName", label: "Full name", synonyms: ["full name", "name", "staff name", "teacher name", "teacher"], required: true },
      { field: "firstName", label: "First name", synonyms: ["first name", "firstname", "fname", "given name"] },
      { field: "lastName", label: "Last name / surname", synonyms: ["last name", "lastname", "surname", "family name"] },
      { field: "role", label: "Role / position", synonyms: ["role", "position", "title", "designation", "job"] },
      { field: "phone", label: "Phone", synonyms: ["phone", "telephone", "tel", "mobile", "contact"] },
      { field: "email", label: "Email", synonyms: ["email", "mail"] },
      { field: "category", label: "Category", synonyms: ["category", "staff type", "type"] },
      { field: "qualification", label: "Qualification", synonyms: ["qualification", "degree", "certificate", "education"] },
      { field: "staffCode", label: "Staff ID", synonyms: ["staff id", "staff code", "employee id", "id number"] },
    ],
  },
  {
    entity: "classrooms", label: "Classrooms",
    fields: [
      { field: "name", label: "Class name", synonyms: ["class", "class name", "classroom", "name", "grade", "form"], required: true },
      { field: "gradeLevel", label: "Grade level", synonyms: ["grade level", "grade", "form", "stage", "level"] },
      { field: "capacity", label: "Capacity", synonyms: ["capacity", "size", "seats", "students"] },
      // wave 149 — the classic `classes` export has a class-teacher column;
      // it is a strong classroom signal (second distinct match) and the
      // importer wires it to a matching staff record when one exists
      { field: "teacherName", label: "Class teacher", synonyms: ["class teacher", "class master", "teacher name", "form tutor", "teacher", "tutor"] },
    ],
  },
];

/* camelCase / snake_case / kebab-case aware header normaliser — "dateOfBirth",
 * "date_of_birth" and "date-of-birth" all normalise to "date of birth" so
 * Prisma-style columns match their human-worded synonyms exactly. */
const norm = (s: string) =>
  s
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_\-./]+/g, " ")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Best field for one column header within a profile: exact synonym 1.0, contains 0.7. */
function matchField(header: string, profile: EntityProfile): { field: string; score: number } | null {
  const h = norm(header);
  if (!h) return null;
  let best: { field: string; score: number } | null = null;
  for (const f of profile.fields) {
    for (const syn of f.synonyms) {
      const n = norm(syn);
      let score = 0;
      if (h === n) score = 1;
      else if (h.split(" ").includes(n) || n.split(" ").includes(h)) score = 0.8;
      else if (h.includes(n) || n.includes(h)) score = 0.6;
      if (score > 0 && (!best || score > best.score)) best = { field: f.field, score };
    }
  }
  return best;
}

export type ColumnMapping = { source: string; target: string | null; label: string };
export type TableAnalysis = {
  file: string;
  rows: number;
  entity: EntityProfile["entity"] | "ignore";
  entityLabel: string;
  confidence: number; // 0..1
  mapping: ColumnMapping[];
  unmapped: string[];
  sample: Record<string, string>[]; // first rows, original headers
};

/** Score one table's headers against every profile; pick the best.
 *  Scoring guards against greedy one-synonym profiles (a "name" synonym would
 *  otherwise let a 3-field profile outscore a 13-field one): coverage counts
 *  DISTINCT target fields matched, capped at 1, and required fields must all
 *  be present for the table to be importable at all — plus (wave 146) at
 *  least TWO distinct fields must match, so an audit log whose only hook is
 *  a name-ish column is never offered as classrooms. (wave 149) A required
 *  field is also satisfied by any `alternatives` field that matched — one
 *  `pupil_name` column satisfies both firstName and lastName. */
export function analyzeTable(file: string, columns: string[], sample: Record<string, string>[]): TableAnalysis {
  let bestProfile: EntityProfile | null = null;
  let bestScore = 0;
  let bestDistinct = 0;
  let bestMapping: ColumnMapping[] = [];
  for (const profile of PROFILES) {
    const mapping: ColumnMapping[] = columns.map((c) => {
      const m = matchField(c, profile);
      const label = m ? profile.fields.find((f) => f.field === m.field)?.label ?? m.field : "";
      return { source: c, target: m?.field ?? null, label };
    });
    const matchedFields = new Set(mapping.filter((m) => m.target).map((m) => m.target));
    const metWithAlt = (fieldName: string) =>
      matchedFields.has(fieldName) || (profile.alternatives?.[fieldName] ?? []).some((a) => matchedFields.has(a));
    const distinctTargets = matchedFields.size;
    const matchedRequired = profile.fields.filter((f) => f.required && metWithAlt(f.field)).length;
    const totalRequired = profile.fields.filter((f) => f.required).length;
    const coverage = Math.min(1, distinctTargets / Math.max(1, profile.fields.length));
    const score = coverage + (totalRequired ? matchedRequired / totalRequired : 0);
    if (score > bestScore) { bestScore = score; bestProfile = profile; bestMapping = mapping; bestDistinct = distinctTargets; }
  }
  const matchedBest = new Set(bestMapping.filter((m) => m.target).map((m) => m.target));
  const metBest = (fieldName: string) =>
    matchedBest.has(fieldName) || (bestProfile?.alternatives?.[fieldName] ?? []).some((a) => matchedBest.has(a));
  const requiredMet = bestProfile ? bestProfile.fields.filter((f) => f.required && metBest(f.field)).length : 0;
  const requiredTotal = bestProfile ? bestProfile.fields.filter((f) => f.required).length : 1;
  const confidence = bestProfile ? Math.min(1, (requiredMet / requiredTotal) * 0.7 + Math.min(1, bestScore / 2) * 0.3) : 0;
  const entity = bestProfile && requiredMet === requiredTotal && bestDistinct >= 2 ? bestProfile.entity : "ignore";
  // dedupe: one source column per target field (first occurrence wins — headers
  // are usually ordered most-specific-first in school exports)
  const seen = new Set<string>();
  const finalMapping = bestMapping.map((m) => {
    if (!m.target || entity === "ignore") return { ...m, target: null };
    if (seen.has(m.target)) return { ...m, target: null };
    seen.add(m.target);
    return m;
  });
  return {
    file,
    rows: sample.length,
    entity,
    entityLabel: bestProfile?.label ?? "Not recognised",
    confidence: Number(confidence.toFixed(2)),
    mapping: entity === "ignore" ? columns.map((c) => ({ source: c, target: null, label: "" })) : finalMapping,
    unmapped: finalMapping.filter((m) => !m.target).map((m) => m.source),
    sample: sample.slice(0, 5),
  };
}

// ── CSV (RFC 4180: quotes, escaped "", CRLF, BOM) ───────────────────────
export function parseCsv(text: string): { columns: string[]; rows: Record<string, string>[] } {
  const clean = text.replace(/^\uFEFF/, "");
  const records: string[][] = [];
  let field = "", row: string[] = [], inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') { if (clean[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
      else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((c) => c.trim() !== "")) records.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); if (row.some((c) => c.trim() !== "")) records.push(row); }
  const columns = (records.shift() ?? []).map((c) => c.trim());
  const rows = records.map((r) => Object.fromEntries(columns.map((c, i) => [c, (r[i] ?? "").trim()])));
  return { columns, rows };
}

// ── SQLite introspection (better-sqlite3) ────────────────────────────────
export function introspectSqlite(filePath: string, onTable?: (done: number, total: number, name: string) => void): { tables: { name: string; columns: string[]; sample: Record<string, string>[] }[] } {
  // dynamic require — only loaded when a .db file is uploaded
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Database = require("better-sqlite3");
  const dbi = new Database(filePath, { readonly: true });
  try {
    const tables = dbi.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[];
    return {
      tables: tables.map(({ name }, i) => {
        onTable?.(i, tables.length, name); // wave 150 — live per-table progress
        const cols = dbi.prepare(`PRAGMA table_info(${JSON.stringify(name)})`).all() as { name: string }[];
        const sample = (dbi.prepare(`SELECT * FROM ${JSON.stringify(name)} LIMIT 2000`).all() as Record<string, unknown>[]).map((r) =>
          Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v == null ? "" : String(v)])),
        );
        return { name, columns: cols.map((c) => c.name), sample };
      }),
    };
  } finally { dbi.close(); }
}

// ── SQL dump parsing (mysqldump / sqlite .dump / pg_dump text exports) ──
// A school's backup is usually ONE .sql file carrying the whole database —
// potentially hundreds of tables. We extract the dialect-independent core:
// CREATE TABLE column lists and INSERT … VALUES tuples (plus PostgreSQL's
// COPY … FROM stdin blocks), then feed every table through the schema-aware
// analyser so students / staff / classrooms are detected and mapped. SET
// statements, triggers, procedures and views are skipped.
export type SqlDumpTable = { name: string; columns: string[]; rows: Record<string, string>[] };

const WS = " \t\r\n\u00a0";

function skipWs(s: string, i: number): number {
  while (i < s.length && WS.includes(s[i])) i++;
  return i;
}

/** Read one identifier at pos — `quoted`, "quoted", [quoted] or bare, dotted
 *  schema-qualified (`db`.`tbl` / public.tbl) — returning the TABLE part. */
function readIdent(s: string, pos: number): { name: string; pos: number } {
  let i = skipWs(s, pos);
  let name = "";
  const q = s[i];
  if (q === "`" || q === '"' || q === "[") {
    const close = q === "[" ? "]" : q;
    i++;
    while (i < s.length && s[i] !== close) { name += s[i]; i++; }
    i++; // closing quote
  } else {
    while (i < s.length && /[0-9A-Za-z_$]/.test(s[i])) { name += s[i]; i++; }
  }
  if (s[i] === ".") return readIdent(s, i + 1); // schema-qualified → keep table
  return { name, pos: i };
}

/** Index of the ')' matching the '(' at open (quote-aware), or -1. */
function matchParen(s: string, open: number): number {
  let depth = 0;
  let quote: string | null = null;
  for (let i = open; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      if (ch === "\\") { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') { quote = ch; continue; }
    if (ch === "(") depth++;
    else if (ch === ")") { depth--; if (!depth) return i; }
  }
  return -1;
}

/** Split s on sep at paren-depth 0, outside string literals. */
function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quote) {
      cur += ch;
      if (ch === "\\") { cur += s[i + 1] ?? ""; i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') { quote = ch; cur += ch; continue; }
    if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === sep && depth <= 0) { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
}

const MYSQL_ESCAPES: Record<string, string> = { n: "\n", r: "\r", t: "\t", "0": "\0", Z: "\x1a", b: "\b" };

/** Unquote one VALUES token (or COPY cell) into a plain string. */
function sqlValue(raw: string): string {
  let v = raw.trim();
  if (!v) return "";
  if (/^null$/i.test(v)) return "";
  // prefixed literals: _binary'…', _utf8mb4'…', N'…', b'0101', x'1F', 0x1F
  const m = /^(?:_\w+|N|x|X|b|B)(['"])/.exec(v);
  if (m) v = v.slice(m[0].length - 1);
  else if (/^0x[0-9a-f]+$/i.test(v)) return v.slice(2);
  const q = v[0];
  if (q === "'" || q === '"') {
    let out = "";
    for (let i = 1; i < v.length; i++) {
      const ch = v[i];
      if (ch === "\\" && q === "'" && i + 1 < v.length) { out += MYSQL_ESCAPES[v[i + 1]] ?? v[i + 1]; i++; continue; }
      if (ch === q) { if (v[i + 1] === q) { out += q; i++; continue; } break; }
      out += ch;
    }
    return out;
  }
  return v; // number / expression → keep raw text
}

const DDL_SKIP = /^(?:primary|foreign|unique|key|constraint|check|index|fulltext|spatial|exclude|create|like|period|partition)\b/i;

/** Column names from the inner text of a CREATE TABLE (…) block. */
function createColumns(inner: string): string[] {
  const cols: string[] = [];
  for (const def of splitTop(inner, ",")) {
    const d = def.trim();
    if (!d || DDL_SKIP.test(d)) continue;
    const { name } = readIdent(d, 0);
    if (name) cols.push(name);
  }
  return cols;
}

/** Parse a full .sql dump text → tables with columns + rows (capped per table).
 *  wave 150 — optional onProgress streams live parse progress (pct 0..1 plus
 *  the table the walk is currently inside) so the import UI can show a real
 *  progress bar while big school dumps are scanned. */
export function parseSqlDump(text: string, rowCap = 2000, onProgress?: (p: { pct: number; table?: string }) => void): SqlDumpTable[] {
  const tables = new Map<string, SqlDumpTable>();
  const tget = (name: string): SqlDumpTable => {
    let t = tables.get(name);
    if (!t) { t = { name, columns: [], rows: [] }; tables.set(name, t); }
    return t;
  };

  // 1) strip comments outside literals: line -- (with the MySQL space rule)
  // and #, and block /* … */ including MySQL /*!…*/ version comments — their
  // SET/charset statements are irrelevant to data extraction.
  let clean = "";
  {
    let quote: string | null = null;
    const stripStep = Math.max(1, Math.ceil(text.length * 0.02));
    let nextStripI = stripStep;
    for (let i = 0; i < text.length; i++) {
      if (onProgress && i >= nextStripI) {
        onProgress({ pct: 0.3 * (i / text.length) });
        nextStripI += stripStep;
      }
      const ch = text[i];
      if (quote) {
        clean += ch;
        if (ch === "\\") { clean += text[i + 1] ?? ""; i++; continue; }
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === "'" || ch === '"') { quote = ch; clean += ch; continue; }
      if (ch === "-" && text[i + 1] === "-" && (i + 2 >= text.length || /\s/.test(text[i + 2]))) {
        while (i < text.length && text[i] !== "\n") i++;
        continue;
      }
      if (ch === "#") { while (i < text.length && text[i] !== "\n") i++; continue; }
      if (ch === "/" && text[i + 1] === "*") {
        i += 2;
        while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++;
        i++;
        continue;
      }
      clean += ch;
    }
  }

  // 2) walk statements (';' outside strings)
  const len = clean.length;
  const stmtEnd = (from: number): number => {
    let quote: string | null = null;
    for (let i = from; i < len; i++) {
      const ch = clean[i];
      if (quote) {
        if (ch === "\\") { i++; continue; }
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === "'" || ch === '"') { quote = ch; continue; }
      if (ch === ";") return i;
    }
    return len;
  };

  let pos = 0;
  let lastTable: string | undefined;
  let nextWalkPct = 0.32;
  while (pos < len) {
    if (onProgress) {
      const pct = 0.3 + 0.7 * (pos / len);
      if (pct >= nextWalkPct) { onProgress({ pct, table: lastTable }); nextWalkPct += 0.02; }
    }
    const semi = stmtEnd(pos);
    const stmt = clean.slice(pos, semi);
    pos = semi + 1;

    // PostgreSQL COPY … FROM stdin; — tab-separated data lines follow the
    // statement, terminated by a lone "\." line.
    const cm = /^\s*COPY\b/i.exec(stmt);
    if (cm) {
      const id = readIdent(stmt, cm[0].length);
      if (id.name) lastTable = id.name;
      let p = skipWs(stmt, id.pos);
      let cols: string[] = [];
      if (stmt[p] === "(") {
        const close = matchParen(stmt, p);
        cols = splitTop(stmt.slice(p + 1, close), ",").map((c) => readIdent(c, 0).name).filter(Boolean);
      }
      if (/FROM\s+stdin/i.test(stmt) && id.name) {
        const t = tget(id.name);
        if (cols.length && !t.columns.length) t.columns = cols;
        const colNames = cols.length ? cols : t.columns;
        let dl = pos; // data starts right after the terminating ';'
        while (dl < len) {
          const nl = clean.indexOf("\n", dl);
          if (nl === -1) break;
          const line = clean.slice(dl, nl);
          dl = nl + 1;
          if (line.trim() === "\\." || line.trim() === ".") break;
          if (!line.trim()) continue;
          if (t.rows.length >= rowCap) { dl = len; break; }
          const row: Record<string, string> = {};
          line.split("\t").forEach((c, idx) => {
            const k = colNames[idx] ?? `c${idx + 1}`;
            row[k] = c === "\\N" ? "" : c.replace(/\\t/g, "\t").replace(/\\n/g, "\n").replace(/\\\\/g, "\\");
          });
          t.rows.push(row);
        }
        pos = dl;
      }
      continue;
    }

    // CREATE TABLE — record the column list (rows arrive via INSERT/COPY)
    const createM = /^\s*CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?/i.exec(stmt);
    if (createM) {
      const id = readIdent(stmt, createM[0].length);
      if (id.name) lastTable = id.name;
      const open = skipWs(stmt, id.pos);
      if (id.name && stmt[open] === "(") {
        const close = matchParen(stmt, open);
        if (close > open) {
          const cols = createColumns(stmt.slice(open + 1, close));
          const t = tget(id.name);
          if (cols.length) t.columns = cols;
        }
      }
      continue;
    }

    // INSERT INTO tbl (cols) VALUES (…),(…); — multi-row aware
    const im = /^\s*INSERT\s+(?:LOW_PRIORITY\s+|DELAYED\s+|HIGH_PRIORITY\s+)?(?:IGNORE\s+)?INTO\s+/i.exec(stmt);
    if (im) {
      const id = readIdent(stmt, im[0].length);
      if (id.name) {
        lastTable = id.name;
        let p = skipWs(stmt, id.pos);
        let cols: string[] = [];
        if (stmt[p] === "(") {
          const close = matchParen(stmt, p);
          cols = splitTop(stmt.slice(p + 1, close), ",").map((c) => readIdent(c, 0).name).filter(Boolean);
          p = skipWs(stmt, close + 1);
        }
        const t = tget(id.name);
        if (cols.length && !t.columns.length) t.columns = cols;
        const colNames = cols.length ? cols : t.columns;
        const vm = /^VALUES?\s*/i.exec(stmt.slice(p));
        if (vm) {
          let vp = p + vm[0].length;
          while (vp < stmt.length) {
            vp = skipWs(stmt, vp);
            if (stmt[vp] !== "(") break; // ON DUPLICATE KEY UPDATE / RETURNING / end
            const close = matchParen(stmt, vp);
            if (close === -1) break;
            if (t.rows.length >= rowCap) break;
            const vals = splitTop(stmt.slice(vp + 1, close), ",");
            const row: Record<string, string> = {};
            vals.forEach((vRaw, idx) => {
              const k = colNames[idx] ?? `c${idx + 1}`;
              row[k] = sqlValue(vRaw);
            });
            if (Object.keys(row).length) t.rows.push(row);
            vp = skipWs(stmt, close + 1);
            if (stmt[vp] === ",") vp++;
          }
        }
      }
    }
  }
  onProgress?.({ pct: 1, table: lastTable });
  return Array.from(tables.values());
}

/** Introspect a plain-text .sql dump file (see parseSqlDump) — same shape as
 *  introspectSqlite so the analyse/run pipeline treats them identically. */
export function introspectSql(filePath: string, onProgress?: (p: { pct: number; table?: string }) => void): { tables: { name: string; columns: string[]; sample: Record<string, string>[] }[] } {
  const dump = parseSqlDump(readFileSync(filePath, "utf8"), 2000, onProgress);
  return { tables: dump.map((t) => ({ name: t.name, columns: t.columns, sample: t.rows })) };
}

// ── upload workspace: upload/imports/<schoolId>/<token>/ ─────────────────
export function importDir(schoolId: string, token: string): string {
  const dir = join(cwd(), "upload", "imports", schoolId, token);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

export function saveAnalysis(schoolId: string, token: string, analysis: TableAnalysis[]): void {
  writeFileSync(join(importDir(schoolId, token), "analysis.json"), JSON.stringify(analysis));
}

export function loadAnalysis(schoolId: string, token: string): TableAnalysis[] | null {
  const p = join(importDir(schoolId, token), "analysis.json");
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, "utf8")); } catch { return null; }
}
