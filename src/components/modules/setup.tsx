"use client";
// ── Wave 91 · Setup & Import — the post-signup onboarding wizard ──────────
// Fresh schools land here (landingModule "setup"): Profile → Academics →
// Import (schema-aware) → Done. The Import step doubles as a standing tool —
// schools arriving with an existing database upload CSV tables or a SQLite
// file; the analyser proposes the entity + column mapping, the operator
// confirms, and records are created against the Nyansapo schema.
import { useEffect, useMemo, useRef, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { useStore } from "@/lib/store";
import { ModuleHeader, LoadingBlock } from "@/components/ui-helpers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Loader2, Upload, Database, FileSpreadsheet, School as SchoolIcon, CalendarDays, Rocket, Globe } from "lucide-react";

type TableAnalysis = {
  file: string; rows: number; entity: string; entityLabel: string; confidence: number;
  mapping: { source: string; target: string | null; label: string }[];
  unmapped: string[]; sample: Record<string, string>[];
};

const ENTITY_FIELDS: Record<string, { field: string; label: string }[]> = {
  students: [
    { field: "fullName", label: "Full name (one column — we split it)" },
    { field: "firstName", label: "First name" }, { field: "lastName", label: "Last name / surname" }, { field: "otherNames", label: "Other names" },
    { field: "gender", label: "Gender" }, { field: "dateOfBirth", label: "Date of birth" }, { field: "classroomName", label: "Class / grade / form" },
    { field: "guardianName", label: "Guardian name" }, { field: "guardianPhone", label: "Guardian phone" }, { field: "guardianEmail", label: "Guardian email" },
    { field: "admissionNumber", label: "Admission number" }, { field: "residenceType", label: "Boarding / day" }, { field: "hometown", label: "Hometown" },
    { field: "previousSchool", label: "Previous school" },
  ],
  staff: [
    { field: "fullName", label: "Full name" }, { field: "firstName", label: "First name" }, { field: "lastName", label: "Last name / surname" },
    { field: "role", label: "Role / position" }, { field: "phone", label: "Phone" },
    { field: "email", label: "Email" }, { field: "category", label: "Category" }, { field: "qualification", label: "Qualification" }, { field: "staffCode", label: "Staff ID" },
  ],
  classrooms: [
    { field: "name", label: "Class name" }, { field: "gradeLevel", label: "Grade level" }, { field: "capacity", label: "Capacity" },
    { field: "teacherName", label: "Class teacher" },
  ],
};
const ENTITY_LABELS: Record<string, string> = { students: "Students", staff: "Staff", classrooms: "Classrooms", ignore: "Skip this table" };

export function SetupWizard() {
  const { currentSchoolId, schools, setModule } = useStore();
  const [step, setStep] = useState(0);
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  // profile draft
  const [motto, setMotto] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  // wave 92 — tenant web address
  const [sub, setSub] = useState<{ subdomain: string | null; fullDomain: string | null; zoneConfigured: boolean; cloudflareConfigured: boolean; dns: any } | null>(null);
  const [subDraft, setSubDraft] = useState("");

  // import state
  const [token, setToken] = useState("");
  const [tables, setTables] = useState<TableAnalysis[]>([]);
  const [report, setReport] = useState<any>(null);
  const [showSkipped, setShowSkipped] = useState(false); // wave 146 — collapsed "other tables" bucket
  // wave 150 — live migration progress (bar replaces the frozen "Analysing…")
  const [prog, setProg] = useState<{ pct: number; label: string; detail?: string } | null>(null);
  const progRef = useRef<HTMLDivElement>(null);
  const progVisible = prog !== null;
  // when the progress card appears mid-list (import starts from the bottom
  // button), bring it into view so the bar is actually seen
  useEffect(() => {
    if (progVisible) progRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [progVisible]);

  const fmtMB = (b: number) => `${(b / 1048576).toFixed(1)} MB`;
  /** Incremental NDJSON line reader — feed() accepts growing response text,
   *  emitting one event per complete line; end() flushes the last partial. */
  const ndjsonReader = (onEvent: (ev: any) => void) => {
    let buf = "";
    return {
      feed(chunk: string) {
        buf += chunk;
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const l of lines) if (l.trim()) { try { onEvent(JSON.parse(l)); } catch { /* partial line */ } }
      },
      end() {
        if (buf.trim()) { try { onEvent(JSON.parse(buf)); } catch { /* not json */ } }
        buf = "";
      },
    };
  };

  const school = useMemo(() => schools.find((s) => s.id === currentSchoolId), [schools, currentSchoolId]);
  const load = () => {
    apiGet<any>(`/api/school/${currentSchoolId}/settings`)
      .then((d) => {
        setData(d);
        const sc = d.school ?? {};
        setMotto(sc.motto ?? ""); setPhone(sc.phone ?? ""); setEmail(sc.email ?? "");
      })
      .catch((e) => toast({ title: "Load failed", description: e.message, variant: "destructive" }));
    apiGet<any>(`/api/school/${currentSchoolId}/ops/subdomain`)
      .then(setSub)
      .catch(() => setSub(null));
  };
  async function subAction(body: any, okMsg: string) {
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/ops/subdomain`, body);
      toast({ title: okMsg });
      apiGet<any>(`/api/school/${currentSchoolId}/ops/subdomain`).then(setSub).catch(() => null);
      setSubDraft("");
    } catch (e: any) { toast({ title: "Failed", description: e?.message, variant: "destructive" }); }
    finally { setBusy(false); }
  }
  useEffect(() => { if (currentSchoolId) load(); }, [currentSchoolId]);

  async function saveProfile() {
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/settings`, { action: "update-school", motto, phone, email });
      toast({ title: "School profile saved" });
      setStep(1);
    } catch (e: any) { toast({ title: "Save failed", description: e?.message, variant: "destructive" }); }
    finally { setBusy(false); }
  }

  // the advertised limit. The route accepts up to 150MB (decompressed), but
  // the public edge (Cloudflare) caps uploads at 100MB on every plan below
  // Business — so the wizard guarantees 100MB and nudges larger files to
  // compress first (a .zip or .sql.gz of any realistic school dump is tiny).
  const UPLOAD_CAP = 100 * 1024 * 1024;

  async function uploadFiles(files: FileList | null) {
    if (!files?.length) return;
    const total = Array.from(files).reduce((s, f) => s + f.size, 0);
    if (total > UPLOAD_CAP) {
      toast({
        title: "Files too large",
        description: `The import accepts up to ${Math.floor(UPLOAD_CAP / 1048576)}MB in total — yours is ${fmtMB(total)}. Compress the dump (.sql.gz) or split it, then try again.`,
        variant: "destructive",
      });
      return;
    }
    setBusy(true);
    setTables([]);
    setReport(null);
    setProg({ pct: 0.5, label: `Uploading ${files.length === 1 ? files[0].name : `${files.length} files`}`, detail: "preparing…" });
    // wave 150 — XHR gives real upload byte progress (0→30%), then the
    // server streams NDJSON analysis progress (30→100%) which we read live
    // from the growing responseText.
    try {
      const result = await new Promise<{ token: string; tables: TableAnalysis[] }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        let settled = false;
        const reader = ndjsonReader((ev: any) => {
          if (ev.type === "progress") setProg({ pct: 30 + ev.pct * 0.7, label: ev.label, detail: ev.detail });
          else if (ev.type === "error") { if (!settled) { settled = true; reject(new Error(ev.error ?? "Analysis failed")); } }
          else if (ev.type === "result" && !settled) { settled = true; resolve({ token: ev.token, tables: (ev.tables ?? []) as TableAnalysis[] }); }
        });
        const fail = (msg: string) => { if (!settled) { settled = true; reject(new Error(msg)); } };
        xhr.open("POST", `/api/school/${currentSchoolId}/import`);
        xhr.setRequestHeader("x-user-id", useStore.getState().session?.id ?? "");
        xhr.upload.onprogress = (e) => {
          if (!e.lengthComputable || settled) return;
          setProg({
            pct: Math.max(0.5, Math.min(29, 30 * (e.loaded / e.total))),
            label: `Uploading ${files.length === 1 ? files[0].name : `${files.length} files`}`,
            detail: `${fmtMB(e.loaded)} of ${fmtMB(e.total)}`,
          });
        };
        // wave 151 — XHR "network error" fires for connection RESETS, not
        // just offline — most commonly the edge rejecting an oversized body
        // (413) mid-stream, which the browser reports as a network error with
        // no status. Probe the server: if it answers, the network is fine and
        // the upload was cut — say so instead of a false "network error".
        xhr.onerror = async () => {
          try {
            const probe = await fetch("/api/health", { cache: "no-store", signal: AbortSignal.timeout(5000) });
            fail(probe.ok
              ? "Upload interrupted — your connection is fine, but the file was cut off (usually a size limit). Compress the dump (.sql.gz) or split it, then try again."
              : `Upload interrupted — the server answered ${probe.status}. Try again in a moment.`);
          } catch {
            fail("Network error — check your connection and try again.");
          }
        };
        xhr.ontimeout = () => fail("Upload timed out — try a smaller or compressed file");
        xhr.onprogress = () => { try { reader.feed(xhr.responseText); } catch { /* mid-parse */ } };
        xhr.onload = () => {
          reader.end();
          if (xhr.status >= 400) {
            let msg = `Upload failed (${xhr.status})`;
            if (xhr.status === 413) msg = "File too large — the server rejected the upload. Compress the dump (.sql.gz) or split it, then try again.";
            try { msg = JSON.parse(xhr.responseText)?.error ?? msg; } catch { /* not json (e.g. an edge error page) */ }
            fail(msg);
          } else if (!settled) {
            // no stream events (unexpected) — accept a plain JSON body
            try {
              const j = JSON.parse(xhr.responseText);
              if (j.error) fail(j.error);
              else { settled = true; resolve({ token: j.token, tables: (j.tables ?? []) as TableAnalysis[] }); }
            } catch { fail("Analysis finished without a result"); }
          }
        };
        const fd = new FormData();
        for (const f of Array.from(files)) fd.append("files", f);
        xhr.send(fd);
      });
      setToken(result.token);
      setTables(result.tables);
      setShowSkipped(false);
      const matched = result.tables.filter((t) => t.entity !== "ignore").length;
      toast({
        title: "Schema analysed",
        description: matched
          ? `${result.tables.length} table(s) examined — ${matched} matched for import.`
          : `${result.tables.length} table(s) examined — none matched. You can start from scratch instead.`,
      });
    } catch (e: any) { toast({ title: "Analysis failed", description: e?.message, variant: "destructive" }); }
    finally { setBusy(false); setProg(null); }
  }

  async function runImport() {
    setBusy(true);
    setProg({ pct: 1, label: "Starting import", detail: "" });
    // wave 150 — the run endpoint streams NDJSON row-level progress; read it
    // live so the bar advances per record instead of hanging on "Importing…"
    try {
      const res = await fetch(`/api/school/${currentSchoolId}/import`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-user-id": useStore.getState().session?.id ?? "" },
        body: JSON.stringify({
          action: "run", token,
          tables: tables.filter((t) => t.entity !== "ignore").map((t) => ({ file: t.file, entity: t.entity, mapping: t.mapping })),
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error ?? `Import failed (${res.status})`);
      }
      let report: any = null;
      const handle = (ev: any) => {
        if (ev.type === "progress") setProg({ pct: Math.max(2, Math.min(100, ev.pct)), label: ev.label, detail: ev.detail });
        else if (ev.type === "error") throw new Error(ev.error ?? "Import failed");
        else if (ev.type === "result") report = ev.report;
      };
      const ct = res.headers.get("content-type") ?? "";
      if (res.body && ct.includes("ndjson")) {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            const lines = buf.split("\n");
            buf = lines.pop() ?? "";
            for (const l of lines) if (l.trim()) handle(JSON.parse(l));
          }
          if (buf.trim()) handle(JSON.parse(buf));
        } finally { reader.cancel().catch(() => null); }
      } else {
        const j = await res.json();
        if (j.error) throw new Error(j.error);
        report = j.report;
      }
      if (!report) throw new Error("Import finished without a report");
      setReport(report);
      toast({ title: "Import complete", description: `${report.students} students · ${report.staff} staff · ${report.classrooms} classrooms created` });
    } catch (e: any) { toast({ title: "Import failed", description: e?.message, variant: "destructive" }); }
    finally { setBusy(false); setProg(null); }
  }

  async function finish() {
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/import`, { action: "onboard-done" });
      // wave 146 — unlock the full workspace immediately: mark this school
      // onboarded in the local store and retire the signup's setup landing
      const st = useStore.getState();
      if (st.session) useStore.setState({ session: { ...st.session, landingModule: "dashboard" } });
      st.setSchools(st.schools.map((s) => (s.id === currentSchoolId ? { ...s, onboarded: true } : s)));
      toast({ title: "Setup complete", description: "Akwaaba — your school is live on Nyansapo." });
      setModule("dashboard");
    } catch (e: any) { toast({ title: "Could not finish", description: e?.message, variant: "destructive" }); }
    finally { setBusy(false); }
  }

  if (!data && step < 2) return <LoadingBlock label="Loading your school…" />;
  const years: any[] = data?.years ?? [];
  const classrooms: any[] = data?.classrooms ?? [];

  return (
    <div>
      <ModuleHeader
        title="Setup & Data Import"
        description={school ? `Getting ${school.name} ready — profile, academic calendar, then bring your existing data.` : "Set up your school"}
        actions={
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {["Profile", "Academics", "Import (optional)", "Done"].map((s, i) => (
              <span key={s} className={`flex items-center gap-1 ${i <= step ? "text-primary" : ""}`}>
                <span className={`flex size-5 items-center justify-center rounded-full text-[10px] font-bold ${i < step ? "bg-primary text-primary-foreground" : i === step ? "border border-primary" : "border"}`}>{i < step ? "✓" : i + 1}</span>
                <span className="hidden sm:inline">{s}</span>
              </span>
            ))}
          </div>
        }
      />

      {step === 0 && (
        <div className="max-w-2xl rounded-xl border bg-card p-5 sm:p-6">
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold"><SchoolIcon className="size-4" /> School profile</h2>
          <p className="mb-4 text-xs text-muted-foreground">These details appear on receipts, report sheets and your public website.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block text-xs font-medium">School name</label><Input className="min-h-11" value={school?.name ?? ""} disabled /></div>
            <div><label className="mb-1 block text-xs font-medium">Motto</label><Input className="min-h-11" value={motto} onChange={(e) => setMotto(e.target.value)} placeholder="Excellence with wisdom" /></div>
            <div><label className="mb-1 block text-xs font-medium">Phone</label><Input className="min-h-11" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
            <div><label className="mb-1 block text-xs font-medium">Email</label><Input className="min-h-11" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            <div><label className="mb-1 block text-xs font-medium">Region / town</label><Input className="min-h-11" value={`${school?.region ?? ""} · ${school?.town ?? ""}`} disabled /></div>
          </div>
          <div className="mt-5 rounded-xl border bg-card p-5">
            <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold"><Globe className="size-4" /> Your school web address</h3>
            <p className="mb-3 text-xs text-muted-foreground">Gives the school its own address — parents and staff sign in from there.</p>
            {sub?.subdomain ? (
              <div className="mb-3 rounded-lg border bg-background/50 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <code className="text-sm font-semibold">{sub.fullDomain ?? `${sub.subdomain}…`}</code>
                  <Badge variant={sub.dns?.status === "active" ? "default" : sub.dns?.status === "error" ? "destructive" : "secondary"}>
                    {sub.dns?.status === "active" ? "Live" : sub.dns?.status === "error" ? "DNS error" : "DNS pending"}
                  </Badge>
                </div>
                {sub.dns?.status !== "active" && (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {sub.dns?.error ?? "The DNS record will be created once Cloudflare keys are configured (Provider Settings)."}
                    <button className="ml-2 underline disabled:opacity-50" disabled={busy} onClick={() => subAction({ action: "retry" }, "DNS retry attempted")}>Retry now</button>
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  <button className="text-xs text-destructive underline disabled:opacity-50" disabled={busy} onClick={() => subAction({ action: "release" }, "Web address released")}>Release</button>
                </div>
              </div>
            ) : (
              <p className="mb-2 text-xs text-muted-foreground">Not set yet.</p>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input className="min-h-11" value={subDraft} onChange={(e) => setSubDraft(e.target.value)} placeholder={sub?.subdomain ?? "adomschool"} />
              <Button variant="outline" className="min-h-11 sm:shrink-0" disabled={busy || !subDraft.trim()} onClick={() => subAction({ action: "set", slug: subDraft }, "Web address saved")}>
                {sub?.subdomain ? "Change to this" : "Reserve this address"}
              </Button>
            </div>
          </div>
          <div className="mt-5 flex justify-end">
            <Button className="min-h-11" disabled={busy} onClick={saveProfile}>Continue <ArrowRight className="ml-1 size-4" /></Button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="max-w-2xl rounded-xl border bg-card p-5 sm:p-6">
          <h2 className="mb-1 flex items-center gap-2 text-base font-semibold"><CalendarDays className="size-4" /> Academic calendar</h2>
          <p className="mb-4 text-xs text-muted-foreground">Set up on the GES calendar. Adjust dates anytime in Settings → Academic years.</p>
          <div className="space-y-3">
            {years.map((y) => (
              <div key={y.id} className="rounded-lg border bg-background/50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{y.name}</span>
                  {y.isCurrent && <Badge>Current year</Badge>}
                </div>
                <div className="mt-2 grid gap-1.5 text-xs text-muted-foreground sm:grid-cols-3">
                  {y.terms.map((t: any) => (
                    <div key={t.id} className={`rounded border px-2.5 py-1.5 ${t.isCurrent ? "border-primary/40 bg-primary/5" : ""}`}>
                      <span className="font-medium text-foreground">{t.name}</span>
                      <div>{new Date(t.startsAt).toLocaleDateString("en-GH", { day: "numeric", month: "short" })} – {new Date(t.endsAt).toLocaleDateString("en-GH", { day: "numeric", month: "short" })}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <div className="rounded-lg border bg-background/50 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Classrooms</span>
                <Badge variant="secondary">{classrooms.length} created</Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Classrooms are created automatically when you import students (or add them under Classes & Timetable).</p>
            </div>
          </div>
          <div className="mt-5 flex justify-between">
            <Button variant="outline" className="min-h-11" onClick={() => setStep(0)}><ArrowLeft className="mr-1 size-4" /> Back</Button>
            <Button className="min-h-11" onClick={() => setStep(2)}>Bring your data <span className="hidden sm:inline">(optional)</span> <ArrowRight className="ml-1 size-4" /></Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="rounded-xl border border-dashed bg-card p-6 text-center">
            <FileSpreadsheet className="mx-auto size-8 text-primary" />
            <h2 className="mt-2 text-base font-semibold">Bring your existing data <span className="font-normal text-muted-foreground">(optional)</span></h2>
            <p className="mx-auto mt-1 max-w-xl text-xs text-muted-foreground">
              Upload your old system's <strong>full database export</strong> — one <code>.sql</code> dump is enough, even with hundreds of tables (we detect students, staff and classes automatically).
              A compressed <code>.sql.gz</code> or a <code>.zip</code> archive (with your <code>.sql</code>, <code>.csv</code> or <code>.db</code> files inside), a SQLite <code>.db</code>, or CSV files (one per table) also work. Starting from scratch? Just skip this step.
            </p>
            <p className="mt-2.5 text-xs font-medium text-muted-foreground">
              Maximum upload size: 100MB per attempt — larger file? Zip it first (<code>.zip</code> or <code>.sql.gz</code>) and it will upload faster too.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
                <Upload className="size-4" /> {busy && prog ? `Analysing… ${Math.round(prog.pct)}%` : busy ? "Analysing…" : "Choose file(s)"}
                <input type="file" multiple accept=".sql,.dump,.gz,.zip,.csv,.db,.sqlite,.sqlite3,.tsv,.txt" className="sr-only" disabled={busy} onChange={(e) => uploadFiles(e.target.files)} />
              </label>
              <Button variant="outline" className="min-h-11" disabled={busy} onClick={finish}>Skip — start from scratch <Rocket className="ml-1 size-4" /></Button>
            </div>
          </div>

          {/* wave 150 — live migration progress (upload bytes → dump parse →
              per-table analysis / per-row import) instead of a frozen label */}
          {prog && (
            <div ref={progRef} className="rounded-xl border bg-card p-5" role="status" aria-live="polite">
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                  <Loader2 className="size-4 shrink-0 animate-spin text-primary" />
                  <span className="truncate">{prog.label}</span>
                </span>
                <span className="shrink-0 text-sm font-bold tabular-nums text-primary">{Math.round(prog.pct)}%</span>
              </div>
              <Progress value={Math.min(100, Math.max(0, prog.pct))} className="h-2.5" />
              {prog.detail && <p className="mt-2 truncate text-xs text-muted-foreground">{prog.detail}</p>}
            </div>
          )}

          {tables.length > 0 && (
            <>
              <div className="grid gap-4 lg:grid-cols-2">
                {tables.map((t, ti) => ({ t, ti })).filter(({ t }) => t.entity !== "ignore").map(({ t, ti }) => (
                  <div key={t.file} className="rounded-xl border bg-card p-4">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Database className="size-4 text-muted-foreground" />
                      <span className="text-sm font-semibold break-all">{t.file}</span>
                      <Badge variant="outline">{t.rows} rows</Badge>
                      <Badge variant="default">{Math.round(t.confidence * 100)}% match</Badge>
                      <select
                        className="ml-auto min-h-9 rounded-md border bg-background px-2 text-xs"
                        value={t.entity}
                        onChange={(e) => setTables((ts) => ts.map((x, i) => (i === ti ? { ...x, entity: e.target.value } : x)))}
                      >
                        {Object.entries(ENTITY_LABELS).map(([v, l]) => <option key={v} value={v}>Import as: {l}</option>)}
                      </select>
                    </div>
                    {t.entity !== "ignore" && (
                      <div className="space-y-1.5">
                        {t.mapping.map((m, mi) => (
                          <div key={m.source} className="flex items-center gap-2 text-xs">
                            <span className="w-2/5 truncate text-muted-foreground" title={m.source}>{m.source}</span>
                            <ArrowRight className="size-3 shrink-0 text-muted-foreground/50" />
                            <select
                              className="min-h-9 w-3/5 rounded-md border bg-background px-2"
                              value={m.target ?? ""}
                              onChange={(e) => setTables((ts) => ts.map((x, i) => i === ti ? { ...x, mapping: x.mapping.map((mm, j) => (j === mi ? { ...mm, target: e.target.value || null } : mm)) } : x))}
                            >
                              <option value="">— skip —</option>
                              {ENTITY_FIELDS[t.entity].map((f) => <option key={f.field} value={f.field}>{f.label}</option>)}
                            </select>
                          </div>
                        ))}
                      </div>
                    )}
                    {t.sample.length > 0 && (
                      <div className="mt-3 overflow-x-auto rounded border bg-background/50 p-2">
                        <table className="w-full text-[11px]">
                          <thead><tr>{Object.keys(t.sample[0]).slice(0, 5).map((k) => <th key={k} className="p-1 text-left font-medium text-muted-foreground">{k}</th>)}</tr></thead>
                          <tbody>
                            {t.sample.slice(0, 3).map((r, ri) => (
                              <tr key={ri}>{Object.values(r).slice(0, 5).map((v, vi) => <td key={vi} className="p-1 truncate max-w-28">{v}</td>)}</tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* tables the analyser could not match — collapsed by default so
                  a full .sql dump with hundreds of tables stays digestible */}
              {tables.some((t) => t.entity === "ignore") && (
                <div className="rounded-xl border bg-card p-4">
                  <button type="button" className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setShowSkipped((v) => !v)} aria-expanded={showSkipped}>
                    <span className="text-sm font-medium">{tables.filter((t) => t.entity === "ignore").length} other table(s) detected — not needed for setup (skipped)</span>
                    <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${showSkipped ? "rotate-180" : ""}`} />
                  </button>
                  {showSkipped && (
                    <div className="mt-3 grid gap-1.5">
                      {tables.map((t, ti) => ({ t, ti })).filter(({ t }) => t.entity === "ignore").map(({ t, ti }) => (
                        <div key={t.file} className="flex flex-wrap items-center gap-2 rounded-lg border bg-background/50 px-2.5 py-1.5 text-xs">
                          <Database className="size-3.5 shrink-0 text-muted-foreground" />
                          <span className="min-w-0 flex-1 truncate text-muted-foreground" title={t.file}>{t.file}</span>
                          <Badge variant="outline">{t.rows} rows</Badge>
                          {t.unmapped?.length > 0 && <span className="max-w-full truncate text-[10px] text-destructive" title={t.unmapped.join("; ")}>{t.unmapped[0]}</span>}
                          <select
                            className="min-h-9 shrink-0 rounded-md border bg-background px-2 text-xs"
                            value={t.entity}
                            onChange={(e) => setTables((ts) => ts.map((x, i) => (i === ti ? { ...x, entity: e.target.value } : x)))}
                          >
                            {Object.entries(ENTITY_LABELS).map(([v, l]) => <option key={v} value={v}>Import as: {l}</option>)}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap justify-between gap-2">
                <Button variant="outline" className="min-h-11" onClick={() => setStep(1)}><ArrowLeft className="mr-1 size-4" /> Back</Button>
                <Button className="min-h-11" disabled={busy || !tables.some((t) => t.entity !== "ignore")} onClick={runImport}>
                  {busy ? `Importing…${prog ? ` ${Math.round(prog.pct)}%` : ""}` : "Import confirmed tables"}
                </Button>
              </div>
            </>
          )}

          {report && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-primary"><CheckCircle2 className="size-4" /> Import report</h3>
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                <div><div className="text-xl font-bold">{report.students}</div><div className="text-xs text-muted-foreground">students</div></div>
                <div><div className="text-xl font-bold">{report.enrollments}</div><div className="text-xs text-muted-foreground">enrollments</div></div>
                <div><div className="text-xl font-bold">{report.staff}</div><div className="text-xs text-muted-foreground">staff</div></div>
                <div><div className="text-xl font-bold">{report.classrooms}</div><div className="text-xs text-muted-foreground">classrooms</div></div>
              </div>
              {report.skipped > 0 && <p className="mt-2 text-xs text-muted-foreground">{report.skipped} row(s) skipped (missing required names or duplicates).</p>}
              {report.errors?.length > 0 && <ul className="mt-2 list-inside list-disc text-xs text-destructive">{report.errors.map((e: string, i: number) => <li key={i}>{e}</li>)}</ul>}
            </div>
          )}

          <div className="flex justify-end">
            <Button className="min-h-11" disabled={busy} onClick={finish}>Finish setup <Rocket className="ml-1 size-4" /></Button>
          </div>
        </div>
      )}
    </div>
  );
}
