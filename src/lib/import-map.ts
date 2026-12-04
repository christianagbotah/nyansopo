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
};

export const PROFILES: EntityProfile[] = [
  {
    entity: "students", label: "Students",
    fields: [
      { field: "firstName", label: "First name", synonyms: ["first name", "firstname", "fname", "other names", "name"], required: true },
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
    fields: [
      { field: "fullName", label: "Full name", synonyms: ["full name", "name", "staff name", "teacher name", "teacher"], required: true },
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
    ],
  },
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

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
 *  be present for the table to be importable at all. */
export function analyzeTable(file: string, columns: string[], sample: Record<string, string>[]): TableAnalysis {
  let bestProfile: EntityProfile | null = null;
  let bestScore = 0;
  let bestMapping: ColumnMapping[] = [];
  for (const profile of PROFILES) {
    const mapping: ColumnMapping[] = columns.map((c) => {
      const m = matchField(c, profile);
      const label = m ? profile.fields.find((f) => f.field === m.field)?.label ?? m.field : "";
      return { source: c, target: m?.field ?? null, label };
    });
    const distinctTargets = new Set(mapping.filter((m) => m.target).map((m) => m.target)).size;
    const matchedRequired = profile.fields.filter((f) => f.required && mapping.some((m) => m.target === f.field)).length;
    const totalRequired = profile.fields.filter((f) => f.required).length;
    const coverage = Math.min(1, distinctTargets / Math.max(1, profile.fields.length));
    const score = coverage + (totalRequired ? matchedRequired / totalRequired : 0);
    if (score > bestScore) { bestScore = score; bestProfile = profile; bestMapping = mapping; }
  }
  const requiredMet = bestProfile ? bestProfile.fields.filter((f) => f.required && bestMapping.some((m) => m.target === f.field)).length : 0;
  const requiredTotal = bestProfile ? bestProfile.fields.filter((f) => f.required).length : 1;
  const confidence = bestProfile ? Math.min(1, (requiredMet / requiredTotal) * 0.7 + Math.min(1, bestScore / 2) * 0.3) : 0;
  const entity = bestProfile && requiredMet === requiredTotal ? bestProfile.entity : "ignore";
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
export function introspectSqlite(filePath: string): { tables: { name: string; columns: string[]; sample: Record<string, string>[] }[] } {
  // dynamic require — only loaded when a .db file is uploaded
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Database = require("better-sqlite3");
  const dbi = new Database(filePath, { readonly: true });
  try {
    const tables = dbi.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[];
    return {
      tables: tables.map(({ name }) => {
        const cols = dbi.prepare(`PRAGMA table_info(${JSON.stringify(name)})`).all() as { name: string }[];
        const sample = (dbi.prepare(`SELECT * FROM ${JSON.stringify(name)} LIMIT 2000`).all() as Record<string, unknown>[]).map((r) =>
          Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v == null ? "" : String(v)])),
        );
        return { name, columns: cols.map((c) => c.name), sample };
      }),
    };
  } finally { dbi.close(); }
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
