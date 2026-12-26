import { tenantRoute } from "@/lib/tenant-route";
import { NextRequest, NextResponse } from "next/server";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { db } from "@/lib/db";
import { opsAuth } from "@/lib/ops-auth";
import { nextStudentIndex } from "@/lib/codes";
import {
  analyzeTable, parseCsv, introspectSqlite, introspectSql, importDir, saveAnalysis, loadAnalysis,
  type TableAnalysis, type EntityProfile,
} from "@/lib/import-map";

/* ── Wave 91 · Schema-aware import — analyse + run ────────────────────────
 * POST { action: "analyze" }  multipart: files[] (CSV tables or a SQLite .db)
 *   → per-table entity suggestion + column mapping + sample rows (token kept)
 * POST { action: "run", token, tables: [{file, entity, mapping}] }
 *   → classrooms / students(+enrollments) / staff created, report returned
 * ──────────────────────────────────────────────────────────────────────── */

export const dynamic = "force-dynamic";

const ROW_CAP = 2000;
const VALID_ENTITIES = new Set(["students", "staff", "classrooms", "ignore"]);

const GH_GRADES: [RegExp, string][] = [
  [/^(kg|creche|crèche|nursery)/i, "KG"], [/^(b|basic|class|grade|p|primary)[\s_-]?1\b/i, "B1"],
  [/^(b|basic|class|grade|p|primary)[\s_-]?2\b/i, "B2"], [/^(b|basic|class|grade|p|primary)[\s_-]?3\b/i, "B3"],
  [/^(b|basic|class|grade|p|primary)[\s_-]?4\b/i, "B4"], [/^(b|basic|class|grade|p|primary)[\s_-]?5\b/i, "B5"],
  [/^(b|basic|class|grade|p|primary)[\s_-]?6\b/i, "B6"], [/^(b|basic|class|grade|jhs)[\s_-]?7\b/i, "B7"],
  [/^(b|basic|class|grade|jhs)[\s_-]?8\b/i, "B8"], [/^(b|basic|class|grade|jhs)[\s_-]?9\b/i, "B9"],
  [/^(shs|year)[\s_-]?1\b/i, "SHS1"], [/^(shs|year)[\s_-]?2\b/i, "SHS2"], [/^(shs|year)[\s_-]?3\b/i, "SHS3"],
];
function gradeFromName(name: string): string {
  for (const [re, g] of GH_GRADES) if (re.test(name.trim())) return g;
  return "B1";
}
const normGender = (v: string): string | null => {
  const s = v.trim().toLowerCase();
  if (["m", "male", "boy", "man"].includes(s)) return "M";
  if (["f", "female", "girl", "woman"].includes(s)) return "F";
  return null;
};
const ROLE_MAP: [RegExp, string][] = [
  [/head|principal|director/i, "HEADTEACHER"], [/accountant|bursar|finance/i, "ACCOUNTANT"],
  [/assist/i, "ASSISTANT"], [/teacher|tutor|instructor/i, "TEACHER"],
];

async function POST_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "POST", { perms: ["students.manage"] });
  if (!auth.ok) return auth.res;

  const contentType = req.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) return analyze(req, schoolId);
  const body = await req.json().catch(() => ({}));
  if (body.action === "onboard-done") {
    await db.schoolSetting.upsert({
      where: { schoolId_key: { schoolId, key: "onboard.done" } },
      create: { schoolId, key: "onboard.done", value: "true" },
      update: { value: "true" },
    });
    return NextResponse.json({ ok: true });
  }
  return run(schoolId, auth.user.fullName ?? auth.user.email, body);
}
export const POST = tenantRoute(POST_impl);

// ── analyse ──────────────────────────────────────────────────────────────
async function analyze(req: NextRequest, schoolId: string) {
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Upload files as multipart form-data" }, { status: 400 });
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (!files.length) return NextResponse.json({ error: "No files uploaded" }, { status: 400 });

  const token = `imp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const dir = importDir(schoolId, token);
  const analyses: TableAnalysis[] = [];
  const ignoredFile = (file: string, why: string): TableAnalysis => ({
    file, rows: 0, entity: "ignore", entityLabel: "Not recognised", confidence: 0,
    mapping: [], unmapped: [why], sample: [],
  });

  for (const file of files) {
    const name = file.name || "upload.csv";
    const lower = name.toLowerCase();
    // wave 146 — full-database SQL export (mysqldump / pg_dump / sqlite
    // .dump), optionally gzipped. ONE file may carry hundreds of tables;
    // every table is analysed, the ones that matter (students / staff /
    // classrooms) surface with a proposed mapping, the rest are grouped as
    // skipped in the UI.
    const base = lower.endsWith(".gz") ? name.slice(0, -3) : name;
    if (/\.(sql|dump)$/i.test(base) || lower.endsWith(".gz")) {
      let buf: Buffer;
      try {
        buf = Buffer.from(await file.arrayBuffer());
        if (lower.endsWith(".gz")) {
          if (!/\.(sql|dump)\.gz$/i.test(name)) {
            analyses.push(ignoredFile(name, "Compressed file is not a .sql dump (expected e.g. backup.sql.gz)"));
            continue;
          }
          buf = gunzipSync(buf);
        }
      } catch (e: any) {
        analyses.push(ignoredFile(name, `Could not read the file: ${e?.message ?? "unknown error"}`));
        continue;
      }
      if (buf.length > 150 * 1024 * 1024) {
        analyses.push(ignoredFile(name, `Dump too large (${Math.round(buf.length / 1048576)}MB after decompressing) — please split it`));
        continue;
      }
      const stored = base; // the decompressed .sql is what lands on disk
      const p = join(dir, stored);
      writeFileSync(p, buf);
      try {
        const { tables } = introspectSql(p);
        for (const t of tables) {
          const a = analyzeTable(`${stored} → ${t.name}`, t.columns, t.sample);
          // ignored tables carry no sample rows on the wire — a full dump can
          // hold hundreds of them (the UI groups them into one collapsed list)
          if (a.entity === "ignore") a.sample = [];
          analyses.push(a);
        }
      } catch (e: any) {
        analyses.push(ignoredFile(name, `Could not read SQL dump: ${e?.message ?? "unknown error"}`));
      }
      continue;
    }
    if (lower.endsWith(".db") || lower.endsWith(".sqlite") || lower.endsWith(".sqlite3")) {
      const p = join(dir, name);
      writeFileSync(p, Buffer.from(await file.arrayBuffer()));
      try {
        const { tables } = introspectSqlite(p);
        for (const t of tables) {
          const a = analyzeTable(`${name} → ${t.name}`, t.columns, t.sample);
          if (a.entity === "ignore") a.sample = [];
          analyses.push(a);
        }
      } catch (e: any) {
        analyses.push(ignoredFile(name, `Could not read SQLite file: ${e?.message ?? "unknown error"}`));
      }
      continue;
    }
    // CSV (any other text export)
    const text = await file.text();
    const { columns, rows } = parseCsv(text);
    analyses.push(analyzeTable(name, columns, rows.slice(0, ROW_CAP)));
    writeFileSync(join(dir, name), text);
  }

  saveAnalysis(schoolId, token, analyses);
  return NextResponse.json({ token, tables: analyses });
}

// ── run ──────────────────────────────────────────────────────────────────
async function run(schoolId: string, actorName: string, body: any) {
  const token = String(body.token ?? "");
  const saved = loadAnalysis(schoolId, token);
  if (!saved) return NextResponse.json({ error: "Analysis expired — upload the files again" }, { status: 400 });

  const tables: { file: string; entity: string; mapping: { source: string; target: string | null }[] }[] = Array.isArray(body.tables) ? body.tables : [];
  if (!tables.length) return NextResponse.json({ error: "No tables selected" }, { status: 400 });

  const dir = importDir(schoolId, token);
  const { readFileSync, readdirSync } = await import("node:fs");

  // wave 149 — a container label may appear across many selected tables
  // ("dump.sql → students", "dump.sql → teachers", …); parsing a multi-hundred-
  // table dump once per table would re-read the whole file every time.
  const containerCache = new Map<string, { name: string; columns: string[]; sample: Record<string, string>[] }[]>();
  function parseContainer(containerName: string) {
    let parsed = containerCache.get(containerName);
    if (!parsed) {
      const p = join(dir, containerName);
      parsed = (/\.(sql|dump)$/i.test(containerName) ? introspectSql(p) : introspectSqlite(p)).tables;
      containerCache.set(containerName, parsed);
    }
    return parsed;
  }

  /** Re-load a table's full rows (by analysis file label) from the saved uploads. */
  function loadRows(fileLabel: string): { columns: string[]; rows: Record<string, string>[] } {
    // container labels — "dump.sql → students" (SQL) or "backup.db → students"
    // (SQLite) — carry the whole database in one file
    if (fileLabel.includes(" → ")) {
      const [containerName, tableName] = fileLabel.split(" → ");
      const t = parseContainer(containerName).find((x) => x.name === tableName);
      return { columns: t?.columns ?? [], rows: (t?.sample ?? []).slice(0, ROW_CAP) };
    }
    const onDisk = readdirSync(dir).find((f) => f === fileLabel);
    if (!onDisk) return { columns: [], rows: [] };
    const { columns, rows } = parseCsv(readFileSync(join(dir, onDisk), "utf8"));
    return { columns, rows: rows.slice(0, ROW_CAP) };
  }

  const classroomCache = new Map<string, string>(); // lowerName → id
  for (const c of await db.classroom.findMany({ where: { schoolId } })) classroomCache.set(c.name.toLowerCase(), c.id);

  const report = { classrooms: 0, students: 0, enrollments: 0, staff: 0, skipped: 0, errors: [] as string[] };
  const err = (m: string) => { if (report.errors.length < 10) report.errors.push(m); };
  // wave 149 — class-teacher names from a `classes` export; wired to staff
  // records after every table is imported (the staff table may come later)
  const pendingTeachers: { classroomId: string; teacherName: string }[] = [];

  for (const table of tables) {
    if (!VALID_ENTITIES.has(table.entity) || table.entity === "ignore") continue;
    const { rows } = loadRows(table.file);
    const map = new Map(table.mapping.filter((m) => m.target).map((m) => [m.source, m.target!]));
    if (!map.size) { err(`${table.file}: no mapped columns`); continue; }

    // classrooms first (other entities reference them by name)
    if (table.entity === "classrooms") {
      for (const row of rows) {
        const get = (f: string) => { for (const [src, tgt] of map) if (tgt === f) return (row[src] ?? "").trim(); return ""; };
        const name = get("name");
        if (!name) { report.skipped++; continue; }
        const teacherName = get("teacherName");
        if (classroomCache.has(name.toLowerCase())) {
          // already exists — still offer to attach its class teacher
          if (teacherName) pendingTeachers.push({ classroomId: classroomCache.get(name.toLowerCase())!, teacherName });
          report.skipped++;
          continue;
        }
        const created = await db.classroom.create({
          data: { schoolId, name, gradeLevel: get("gradeLevel") || gradeFromName(name), capacity: Number(get("capacity")) || 30 },
        });
        classroomCache.set(name.toLowerCase(), created.id);
        if (teacherName) pendingTeachers.push({ classroomId: created.id, teacherName });
        report.classrooms++;
      }
      continue;
    }

    if (table.entity === "staff") {
      for (const row of rows) {
        const get = (f: string) => { for (const [src, tgt] of map) if (tgt === f) return (row[src] ?? "").trim(); return ""; };
        // wave 149 — staff exports that split the name still import: join
        // first/last when the single full-name column is absent
        const fullName = get("fullName") || [get("firstName"), get("lastName")].filter(Boolean).join(" ").trim();
        if (!fullName) { report.skipped++; continue; }
        const roleRaw = get("role");
        const role = ROLE_MAP.find(([re]) => re.test(roleRaw))?.[1] ?? "TEACHER";
        await db.staff.create({
          data: {
            schoolId, fullName, role,
            phone: get("phone") || null, email: get("email") || null,
            category: /non.?teach|admin/i.test(get("category")) ? "NON_TEACHING" : "TEACHING",
            qualification: get("qualification") || null, staffCode: get("staffCode") || null,
          },
        });
        report.staff++;
      }
      continue;
    }

    if (table.entity === "students") {
      for (const row of rows) {
        const get = (f: string) => { for (const [src, tgt] of map) if (tgt === f) return (row[src] ?? "").trim(); return ""; };
        // wave 149 — one-column names: split a full name into first/last
        // (surname is the LAST token — Ghanaian order), keeping any explicit
        // first/last columns that were mapped alongside
        let firstName = get("firstName");
        let lastName = get("lastName");
        if ((!firstName || !lastName) && get("fullName")) {
          const parts = get("fullName").split(/\s+/).filter(Boolean);
          if (parts.length >= 2) {
            firstName = firstName || parts.slice(0, -1).join(" ");
            lastName = lastName || parts[parts.length - 1];
          } else if (parts.length === 1) {
            lastName = lastName || parts[0];
            firstName = firstName || "";
          }
        }
        if (!firstName && !lastName) { report.skipped++; continue; }
        const gender = normGender(get("gender")) ?? "M";
        const dobRaw = get("dateOfBirth");
        const dob = dobRaw ? new Date(dobRaw) : null;
        const birthYear = dob && !Number.isNaN(dob.getTime()) ? dob.getFullYear() : undefined;
        try {
          const student = await db.student.create({
            data: {
              nyansapoIndex: await nextStudentIndex(birthYear),
              firstName, lastName, otherNames: get("otherNames") || null, gender,
              dateOfBirth: dob && !Number.isNaN(dob.getTime()) ? dob : null,
              guardianName: get("guardianName") || "Guardian", guardianPhone: get("guardianPhone") || "",
              guardianEmail: get("guardianEmail") || null,
              hometown: get("hometown") || null, previousSchool: get("previousSchool") || null,
              status: "ACTIVE",
            },
          });
          const className = get("classroomName");
          if (className) {
            let classroomId = classroomCache.get(className.toLowerCase());
            if (!classroomId) {
              const created = await db.classroom.create({
                data: { schoolId, name: className, gradeLevel: gradeFromName(className) },
              });
              classroomCache.set(className.toLowerCase(), created.id);
              classroomId = created.id;
              report.classrooms++;
            }
            await db.enrollment.create({
              data: { studentId: student.id, classroomId, schoolId, admissionDate: new Date(), status: "ACTIVE", residenceType: /board/i.test(get("residenceType")) ? "BOARDING" : "DAY" },
            });
            report.enrollments++;
          }
          report.students++;
        } catch (e: any) {
          report.skipped++;
          err(`${firstName} ${lastName}: ${e?.message ?? "could not import"}`);
        }
      }
      continue;
    }
  }

  // refresh studentsOnRoll
  const n = await db.enrollment.count({ where: { schoolId, status: "ACTIVE" } });
  await db.school.update({ where: { id: schoolId }, data: { studentsOnRoll: n } });

  // wave 149 — attach class teachers captured from the `classes` export to
  // the staff imported in this same run (name match, case-insensitive)
  if (pendingTeachers.length) {
    const staffByName = new Map<string, string>();
    for (const s of await db.staff.findMany({ where: { schoolId }, select: { id: true, fullName: true } }))
      staffByName.set(s.fullName.toLowerCase(), s.id);
    for (const pt of pendingTeachers) {
      const staffId = staffByName.get(pt.teacherName.toLowerCase());
      if (staffId) await db.classroom.update({ where: { id: pt.classroomId }, data: { classTeacherId: staffId } }).catch(() => null);
    }
  }

  return NextResponse.json({ ok: true, report, importedBy: actorName });
}

/** GET — fetch a saved analysis (mapping UI reload). */
async function GET_impl(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: schoolId } = await params;
  const auth = await opsAuth(req, schoolId, "GET", { perms: ["students.manage"] });
  if (!auth.ok) return auth.res;
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const saved = loadAnalysis(schoolId, token);
  if (!saved) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ token, tables: saved });
}
export const GET = tenantRoute(GET_impl);
