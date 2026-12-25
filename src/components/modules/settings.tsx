"use client";
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { apiGet, apiPost, getHeaders } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/date-field";
import { fmtDateTime } from "@/lib/format";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ModuleHeader, LoadingBlock, StatusBadge, StatCard, EmptyState } from "@/components/ui-helpers";
import { SCALES_TABLE } from "@/lib/grading-scale";
import { CURRICULA } from "@/lib/curricula";
import { THEME_PRESETS, DEFAULT_THEME, applyThemeToDOM, type SchoolTheme } from "@/lib/theme";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {Settings as SettingsIcon, GraduationCap, BookOpen, Users, CalendarRange, CalendarPlus, Plus, Save, MessageSquareQuote, Sparkles, Trash2, Award, Pencil, Baby, Sigma, PencilLine, ChevronDown, ChevronRight, ImageUp, ReceiptText, ShieldCheck, Banknote, Palette, CheckCircle2, Layers, DatabaseBackup, Download, ArchiveRestore, HardDriveDownload, Lock, LockOpen, Rocket, CalendarCheck} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { TemplateGallery, GalleryLauncher, type GalleryPick } from "@/components/template-gallery";

/** Image file → resized JPEG data-URL (logos ≤256px, signatures ≤320px wide). */
function imageToDataUrl(file: File, maxW: number, maxH: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxW / Math.max(1, img.width), maxH / Math.max(1, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Not a readable image")); };
    img.src = url;
  });
}

export function Settings() {
  const { currentSchoolId, navTarget, session } = useStore();
  // the colour scheme is the school's super admin / proprietor's call —
  // other admins still see every other tab, just not Theme (settings.theme)
  const canTheme = !!session?.permissions?.includes("settings.theme");
  // backup/restore can wipe the whole database — CI3 kept it for the top admin only
  const canBackup = !!session?.permissions?.includes("backup.manage");
  const [data, setData] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const [clsOpen, setClsOpen] = useState(false);
  const [tab, setTab] = useState("profile");
  const [form, setForm] = useState<any>({ motto: "", phone: "", email: "", curriculum: "GES", curricula: ["GES"], nasiaStatus: "", gnacopsStatus: "" });
  // branding & receipts preferences (SchoolSetting-backed)
  const [branding, setBranding] = useState<{ logoUrl: string | null; signatureUrl: string | null; ssnitLogoUrl: string | null; receiptStyle: string; marksheetStyle: string; crecheStyle: string }>({ logoUrl: null, signatureUrl: null, ssnitLogoUrl: null, receiptStyle: "LEGACY", marksheetStyle: "classic", crecheStyle: "creche" });
  // CI3 system_settings_modern General/Payment/Security fields (system.* KV)
  const [sys, setSys] = useState<any>({ slogan: "", address: "", boxNumber: "", digitalAddress: "", website: "", ssnitNumber: "", currency: "GHS", halfPaymentBy: "First Week", fullPaymentBy: "", momoAccountName: "", momoAccountNumber: "", autoLock: false });
  // school theme (CI3 app_theme / theme_settings parity)
  const [themeState, setThemeState] = useState<SchoolTheme>(DEFAULT_THEME);
  const [customTheme, setCustomTheme] = useState<{ primary: string; secondary: string; accent: string }>({ primary: DEFAULT_THEME.primary, secondary: DEFAULT_THEME.secondary, accent: DEFAULT_THEME.accent });
  // statutory rates (OpsSetting — shared with payroll runs)
  const [rates, setRates] = useState<any>({ ssnitTier1Employee: 5, ssnitTier1Employer: 13, ssnitTier2: 5, getfund: 2.5, nhil: 2.5 });
  // wave 147 — the template gallery (visual picker for every print sheet)
  const [galleryOpen, setGalleryOpen] = useState(false);

  /* iEduPro nested nav: deep-link to any settings tab */
  const [appliedTarget, setAppliedTarget] = useState<any>(null);
  if (navTarget !== appliedTarget) {
    setAppliedTarget(navTarget);
    if (navTarget?.tab && ["profile", "system", "branding", ...(canTheme ? ["theme"] : []), "classes", "subjects", "calendar", "staff", "grading", "earlyyears", "sba", "waec", "reportlib", "statutory", ...(canBackup ? ["backup"] : [])].includes(navTarget.tab)) setTab(navTarget.tab);
  }

  const load = () => {
    if (!currentSchoolId) return;
    apiGet<any>(`/api/school/${currentSchoolId}/settings`).then((d) => {
      setData(d);
      setForm({ motto: d.school.motto ?? "", phone: d.school.phone ?? "", email: d.school.email ?? "", curriculum: d.school.curriculum, curricula: (() => { try { const arr = d.school.curricula ? JSON.parse(d.school.curricula) : [d.school.curriculum]; return Array.isArray(arr) && arr.length ? arr : [d.school.curriculum]; } catch { return [d.school.curriculum]; } })(), nasiaStatus: d.school.nasiaStatus, gnacopsStatus: d.school.gnacopsStatus });
      setBranding({ logoUrl: d.branding?.logoUrl ?? null, signatureUrl: d.branding?.signatureUrl ?? null, ssnitLogoUrl: d.branding?.ssnitLogoUrl ?? null, receiptStyle: d.branding?.receiptStyle ?? "LEGACY", marksheetStyle: d.templates?.marksheetStyle ?? "classic", crecheStyle: d.templates?.crecheStyle ?? "creche" });
      setSys((prev: any) => ({ ...prev, ...(d.system ?? {}) }));
      const t: SchoolTheme | null = d.theme ?? null;
      const resolved = t && t.primary && t.secondary && t.accent ? t : DEFAULT_THEME;
      setThemeState(resolved);
      setCustomTheme({ primary: resolved.primary, secondary: resolved.secondary, accent: resolved.accent });
      applyThemeToDOM(resolved);
      setRates(d.statutory ?? rates);
    }).catch((e) => toast({ title: "Load failed", description: e.message, variant: "destructive" }));
  };
  useEffect(load, [currentSchoolId]);

  if (!data) return <LoadingBlock label="Loading settings…" />;
  const s = data.school;
  /* the gallery previews every sheet with the school's own letterhead */
  const gallerySchool = { name: s.name, motto: s.motto, town: s.town, region: s.region, phone: s.phone, email: s.email, logoUrl: branding.logoUrl, signatureUrl: branding.signatureUrl };
  const galleryPick = ({ kind, value }: GalleryPick) => setBranding((b) => ({ ...b, [kind === "receipt" ? "receiptStyle" : kind === "marksheet" ? "marksheetStyle" : "crecheStyle"]: value }));

  async function saveSchool() {
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/settings`, { action: "update-school", ...form, curriculum: form.curricula?.[0] ?? form.curriculum });
      const changed = JSON.stringify([...(form.curricula ?? [])].sort()) !== JSON.stringify([...(s.curricula ? JSON.parse(s.curricula) : [s.curriculum])].sort());
      toast({ title: "School profile updated", description: changed ? `Curricula updated to ${(form.curricula ?? []).join(" + ")}. Grade bands, frameworks and grading now follow the new pathway.` : undefined });
      load();
    } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
    finally { setBusy(false); }
  }

  async function savePreferences(prefs: { logoUrl?: string | null; signatureUrl?: string | null; ssnitLogoUrl?: string | null; receiptStyle?: string; marksheetStyle?: string; crecheStyle?: string; daysOpened?: Record<string, number> }) {
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/settings`, { action: "update-preferences", ...prefs });
      toast({ title: "Preferences saved" });
      load();
    } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
    finally { setBusy(false); }
  }

  /* CI3 theme_settings apply_theme / save_custom — live-paints the shell (no reload) */
  async function applyTheme(payload: { action: "preset" | "custom"; theme?: string; primary?: string; secondary?: string; accent?: string; name?: string }) {
    setBusy(true);
    try {
      const d = await apiPost<{ theme: SchoolTheme; message: string }>(`/api/school/${currentSchoolId}/ops/theme`, payload);
      setThemeState(d.theme);
      setCustomTheme({ primary: d.theme.primary, secondary: d.theme.secondary, accent: d.theme.accent });
      applyThemeToDOM(d.theme);
      toast({ title: d.message, description: "Every page, button, modal and chart now wears the new colours." });
    } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
    finally { setBusy(false); }
  }

  function previewCustom() {
    applyThemeToDOM({ name: "Custom preview", ...customTheme });
  }

  /* CI3 system_settings do_update — General + Payment + Security in one save */
  async function saveSystem() {
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/settings`, {
        action: "update-system",
        slogan: sys.slogan, address: sys.address, boxNumber: sys.boxNumber, digitalAddress: sys.digitalAddress,
        website: sys.website, ssnitNumber: sys.ssnitNumber, currency: sys.currency,
        halfPaymentBy: sys.halfPaymentBy, fullPaymentBy: sys.fullPaymentBy || null,
        momoAccountName: sys.momoAccountName, momoAccountNumber: sys.momoAccountNumber,
        autoLock: !!sys.autoLock,
      });
      toast({ title: "System settings saved" });
      load();
    } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
    finally { setBusy(false); }
  }

  /* statutory rates — same store the payroll runs read (OpsSetting) */
  async function saveRates() {
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/ops/payroll`, { action: "save-rates", ...rates });
      toast({ title: "Statutory rates updated", description: "New payroll runs will use these rates — existing payslips keep theirs." });
      load();
    } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
    finally { setBusy(false); }
  }

  return (
    <div>
      <ModuleHeader title="School Settings" description="Profile, curriculum pathway, classes, subjects and the academic calendar." />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="profile">Profile & curriculum</TabsTrigger>
          <TabsTrigger value="system" className="gap-1.5"><SettingsIcon className="size-4" /> System</TabsTrigger>
          <TabsTrigger value="branding" className="gap-1.5"><ReceiptText className="size-4" /> Branding &amp; logos</TabsTrigger>
          {canTheme && <TabsTrigger value="theme" className="gap-1.5"><Palette className="size-4" /> Theme</TabsTrigger>}
          <TabsTrigger value="statutory" className="gap-1.5"><ShieldCheck className="size-4" /> Statutory (SSNIT)</TabsTrigger>
          {canBackup && <TabsTrigger value="backup" className="gap-1.5"><DatabaseBackup className="size-4" /> Backups</TabsTrigger>}
          <TabsTrigger value="classes">Classes ({data.classrooms.length})</TabsTrigger>
          <TabsTrigger value="subjects">Subjects ({data.subjects.length})</TabsTrigger>
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
          <TabsTrigger value="staff">Staff ({data.staff.length})</TabsTrigger>
          <TabsTrigger value="grading">Grading scale</TabsTrigger>
          <TabsTrigger value="earlyyears" className="gap-1.5"><Baby className="size-4" /> Early years</TabsTrigger>
          <TabsTrigger value="sba" className="gap-1.5"><Sigma className="size-4" /> SBA marks config</TabsTrigger>
          <TabsTrigger value="waec" className="gap-1.5"><Award className="size-4" /> WAEC grading</TabsTrigger>
          <TabsTrigger value="reportlib">Report library ({(data.remarkTemplates?.length ?? 0) + (data.conductItems?.length ?? 0)})</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><SettingsIcon className="size-4" /> School profile</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">School code</div><div className="font-mono font-semibold">{s.code}</div></div>
                  <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">NaSIA registration</div><div className="font-semibold">{s.nasiaRegNo ?? "—"}</div></div>
                  <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">Location</div><div className="font-semibold">{s.town}, {s.district}, {s.region}</div></div>
                  <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">Zone</div><div className="font-semibold">{s.associationNode?.name}</div></div>
                </div>
                <div className="space-y-1.5"><Label>Motto</Label><Input value={form.motto} onChange={(e) => setForm({ ...form, motto: e.target.value })} /></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                  <div className="space-y-1.5"><Label>Email</Label><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>NaSIA status</Label>
                    <Select value={form.nasiaStatus} onValueChange={(v) => setForm({ ...form, nasiaStatus: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="LICENSED">Licensed</SelectItem><SelectItem value="PROVISIONAL">Provisional</SelectItem><SelectItem value="PENDING">Pending</SelectItem><SelectItem value="EXPIRED">Expired</SelectItem></SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>GNACOPS membership</Label>
                    <Select value={form.gnacopsStatus} onValueChange={(v) => setForm({ ...form, gnacopsStatus: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="VERIFIED">Verified</SelectItem><SelectItem value="PENDING">Pending</SelectItem><SelectItem value="LAPSED">Lapsed</SelectItem></SelectContent>
                    </Select>
                  </div>
                </div>
                <Button className="gap-1.5" onClick={saveSchool} disabled={busy}><Save className="size-4" /> {busy ? "Saving…" : "Save profile"}</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><GraduationCap className="size-4" /> Curriculum pathway</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Curricula offered <span className="text-muted-foreground font-normal">— tap all that apply; the first is the primary track</span></Label>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {(["GES", "CAIE", "IB"] as const).map((key, idx) => {
                      const on = (form.curricula ?? []).includes(key);
                      const primary = (form.curricula ?? [])[0] === key;
                      return (
                        <button
                          key={key} type="button"
                          onClick={() => {
                            const cur = form.curricula ?? [];
                            let next = on ? cur.filter((c: string) => c !== key) : [...cur, key];
                            if (!next.length) next = [key]; // always keep one
                            setForm({ ...form, curricula: next, curriculum: next[0] });
                          }}
                          className={cn("rounded-xl border p-3 text-left transition-colors cursor-pointer", on ? "border-primary bg-primary/5" : "hover:border-primary/40")}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-semibold">{CURRICULA[key].label}</span>
                            {primary && <Badge className="text-[10px]">Primary</Badge>}
                          </div>
                          <p className="text-[11px] text-muted-foreground mt-1 leading-snug">{CURRICULA[key].full.split(" — ")[0]}</p>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-muted-foreground">International schools (Datus, Tema International…) run the national GES track alongside Cambridge or IB — lesson notes and schemes then pick the framework per subject.</p>
                </div>
                <div className={`rounded-xl border p-4 ${JSON.stringify(form.curricula ?? []) === JSON.stringify(s.curricula ? JSON.parse(s.curricula) : [s.curriculum]) ? "" : "border-amber-400 bg-amber-50/50 dark:bg-amber-950/20"}`}>
                  <div className="font-medium text-sm">{SCALES_TABLE[(form.curricula ?? [])[0]]?.name}</div>
                  <p className="text-xs text-muted-foreground mt-1">{SCALES_TABLE[(form.curricula ?? [])[0]]?.blurb}</p>
                  <div className="mt-3 space-y-1">
                    {SCALES_TABLE[(form.curricula ?? [])[0]]?.bands.map((b: any) => (
                      <div key={b.grade} className="flex justify-between text-xs">
                        <span><b>{b.grade}</b> · {b.label}</span>
                        <span className="text-muted-foreground">≥ {b.min}%</span>
                      </div>
                    ))}
                  </div>
                  {JSON.stringify(form.curricula ?? []) !== JSON.stringify(s.curricula ? JSON.parse(s.curricula) : [s.curriculum]) && <div className="text-xs text-amber-700 dark:text-amber-400 mt-3 font-medium">Saving re-labels class stages and applies the primary curriculum's grading scale to generated report cards.</div>}
                </div>
              </CardContent>
            </Card>

            <Card className="min-w-0 lg:row-span-2">
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><ReceiptText className="size-4" /> Branding &amp; receipts</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {/* logo */}
                <div className="flex items-center gap-3">
                  <div className="size-16 rounded-xl border bg-secondary/50 flex items-center justify-center overflow-hidden shrink-0">
                    {branding.logoUrl ? <img src={branding.logoUrl} alt="School logo" className="size-full object-contain" /> : <ImageUp className="size-6 text-muted-foreground/50" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Label className="text-xs">School logo (receipt letterheads)</Label>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      <Input type="file" accept="image/*" className="h-8 w-44 max-w-full text-xs file:mr-1.5 file:h-6 file:px-2 file:text-xs"
                        onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setBranding({ ...branding, logoUrl: await imageToDataUrl(f, 256, 256) }); } catch (err: any) { toast({ title: "Skipped", description: err.message, variant: "destructive" }); } }} />
                      {branding.logoUrl && <Button size="sm" variant="ghost" className="h-8 text-xs text-muted-foreground" onClick={() => setBranding({ ...branding, logoUrl: null })}>Remove</Button>}
                    </div>
                  </div>
                </div>
                {/* head-teacher signature */}
                <div className="flex items-center gap-3">
                  <div className="h-14 w-40 rounded-xl border bg-secondary/50 flex items-center justify-center overflow-hidden shrink-0">
                    {branding.signatureUrl ? <img src={branding.signatureUrl} alt="Head-teacher signature" className="h-full object-contain" /> : <ImageUp className="size-6 text-muted-foreground/50" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Label className="text-xs">Head-teacher / bursar signature (receipts)</Label>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      <Input type="file" accept="image/*" className="h-8 w-44 max-w-full text-xs file:mr-1.5 file:h-6 file:px-2 file:text-xs"
                        onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setBranding({ ...branding, signatureUrl: await imageToDataUrl(f, 320, 120) }); } catch (err: any) { toast({ title: "Skipped", description: err.message, variant: "destructive" }); } }} />
                      {branding.signatureUrl && <Button size="sm" variant="ghost" className="h-8 text-xs text-muted-foreground" onClick={() => setBranding({ ...branding, signatureUrl: null })}>Remove</Button>}
                    </div>
                  </div>
                </div>
                {/* SSNIT logo (statutory payroll reports) */}
                <div className="flex items-center gap-3">
                  <div className="size-16 rounded-xl border bg-secondary/50 flex items-center justify-center overflow-hidden shrink-0">
                    {branding.ssnitLogoUrl ? <img src={branding.ssnitLogoUrl} alt="SSNIT logo" className="size-full object-contain" /> : <ImageUp className="size-6 text-muted-foreground/50" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Label className="text-xs">SSNIT logo (Tier 1 / Tier 2 statutory reports)</Label>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      <Input type="file" accept="image/*" className="h-8 w-44 max-w-full text-xs file:mr-1.5 file:h-6 file:px-2 file:text-xs"
                        onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setBranding({ ...branding, ssnitLogoUrl: await imageToDataUrl(f, 256, 256) }); } catch (err: any) { toast({ title: "Skipped", description: err.message, variant: "destructive" }); } }} />
                      {branding.ssnitLogoUrl && <Button size="sm" variant="ghost" className="h-8 text-xs text-muted-foreground" onClick={() => setBranding({ ...branding, ssnitLogoUrl: null })}>Remove</Button>}
                    </div>
                  </div>
                </div>
                {/* wave 147 — the gallery: see every sheet before picking */}
                <GalleryLauncher onClick={() => setGalleryOpen(true)} />
                {/* default receipt style */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label>Default receipt style</Label>
                    <button type="button" onClick={() => setGalleryOpen(true)} className="text-[11px] font-medium text-primary hover:underline">Preview all styles</button>
                  </div>
                  <Select value={branding.receiptStyle} onValueChange={(v) => setBranding({ ...branding, receiptStyle: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LEGACY">Legacy CI3 — the old system's Courier counter receipt</SelectItem>
                      <SelectItem value="A5">Standard A5 — kente-accented, itemised</SelectItem>
                      <SelectItem value="FORMAL">Formal Bursar A5 — serif, dotted fields, amount in words</SelectItem>
                      <SelectItem value="MODERN">Modern Gradient — bold paid banner</SelectItem>
                      <SelectItem value="THERMAL">Thermal 80mm — counter roll printer</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">Every newly issued receipt (fees, counter, store, transport) opens in this style. Cashiers can still reprint in another style.</p>
                </div>
                {/* wave 47 — CI3 terminal_report_style + creche_exam_template parity:
                    default marksheet print template + early-years template */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 min-w-0">
                    <Label>Default marksheet template</Label>
                    <Select value={branding.marksheetStyle} onValueChange={(v) => setBranding({ ...branding, marksheetStyle: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="classic">Classic GES — grading key, boxed marks, arrears block</SelectItem>
                        <SelectItem value="modern">Modern chart — colour-coded grades, subject bar chart</SelectItem>
                        <SelectItem value="compact">Compact A5 — booklet-style</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">Terminal report sheets open in this template (Results → Marksheet still offers per-print overrides).</p>
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <Label>Early-years template</Label>
                    <Select value={branding.crecheStyle} onValueChange={(v) => setBranding({ ...branding, crecheStyle: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="creche">Booklet — domain rating codes, physical development grid</SelectItem>
                        <SelectItem value="creche2">Checkmark grid — one column per rating code</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">Crèche / nursery / playgroup classes print this template by default.</p>
                  </div>
                </div>
                <Button className="gap-1.5" disabled={busy} onClick={() => savePreferences({ logoUrl: branding.logoUrl, signatureUrl: branding.signatureUrl, ssnitLogoUrl: branding.ssnitLogoUrl, receiptStyle: branding.receiptStyle, marksheetStyle: branding.marksheetStyle, crecheStyle: branding.crecheStyle })}>
                  <Save className="size-4" /> {busy ? "Saving…" : "Save branding, receipts & templates"}
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── CI3 system_settings_modern — General + Payment + Security tabs ── */}
        <TabsContent value="system">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><SettingsIcon className="size-4" /> School information</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">System name</div><div className="font-semibold">{s.name}</div></div>
                  <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">Location</div><div className="font-semibold">{s.town}, {s.district}, {s.region}</div></div>
                </div>
                <div className="space-y-1.5"><Label>School&rsquo;s slogan</Label><Input value={sys.slogan ?? ""} onChange={(e) => setSys({ ...sys, slogan: e.target.value })} placeholder="Wisdom knots, bright futures" /></div>
                <div className="space-y-1.5"><Label>Address</Label><Textarea rows={2} value={sys.address ?? ""} onChange={(e) => setSys({ ...sys, address: e.target.value })} placeholder="Street / locality" /></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5"><Label>Box number</Label><Input value={sys.boxNumber ?? ""} onChange={(e) => setSys({ ...sys, boxNumber: e.target.value })} placeholder="P.O. Box &hellip;" /></div>
                  <div className="space-y-1.5"><Label>Digital address (GhanaPost GPS)</Label><Input value={sys.digitalAddress ?? ""} onChange={(e) => setSys({ ...sys, digitalAddress: e.target.value })} placeholder="GA-123-4567" /></div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5"><Label>Website</Label><Input value={sys.website ?? ""} onChange={(e) => setSys({ ...sys, website: e.target.value })} placeholder="https://&hellip;" /></div>
                  <div className="space-y-1.5"><Label>SSNIT Establishment Number</Label><Input value={sys.ssnitNumber ?? ""} onChange={(e) => setSys({ ...sys, ssnitNumber: e.target.value })} placeholder="Employer registration with SSNIT" /></div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5"><Label>Currency</Label><Input value={sys.currency ?? "GHS"} disabled /></div>
                  <div className="space-y-1.5"><Label>System email</Label><Input value={s.email ?? ""} disabled /></div>
                </div>
              </CardContent>
            </Card>
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Banknote className="size-4" /> Payment settings</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>Half payment expected by</Label>
                      <Select value={sys.halfPaymentBy ?? "First Week"} onValueChange={(v) => setSys({ ...sys, halfPaymentBy: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="First Week">First week of term</SelectItem>
                          <SelectItem value="Second Week">Second week of term</SelectItem>
                          <SelectItem value="Third Week">Third week of term</SelectItem>
                          <SelectItem value="Fourth Week">Fourth week of term</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5"><Label>Full payment expected by</Label><DateField value={sys.fullPaymentBy ? String(sys.fullPaymentBy).slice(0, 10) : ""} onChange={(v) => setSys({ ...sys, fullPaymentBy: v ?? "" })} /></div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5"><Label>Mobile money account name</Label><Input value={sys.momoAccountName ?? ""} onChange={(e) => setSys({ ...sys, momoAccountName: e.target.value })} placeholder="Golden Excellence Academy" /></div>
                    <div className="space-y-1.5"><Label>Mobile money number</Label><Input value={sys.momoAccountNumber ?? ""} onChange={(e) => setSys({ ...sys, momoAccountNumber: e.target.value })} placeholder="024 000 0000 (MTN)" /></div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><ShieldCheck className="size-4" /> Financial security</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <label className="flex items-start gap-3 rounded-lg border p-3 cursor-pointer">
                    <Checkbox checked={!!sys.autoLock} onCheckedChange={(v) => setSys({ ...sys, autoLock: !!v })} />
                    <span>
                      <span className="text-sm font-medium block">Auto-lock invoices &amp; payments</span>
                      <span className="text-xs text-muted-foreground">Payments lock on creation and invoices lock once fully paid &mdash; edits then require an approved modification request.</span>
                    </span>
                  </label>
                  <div className="rounded-lg border-l-4 border-blue-400 bg-blue-50 dark:bg-blue-950/40 p-3 text-xs text-muted-foreground">
                    Locked records change only through the modification-request queue (Fees &rarr; Approvals), keeping an audit trail of who changed what.
                  </div>
                </CardContent>
              </Card>
              <Button className="gap-1.5" onClick={saveSystem} disabled={busy}><Save className="size-4" /> {busy ? "Saving…" : "Save all settings"}</Button>
            </div>
          </div>
        </TabsContent>

        {/* ── Branding — the dedicated tab reuses the profile card&rsquo;s branding block
             (the uploads live in one place; the tab deep-links straight to them) ── */}
        <TabsContent value="branding">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><ReceiptText className="size-4" /> Branding, signatures &amp; receipts</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground">Upload once &mdash; the school logo prints on receipts and report cards, the head-teacher signature signs them, and the SSNIT logo heads the Tier&nbsp;1 / Tier&nbsp;2 statutory schedules. Manage the uploads from the <button className="text-primary underline" onClick={() => setTab("profile")}>Profile tab</button> (Branding &amp; receipts card).</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border p-3 text-center">
                  <div className="mx-auto size-20 rounded-xl border bg-secondary/50 flex items-center justify-center overflow-hidden">
                    {branding.logoUrl ? <img src={branding.logoUrl} alt="School logo" className="size-full object-contain" /> : <ImageUp className="size-7 text-muted-foreground/50" />}
                  </div>
                  <div className="mt-2 text-xs font-semibold">School logo</div>
                  <div className="text-[11px] text-muted-foreground">receipt letterheads</div>
                </div>
                <div className="rounded-xl border p-3 text-center">
                  <div className="mx-auto h-20 w-full rounded-xl border bg-secondary/50 flex items-center justify-center overflow-hidden">
                    {branding.signatureUrl ? <img src={branding.signatureUrl} alt="Head-teacher signature" className="h-full object-contain" /> : <ImageUp className="size-7 text-muted-foreground/50" />}
                  </div>
                  <div className="mt-2 text-xs font-semibold">Head-teacher signature</div>
                  <div className="text-[11px] text-muted-foreground">signs receipts &amp; reports</div>
                </div>
                <div className="rounded-xl border p-3 text-center">
                  <div className="mx-auto size-20 rounded-xl border bg-secondary/50 flex items-center justify-center overflow-hidden">
                    {branding.ssnitLogoUrl ? <img src={branding.ssnitLogoUrl} alt="SSNIT logo" className="size-full object-contain" /> : <ImageUp className="size-7 text-muted-foreground/50" />}
                  </div>
                  <div className="mt-2 text-xs font-semibold">SSNIT logo</div>
                  <div className="text-[11px] text-muted-foreground">Tier 1 / Tier 2 reports</div>
                </div>
              </div>
              {/* wave 147 — the gallery: see every sheet before picking */}
              <GalleryLauncher onClick={() => setGalleryOpen(true)} />
              <div className="space-y-1.5 max-w-sm">
                <div className="flex items-center justify-between gap-2">
                  <Label>Default receipt style</Label>
                  <button type="button" onClick={() => setGalleryOpen(true)} className="text-[11px] font-medium text-primary hover:underline">Preview all styles</button>
                </div>
                <Select value={branding.receiptStyle} onValueChange={(v) => setBranding({ ...branding, receiptStyle: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                      <SelectItem value="LEGACY">Legacy CI3 — the old system's Courier counter receipt</SelectItem>
                    <SelectItem value="A5">Standard A5 &mdash; kente-accented, itemised</SelectItem>
                    <SelectItem value="FORMAL">Formal Bursar A5 &mdash; serif, dotted fields, amount in words</SelectItem>
                    <SelectItem value="MODERN">Modern Gradient &mdash; bold paid banner</SelectItem>
                    <SelectItem value="THERMAL">Thermal 80mm &mdash; counter roll printer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {/* wave 47 — CI3 terminal_report_style + creche_exam_template parity */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 min-w-0">
                  <Label>Default marksheet template</Label>
                  <Select value={branding.marksheetStyle} onValueChange={(v) => setBranding({ ...branding, marksheetStyle: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="classic">Classic GES &mdash; grading key, boxed marks, arrears block</SelectItem>
                      <SelectItem value="modern">Modern chart &mdash; colour-coded grades, subject bar chart</SelectItem>
                      <SelectItem value="compact">Compact A5 &mdash; booklet-style</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">Terminal report sheets open in this template.</p>
                </div>
                <div className="space-y-1.5 min-w-0">
                  <Label>Early-years template</Label>
                  <Select value={branding.crecheStyle} onValueChange={(v) => setBranding({ ...branding, crecheStyle: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="creche">Booklet &mdash; domain rating codes, physical development grid</SelectItem>
                      <SelectItem value="creche2">Checkmark grid &mdash; one column per rating code</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-[11px] text-muted-foreground">Crèche / nursery / playgroup classes print this template by default.</p>
                </div>
              </div>
              <Button className="gap-1.5" disabled={busy} onClick={() => savePreferences({ logoUrl: branding.logoUrl, signatureUrl: branding.signatureUrl, ssnitLogoUrl: branding.ssnitLogoUrl, receiptStyle: branding.receiptStyle, marksheetStyle: branding.marksheetStyle, crecheStyle: branding.crecheStyle })}>
                <Save className="size-4" /> {busy ? "Saving…" : "Save branding & receipts"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Theme (CI3 theme_settings.php parity): preset swatch cards +
             custom pickers — applies instantly, every member sees it next load.
             Super-admin-only: the school's colour scheme is their call ── */}
        {canTheme && (
        <TabsContent value="theme">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Palette className="size-4" /> Theme customization</CardTitle></CardHeader>
            <CardContent className="space-y-6">
              <p className="text-xs text-muted-foreground">Pick the colour scheme for your system — the top bar, sidebar, buttons, modal headers, cards and charts all follow it. Choose a predefined theme below or mix your own with the custom pickers (CI3 app_theme parity). Applies instantly for everyone at next sign-in.</p>

              <div>
                <h3 className="mb-3 text-sm font-semibold flex items-center gap-1.5"><Sparkles className="size-4 text-primary" /> Predefined themes</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {THEME_PRESETS.map((p) => {
                    const active = themeState.primary.toLowerCase() === p.primary.toLowerCase() && themeState.secondary.toLowerCase() === p.secondary.toLowerCase();
                    return (
                      <button
                        key={p.key}
                        onClick={() => applyTheme({ action: "preset", theme: p.key })}
                        disabled={busy}
                        className={cn(
                          "rounded-xl border-2 overflow-hidden text-left transition-all hover:-translate-y-0.5 hover:shadow-md",
                          active ? "border-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.15)]" : "border-border",
                        )}
                        title={`Apply ${p.name}`}
                      >
                        <div className="relative h-20" style={{ background: `linear-gradient(135deg, ${p.primary} 0%, ${p.secondary} 100%)` }}>
                          <div className="absolute bottom-2 left-2 right-2 h-4 rounded" style={{ background: p.accent }} />
                        </div>
                        <div className="flex items-center justify-between px-2.5 py-2 bg-secondary/40">
                          <span className="text-xs font-semibold">{p.name}</span>
                          {active && <CheckCircle2 className="size-4 text-emerald-500" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t pt-5">
                <h3 className="mb-3 text-sm font-semibold flex items-center gap-1.5"><Pencil className="size-4 text-primary" /> Custom theme</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Primary colour</Label>
                    <input type="color" value={customTheme.primary} onChange={(e) => { setCustomTheme({ ...customTheme, primary: e.target.value }); previewCustom(); }} className="h-11 w-full cursor-pointer rounded-lg border bg-card p-1" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Secondary colour</Label>
                    <input type="color" value={customTheme.secondary} onChange={(e) => { setCustomTheme({ ...customTheme, secondary: e.target.value }); previewCustom(); }} className="h-11 w-full cursor-pointer rounded-lg border bg-card p-1" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Accent colour</Label>
                    <input type="color" value={customTheme.accent} onChange={(e) => { setCustomTheme({ ...customTheme, accent: e.target.value }); previewCustom(); }} className="h-11 w-full cursor-pointer rounded-lg border bg-card p-1" />
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-2 flex-wrap">
                  <Button className="gap-1.5" disabled={busy} onClick={() => applyTheme({ action: "custom", ...customTheme, name: "Custom" })}>
                    <Save className="size-4" /> {busy ? "Applying&hellip;" : "Apply custom theme"}
                  </Button>
                  <Button variant="outline" className="gap-1.5" onClick={previewCustom} disabled={busy}>
                    <Sparkles className="size-4" /> Preview (reloads on sign-in if not saved)
                  </Button>
                  <span className="text-xs text-muted-foreground">Current: <b>{themeState.name}</b> — {themeState.primary} / {themeState.secondary} / {themeState.accent}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        )}

        {/* ── Statutory rates (CI3 payroll_statutory_settings parity) ── */}
        <TabsContent value="statutory">
          <div className="space-y-4">
            <div className="rounded-lg border-l-4 border-amber-400 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-muted-foreground">
              <b className="text-amber-800 dark:text-amber-300">Important:</b> changes affect all <i>new</i> payroll calculations &mdash; existing payslips keep the rates they were computed with. Verify rates with the Ghana Revenue Authority before making changes.
            </div>
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><ShieldCheck className="size-4" /> Statutory deduction rates</CardTitle></CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-secondary/70">
                      <tr className="text-left border-b">
                        <th className="px-4 py-2.5 font-medium">Deduction type</th>
                        <th className="px-4 py-2.5 font-medium">Description</th>
                        <th className="px-4 py-2.5 font-medium text-center w-32">Rate (%)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {([
                        ["ssnitTier1Employer", "SSNIT Tier 1 \u2014 Employer", "Employer contribution to SSNIT Tier 1 (applied to basic salary)"],
                        ["ssnitTier1Employee", "SSNIT Tier 1 \u2014 Employee", "Employee share deducted for PAYE computation (5.5% statutory, 5% typical net scheme)"],
                        ["ssnitTier2", "SSNIT Tier 2", "Occupational pension contribution ( Tier 2 fund)"],
                        ["getfund", "GETFund", "Ghana Education Trust Fund levy on basic salary"],
                        ["nhil", "NHIL", "National Health Insurance Levy on basic salary"],
                      ] as const).map(([key, label, desc]) => (
                        <tr key={key} className="border-b last:border-0">
                          <td className="px-4 py-2.5 font-medium">{label}</td>
                          <td className="px-4 py-2.5 text-xs text-muted-foreground">{desc}</td>
                          <td className="px-4 py-2.5">
                            <Input type="number" min="0" max="100" step="0.01" className="h-9 text-center" value={rates[key] ?? 0}
                              onChange={(e) => setRates({ ...rates, [key]: parseFloat(e.target.value) || 0 })} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t px-4 py-3">
                  <Button className="gap-1.5" onClick={saveRates} disabled={busy}><Save className="size-4" /> {busy ? "Saving&hellip;" : "Save all changes"}</Button>
                  <Button variant="outline" onClick={load} disabled={busy}>Reset to saved values</Button>
                  <span className="text-xs text-muted-foreground ml-auto">Tier-1 contributions are capped at ₵35,000/month pensionable earnings. Full schedules print from Payroll &rarr; SSNIT reports.</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ── Database backups (CI3 admin/backup parity — backup.manage only) ── */}
        {canBackup && currentSchoolId && (
        <TabsContent value="backup">
          <BackupTab schoolId={currentSchoolId} />
        </TabsContent>
        )}

        <TabsContent value="classes">
          <Card>
            <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-base">Classes & streams</CardTitle>
                <p className="text-xs text-muted-foreground mt-1">Ordered Creche → Nursery → KG → Basic 1–6 → JHS · create classes, sections and assign streams in <b>Classes &amp; Timetable</b>.</p>
              </div>
              <Button size="sm" className="gap-1.5" onClick={() => setClsOpen(true)}><Plus className="size-4" /> Add class</Button>
            </CardHeader>
            <CardContent className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.classrooms.map((c: any) => (
                <div key={c.id} className="rounded-lg border p-3">
                  <div className="font-medium text-sm">{c.name}</div>
                  <div className="text-xs text-muted-foreground">{c.stage} · capacity {c.capacity}</div>
                  <Badge variant="secondary" className="mt-2">{c.grade}</Badge>
                  {(c.sections ?? []).length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {c.sections.map((s: any) => (
                        <Badge key={s.id} variant="outline" className="text-[10px] gap-1"><Layers className="size-2.5" /> {s.name}</Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subjects">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><BookOpen className="size-4" /> Subjects offered ({s.curriculum} pathway)</CardTitle></CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {data.subjects.map((sub: any) => (
                <Badge key={sub.id} variant="secondary" className="py-1.5 text-xs">{sub.name}</Badge>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="calendar">
          <SessionCalendar />
        </TabsContent>

        <TabsContent value="staff">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Users className="size-4" /> Staff</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {data.staff.map((st: any) => (
                <div key={st.id} className="rounded-lg border p-3 flex items-center justify-between">
                  <div>
                    <div className="font-medium text-sm">{st.fullName}</div>
                    <div className="text-xs text-muted-foreground">{st.title ?? st.role}</div>
                  </div>
                  <Badge variant="outline">{st.role}</Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="grading">
          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Active grading scale — {s.curriculum}</CardTitle></CardHeader>
            <CardContent>
              <div className="rounded-xl border overflow-hidden">
                <table className="w-full text-sm">
                  <thead><tr className="bg-secondary text-left"><th className="px-3 py-2 font-medium">Grade</th><th className="px-3 py-2 font-medium">Descriptor</th><th className="px-3 py-2 font-medium text-right">Minimum score</th></tr></thead>
                  <tbody>
                    {SCALES_TABLE[s.curriculum]?.bands.map((b: any) => (
                      <tr key={b.grade} className="border-t"><td className="px-3 py-2 font-semibold">{b.grade}</td><td className="px-3 py-2">{b.label}</td><td className="px-3 py-2 text-right tabular-nums">{b.min}%</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground mt-3">{SCALES_TABLE[s.curriculum]?.examLabel} — class score 30% + exam 70% (GES basic convention).</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="waec">
          <WaecGradingTab />
        </TabsContent>

        <TabsContent value="earlyyears">
          <EarlyYearsTab />
        </TabsContent>

        <TabsContent value="sba">
          <SbaConfigTab />
        </TabsContent>

        <TabsContent value="reportlib">
          <ReportLibraryTab data={data} onChanged={load} />
        </TabsContent>
      </Tabs>

      <AddClassDialog open={clsOpen} onOpenChange={setClsOpen} onDone={load} />

      {/* wave 147 — every print template, previewed with this school's letterhead */}
      <TemplateGallery
        open={galleryOpen}
        onOpenChange={setGalleryOpen}
        school={gallerySchool}
        defaults={{ receipt: branding.receiptStyle, marksheet: branding.marksheetStyle, creche: branding.crecheStyle }}
        onPick={galleryPick}
      />
    </div>
  );
}

function AddClassDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const { currentSchoolId } = useStore();
  const [form, setForm] = useState({ name: "", grade: "B1", stage: "Primary (SBC)", capacity: "30" });
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!form.name) { toast({ title: "Class name required" }); return; }
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/settings`, { action: "create-classroom", ...form, capacity: Number(form.capacity) });
      toast({ title: "Class created" });
      onOpenChange(false); onDone();
    } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
    finally { setBusy(false); }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Add a class</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2"><Label>Class name</Label><Input placeholder="e.g. Basic 6 — Emerald" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="space-y-1.5">
            <Label>Grade level</Label>
            <Input value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} placeholder="B6 / Year 6 / MYP 2" />
          </div>
          <div className="space-y-1.5"><Label>Capacity</Label><Input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Stage</Label>
            <Select value={form.stage} onValueChange={(v) => setForm({ ...form, stage: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Kindergarten (SBC)">Kindergarten (SBC)</SelectItem>
                <SelectItem value="Primary (SBC)">Primary (SBC)</SelectItem>
                <SelectItem value="Common Core (CCP)">Common Core (CCP)</SelectItem>
                <SelectItem value="Cambridge Primary">Cambridge Primary</SelectItem>
                <SelectItem value="Cambridge Lower Secondary">Cambridge Lower Secondary</SelectItem>
                <SelectItem value="Cambridge Upper Secondary / IGCSE">Cambridge Upper Secondary / IGCSE</SelectItem>
                <SelectItem value="IB Primary Years Programme">IB Primary Years Programme</SelectItem>
                <SelectItem value="IB Middle Years Programme">IB Middle Years Programme</SelectItem>
                <SelectItem value="IB Diploma Programme">IB Diploma Programme</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>{busy ? "Creating…" : "Create class"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── REPORT SHEET LIBRARY — remark templates & conduct traits (iedupro parity) ── */
const TEMPLATE_CATEGORIES: { value: string; label: string; hint: string }[] = [
  { value: "TEACHER_POSITIVE", label: "Teacher — positive", hint: "used for scores ≥ 68%" },
  { value: "TEACHER_NEUTRAL", label: "Teacher — neutral", hint: "used for 40–67%" },
  { value: "TEACHER_NEGATIVE", label: "Teacher — concern", hint: "used below 40%" },
  { value: "HEAD_RANGE", label: "Head — by average band", hint: "picked by the learner's overall average" },
];

function ReportLibraryTab({ data, onChanged }: { data: any; onChanged: () => void }) {
  const { currentSchoolId } = useStore();
  const templates: { id: string; category: string; minPercent: number | null; maxPercent: number | null; text: string; active: boolean }[] = data.remarkTemplates ?? [];
  const conductItems: { id: string; name: string; kind: string; active: boolean }[] = data.conductItems ?? [];
  const [busy, setBusy] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ category: string; minPercent: string; maxPercent: string; text: string }>({ category: "TEACHER_POSITIVE", minPercent: "", maxPercent: "", text: "" });
  const [conductDraft, setConductDraft] = useState<{ name: string; kind: string }>({ name: "", kind: "CONDUCT" });

  async function act(payload: Record<string, unknown>, key: string, okMsg: string) {
    if (!currentSchoolId) return;
    setBusy(key);
    try {
      const res = await apiPost<any>(`/api/school/${currentSchoolId}/settings`, payload);
      toast({ title: okMsg, description: res.created ? `${res.created} starter entries added.` : undefined });
      onChanged();
    } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
    finally { setBusy(null); }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      {/* remark templates */}
      <Card>
        <CardHeader className="pb-3 flex-row items-center justify-between space-y-0 flex-wrap gap-2">
          <CardTitle className="text-base flex items-center gap-2"><MessageSquareQuote className="size-4" /> Remarks library ({templates.length})</CardTitle>
          <Button size="sm" variant="outline" className="h-8 gap-1.5" disabled={busy === "seed" || templates.length > 0} onClick={() => act({ action: "seed-remark-templates" }, "seed", "Starter library loaded")}>
            <Sparkles className="size-3.5" /> Load starters
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            When report cards are generated, a remark is drawn at random from the matching band — subject remarks by score, head remarks by the learner&apos;s average. Keep several per band for natural variety.
          </p>
          {templates.length === 0 ? (
            <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
              No custom remarks yet — the generator falls back to built-in phrases. Load the starter library or add your own below.
            </div>
          ) : (
            <div className="rounded-xl border max-h-[320px] overflow-y-auto nice-scroll divide-y">
              {templates.map((t) => {
                const cat = TEMPLATE_CATEGORIES.find((c) => c.value === t.category);
                return (
                  <div key={t.id} className="p-2.5 flex items-start gap-2.5">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary" className="text-[10px]">{cat?.label ?? t.category}</Badge>
                        {t.category === "HEAD_RANGE" && <Badge variant="outline" className="text-[10px]">{t.minPercent}–{t.maxPercent}%</Badge>}
                        {!t.active && <Badge variant="outline" className="text-[10px] text-muted-foreground">off</Badge>}
                      </div>
                      <p className="text-[13px] mt-1 leading-snug">{t.text}</p>
                    </div>
                    <div className="flex flex-col gap-1">
                      <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px]" disabled={busy === t.id} onClick={() => act({ action: "toggle-remark-template", id: t.id, active: !t.active }, t.id, t.active ? "Template disabled" : "Template enabled")}>{t.active ? "Disable" : "Enable"}</Button>
                      <Button size="sm" variant="ghost" className="h-6 px-2 text-[11px] text-destructive" disabled={busy === t.id} onClick={() => act({ action: "delete-remark-template", id: t.id }, t.id, "Template deleted")}><Trash2 className="size-3" /></Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {/* add form */}
          <div className="rounded-xl border bg-secondary/30 p-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <Select value={draft.category} onValueChange={(v) => setDraft({ ...draft, category: v })}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TEMPLATE_CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value} className="text-xs">
                      <span className="flex flex-col"><span>{c.label}</span><span className="text-[10px] text-muted-foreground">{c.hint}</span></span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {draft.category === "HEAD_RANGE" ? (
                <div className="flex gap-1.5">
                  <Input className="h-8 text-xs" placeholder="from %" value={draft.minPercent} onChange={(e) => setDraft({ ...draft, minPercent: e.target.value })} />
                  <Input className="h-8 text-xs" placeholder="to %" value={draft.maxPercent} onChange={(e) => setDraft({ ...draft, maxPercent: e.target.value })} />
                </div>
              ) : <div className="text-[11px] text-muted-foreground self-center">Applies by subject score automatically.</div>}
            </div>
            <Textarea rows={2} className="text-[13px]" placeholder="e.g. A promising term — neater work and steadier revision will lift the scores further." value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} />
            <div className="flex justify-end">
              <Button size="sm" className="h-8 gap-1.5" disabled={!draft.text.trim() || busy === "add"} onClick={() => act({ action: "save-remark-template", category: draft.category, minPercent: draft.minPercent, maxPercent: draft.maxPercent, text: draft.text }, "add", "Remark template added").then(() => setDraft({ ...draft, text: "" }))}>
                <Plus className="size-3.5" /> Add remark
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* conduct & interests */}
      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><GraduationCap className="size-4" /> Conduct & interests ({conductItems.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Traits the class teacher can pick for the &quot;Conduct&quot; and &quot;Interests&quot; boxes on terminal report sheets.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {conductItems.length === 0 && <span className="text-sm text-muted-foreground">None yet — add the ones your school reports on.</span>}
            {conductItems.map((c) => (
              <Badge key={c.id} variant={c.kind === "INTEREST" ? "outline" : "secondary"} className="gap-1 py-1 pl-2.5 pr-1">
                {c.name}
                <button className="rounded-full hover:bg-destructive/15 p-0.5" disabled={busy === c.id} onClick={() => act({ action: "delete-conduct-item", id: c.id }, c.id, "Removed")} aria-label={`Remove ${c.name}`}>
                  <Trash2 className="size-3 text-destructive" />
                </button>
              </Badge>
            ))}
          </div>
          <div className="rounded-xl border bg-secondary/30 p-3 flex gap-2">
            <Input className="h-8 text-xs flex-1" placeholder="e.g. Polite & respectful" value={conductDraft.name} onChange={(e) => setConductDraft({ ...conductDraft, name: e.target.value })} />
            <Select value={conductDraft.kind} onValueChange={(v) => setConductDraft({ ...conductDraft, kind: v })}>
              <SelectTrigger className="h-8 w-28 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="CONDUCT" className="text-xs">Conduct</SelectItem>
                <SelectItem value="INTEREST" className="text-xs">Interest</SelectItem>
              </SelectContent>
            </Select>
            <Button size="sm" className="h-8 gap-1.5" disabled={!conductDraft.name.trim() || busy === "addc"} onClick={() => act({ action: "save-conduct-item", name: conductDraft.name, kind: conductDraft.kind }, "addc", "Added").then(() => setConductDraft({ name: "", kind: conductDraft.kind }))}>
              <Plus className="size-3.5" /> Add
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   WAEC RAW-SCORE GRADING (CI3 raw_score_grade parity) — the A1–F9
   scale used by exam-marks SMS, cumulative sheets and BECE
   aggregates. CRUD + CI3 stats (pass mark = lowest markFrom ≥ 50). */
type RawGradeRow = { id: string; name: string; gradePoint: string; gradePointNumeric: number; markFrom: number; markUpto: number; comment: string | null };

function WaecGradingTab() {
  const { currentSchoolId } = useStore();
  const [data, setData] = useState<{ grades: RawGradeRow[]; stats: { total: number; highest: number; lowest: number; passMark: number } } | null>(null);
  const [editing, setEditing] = useState<RawGradeRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<RawGradeRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => {
    if (!currentSchoolId) return;
    apiGet<{ grades: RawGradeRow[]; stats: { total: number; highest: number; lowest: number; passMark: number } }>(`/api/school/${currentSchoolId}/ops/academics?tab=rawgrades`)
      .then(setData)
      .catch((e) => toast({ title: "Load failed", description: e.message, variant: "destructive" }));
  };
  useEffect(load, [currentSchoolId]);

  async function remove(g: RawGradeRow) {
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/ops/academics`, { action: "rawgrade.delete", id: g.id });
      toast({ title: "Grade deleted", description: `${g.gradePoint} (${g.name}) removed from the scale.` });
      setDeleting(null);
      load();
    } catch (e: any) {
      toast({ title: "Delete failed", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  if (!data) return <LoadingBlock label="Loading WAEC grading scale…" />;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={<Award className="size-4" />} label="Total grades" value={data.stats.total} tone="primary" sub="A1 … F9 bands" />
        <StatCard label="Highest mark" value={`${data.stats.highest}%`} sub="top of the scale" />
        <StatCard label="Lowest mark" value={`${data.stats.lowest}%`} sub="bottom of the scale" />
        <StatCard label="Pass mark" value={`${data.stats.passMark}%`} tone="gold" sub="lowest credit band (≥ 50)" />
      </div>

      <Card>
        <CardHeader className="pb-3 flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="text-base">WAEC raw-score grades</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">Raw exam percentages map onto these bands for exam-marks SMS, cumulative sheets and the BECE aggregate (grade points summed).</p>
          </div>
          <Button size="sm" className="gap-1.5" onClick={() => setEditing("new")}><Plus className="size-4" /> Add grade</Button>
        </CardHeader>
        <CardContent className="p-0">
          {data.grades.length === 0 ? (
            <EmptyState icon={<Award className="size-5" />} title="No grades configured" hint="Add the A1–F9 WAEC bands so raw scores can be graded." />
          ) : (
            <div className="overflow-x-auto nice-scroll">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-secondary/70 backdrop-blur">
                  <tr className="text-left border-b">
                    <th className="px-3 py-2.5 font-medium">Grade</th>
                    <th className="px-3 py-2.5 font-medium">Remark</th>
                    <th className="px-3 py-2.5 font-medium text-right">Numeric</th>
                    <th className="px-3 py-2.5 font-medium text-right">Marks</th>
                    <th className="px-3 py-2.5 font-medium hidden md:table-cell">Comment</th>
                    <th className="px-3 py-2.5"></th>
                  </tr>
                </thead>
                <tbody>
                  {data.grades.map((g) => (
                    <tr key={g.id} className="border-b last:border-0 hover:bg-secondary/30">
                      <td className="px-3 py-2.5">
                        <Badge className={cn("font-semibold", g.markFrom >= 50 ? "bg-emerald-600" : g.markFrom >= 40 ? "bg-amber-600" : "bg-red-600")}>{g.gradePoint}</Badge>
                      </td>
                      <td className="px-3 py-2.5 font-medium">{g.name}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{g.gradePointNumeric}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{g.markFrom}–{g.markUpto}%</td>
                      <td className="px-3 py-2.5 text-muted-foreground hidden md:table-cell">{g.comment ?? "—"}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <Button size="sm" variant="outline" className="h-8 gap-1" onClick={() => setEditing(g)}><Pencil className="size-3.5" /> Edit</Button>
                        <Button size="sm" variant="ghost" className="h-8 size-8 p-0 text-destructive ml-1" onClick={() => setDeleting(g)} aria-label={`Delete ${g.gradePoint}`}><Trash2 className="size-4" /></Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <RawGradeDialog grade={editing} onOpenChange={(o) => !o && setEditing(null)} onDone={() => { setEditing(null); load(); }} />

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete grade {deleting?.gradePoint}?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting?.name} ({deleting?.markFrom}–{deleting?.markUpto}%) will be removed from the WAEC scale. Raw scores in that band will fall through to the next matching grade.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={busy} onClick={() => deleting && remove(deleting)}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function RawGradeDialog({ grade, onOpenChange, onDone }: { grade: RawGradeRow | "new" | null; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const { currentSchoolId } = useStore();
  const isNew = grade === "new";
  const [form, setForm] = useState({ name: "", gradePoint: "", gradePointNumeric: "1", markFrom: "0", markUpto: "100", comment: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (grade && grade !== "new") {
      setForm({ name: grade.name, gradePoint: grade.gradePoint, gradePointNumeric: String(grade.gradePointNumeric), markFrom: String(grade.markFrom), markUpto: String(grade.markUpto), comment: grade.comment ?? "" });
    } else if (grade === "new") {
      setForm({ name: "CREDIT", gradePoint: "", gradePointNumeric: "1", markFrom: "50", markUpto: "54", comment: "" });
    }
  }, [grade]);

  async function submit() {
    if (!form.name.trim() || !form.gradePoint.trim()) { toast({ title: "Remark name and grade point are required" }); return; }
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/ops/academics`, {
        action: isNew ? "rawgrade.create" : "rawgrade.update",
        id: isNew ? undefined : (grade as RawGradeRow).id,
        name: form.name, gradePoint: form.gradePoint, gradePointNumeric: Number(form.gradePointNumeric) || 0,
        markFrom: Number(form.markFrom), markUpto: Number(form.markUpto), comment: form.comment || null,
      });
      toast({ title: isNew ? "Grade added" : "Grade updated", description: `${form.gradePoint} · ${form.name} (${form.markFrom}–${form.markUpto}%).` });
      onDone();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <Dialog open={!!grade} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{isNew ? "Add WAEC grade" : `Edit grade ${grade ? grade.gradePoint : ""}`}</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5"><Label>Grade point *</Label><Input placeholder="e.g. C6" value={form.gradePoint} onChange={(e) => setForm({ ...form, gradePoint: e.target.value.toUpperCase().slice(0, 8) })} /></div>
          <div className="space-y-1.5">
            <Label>Remark name *</Label>
            <Select value={form.name} onValueChange={(v) => setForm({ ...form, name: v })}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                {["EXCELLENT", "VERY GOOD", "GOOD", "CREDIT", "PASS", "FAIL"].map((n) => <SelectItem key={n} value={n}>{n.charAt(0) + n.slice(1).toLowerCase()}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>Mark from (%)</Label><Input type="number" value={form.markFrom} onChange={(e) => setForm({ ...form, markFrom: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Mark up to (%)</Label><Input type="number" value={form.markUpto} onChange={(e) => setForm({ ...form, markUpto: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Grade numeric (BECE weight)</Label><Input type="number" value={form.gradePointNumeric} onChange={(e) => setForm({ ...form, gradePointNumeric: e.target.value })} /></div>
          <div className="space-y-1.5 sm:col-span-2"><Label>Comment</Label><Input placeholder="Shown with the grade" value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>{busy ? "Saving…" : isNew ? "Add grade" : "Save grade"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ═══════════════════════════════════════════════════════════════
   EARLY YEARS (CRÈCHE / KG) — NaCCA developmental-domain setup:
   the proficiency rating scale (code → label) and the domains with
   their observable skills, rated per learner in the Gradebook.      */
type CrecheScaleRow = { id: string; code: string; label: string; sortOrder: number };
type CrecheSkillRow = { id: string; domainId: string; name: string; sortOrder: number };
type CrecheDomainRow = { id: string; name: string; sortOrder: number; active: boolean; skills: CrecheSkillRow[] };

function EarlyYearsTab() {
  const { currentSchoolId } = useStore();
  const [data, setData] = useState<{ scale: CrecheScaleRow[]; domains: CrecheDomainRow[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [openDomain, setOpenDomain] = useState<string | null>(null);
  // scale draft row (new / editing)
  const [scaleDraft, setScaleDraft] = useState<{ id?: string; code: string; label: string; sortOrder: string }>({ code: "", label: "", sortOrder: "" });
  // domain draft
  const [domainDraft, setDomainDraft] = useState<{ id?: string; name: string; sortOrder: string; active: boolean } | null>(null);
  // skill drafts per domain
  const [skillDrafts, setSkillDrafts] = useState<Record<string, { id?: string; name: string; sortOrder: string }>>({});
  const [editSkill, setEditSkill] = useState<{ domainId: string; skill: CrecheSkillRow } | null>(null);

  const load = () => {
    if (!currentSchoolId) return;
    apiGet<{ scale: CrecheScaleRow[]; domains: CrecheDomainRow[] }>(`/api/school/${currentSchoolId}/ops/academics?action=creche-setup`)
      .then(setData)
      .catch((e) => toast({ title: "Load failed", description: e.message, variant: "destructive" }));
  };
  useEffect(load, [currentSchoolId]);

  async function act(payload: Record<string, unknown>, key: string, okMsg: string) {
    if (!currentSchoolId) return false;
    setBusy(key);
    try {
      await apiPost(`/api/school/${currentSchoolId}/ops/academics`, payload);
      toast({ title: okMsg });
      load();
      return true;
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
      return false;
    } finally { setBusy(null); }
  }

  if (!data) return <LoadingBlock label="Loading early-years setup…" />;

  const activeDomains = data.domains.filter((d) => d.active).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      {/* ── rating scale ── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><Baby className="size-4" /> Proficiency rating scale ({data.scale.length})</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Codes the KG / crèche teachers pick for every skill — e.g. <b>EX</b> Excellent … <b>NA</b> Needs Attention (NaCCA early-years convention). Seeded on first load.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-xl border max-h-72 overflow-y-auto nice-scroll divide-y">
            {data.scale.length === 0 && <div className="p-4 text-center text-sm text-muted-foreground">No codes yet — add the scale below.</div>}
            {data.scale.map((s) => (
              <div key={s.id} className="p-2.5 flex items-center gap-2.5">
                <Badge className="min-w-10 justify-center font-semibold">{s.code}</Badge>
                <Input
                  className="h-8 flex-1 text-sm"
                  defaultValue={s.label}
                  onBlur={(e) => e.target.value.trim() !== s.label && act({ action: "creche-scale-save", id: s.id, code: s.code, label: e.target.value, sortOrder: s.sortOrder }, s.id, `${s.code} label updated`)}
                  aria-label={`Label for ${s.code}`}
                />
                <Input
                  type="number" className="h-8 w-16 text-sm tabular-nums" defaultValue={s.sortOrder}
                  onBlur={(e) => Number(e.target.value) !== s.sortOrder && act({ action: "creche-scale-save", id: s.id, code: s.code, label: s.label, sortOrder: Number(e.target.value) || 0 }, s.id, `${s.code} order updated`)}
                  aria-label={`Sort order for ${s.code}`}
                />
                <Button size="sm" variant="ghost" className="size-8 p-0 text-destructive" disabled={busy === s.id} onClick={() => act({ action: "creche-scale-delete", id: s.id }, s.id, `${s.code} removed`)} aria-label={`Delete ${s.code}`}><Trash2 className="size-4" /></Button>
              </div>
            ))}
          </div>
          {/* add form */}
          <div className="rounded-xl border bg-secondary/30 p-3 flex flex-wrap gap-2">
            <Input className="h-8 w-20 font-semibold uppercase" placeholder="Code" value={scaleDraft.code} onChange={(e) => setScaleDraft({ ...scaleDraft, code: e.target.value.toUpperCase().slice(0, 8) })} aria-label="New rating code" />
            <Input className="h-8 flex-1 min-w-36" placeholder="Label (e.g. Emerging)" value={scaleDraft.label} onChange={(e) => setScaleDraft({ ...scaleDraft, label: e.target.value })} aria-label="New rating label" />
            <Input className="h-8 w-16 tabular-nums" type="number" placeholder="Order" value={scaleDraft.sortOrder} onChange={(e) => setScaleDraft({ ...scaleDraft, sortOrder: e.target.value })} aria-label="Sort order" />
            <Button size="sm" className="h-8 gap-1.5" disabled={!scaleDraft.code.trim() || !scaleDraft.label.trim() || busy === "scale-add"}
              onClick={async () => { const ok = await act({ action: "creche-scale-save", ...scaleDraft, sortOrder: Number(scaleDraft.sortOrder) || 0 }, "scale-add", `${scaleDraft.code} added to the scale`); if (ok) setScaleDraft({ code: "", label: "", sortOrder: "" }); }}>
              <Plus className="size-3.5" /> Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── domains & skills ── */}
      <Card>
        <CardHeader className="pb-3 flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <div>
            <CardTitle className="text-base">Developmental domains ({activeDomains} active)</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">NaCCA early-years domains, each with its observable skills / indicators. Expand a domain to manage its skills.</p>
          </div>
          <Button size="sm" className="gap-1.5" onClick={() => setDomainDraft({ name: "", sortOrder: String(data.domains.length + 1), active: true })}><Plus className="size-4" /> Add domain</Button>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {data.domains.length === 0 && <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">No domains yet — add the five NaCCA domains or reload to auto-seed defaults.</div>}
          {data.domains.map((d) => {
            const open = openDomain === d.id;
            const draft = skillDrafts[d.id] ?? { name: "", sortOrder: "" };
            return (
              <div key={d.id} className="rounded-xl border">
                <div className="flex flex-wrap items-center gap-2 p-2.5">
                  <button className="flex items-center gap-1.5 flex-1 min-w-40 text-left" onClick={() => setOpenDomain(open ? null : d.id)} aria-expanded={open}>
                    {open ? <ChevronDown className="size-4 text-muted-foreground" /> : <ChevronRight className="size-4 text-muted-foreground" />}
                    <span className="font-medium text-sm">{d.name}</span>
                    <Badge variant="secondary" className="text-[10px]">{d.skills.length} skills</Badge>
                    {!d.active && <Badge variant="outline" className="text-[10px] text-muted-foreground">inactive</Badge>}
                  </button>
                  <Checkbox
                    id={`dom-active-${d.id}`} checked={d.active}
                    onCheckedChange={(v) => act({ action: "creche-domain-save", id: d.id, name: d.name, sortOrder: d.sortOrder, active: v === true }, d.id, v ? `${d.name} activated` : `${d.name} deactivated (hidden from rating & reports)`)}
                  />
                  <Label htmlFor={`dom-active-${d.id}`} className="text-xs text-muted-foreground font-normal cursor-pointer">active</Label>
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] gap-1" onClick={() => setDomainDraft({ id: d.id, name: d.name, sortOrder: String(d.sortOrder), active: d.active })}><Pencil className="size-3" /> Rename</Button>
                  <Button size="sm" variant="ghost" className="size-7 p-0 text-destructive" disabled={busy === d.id} onClick={() => act({ action: "creche-domain-delete", id: d.id }, d.id, `${d.name} deleted with its ${d.skills.length} skills`)} aria-label={`Delete ${d.name}`}><Trash2 className="size-3.5" /></Button>
                </div>
                {open && (
                  <div className="border-t px-2.5 py-2 space-y-1.5">
                    {d.skills.map((sk) => (
                      <div key={sk.id} className="flex items-center gap-2 group">
                        <span className="text-[11px] text-muted-foreground tabular-nums w-6 text-right">{sk.sortOrder}</span>
                        {editSkill?.skill.id === sk.id ? (
                          <>
                            <Input className="h-8 flex-1 text-sm" value={editSkill.skill.name} onChange={(e) => setEditSkill({ domainId: d.id, skill: { ...sk, name: e.target.value } })} aria-label="Skill name" autoFocus />
                            <Input className="h-8 w-14 text-sm tabular-nums" type="number" value={editSkill.skill.sortOrder} onChange={(e) => setEditSkill({ domainId: d.id, skill: { ...sk, sortOrder: Number(e.target.value) || 0 } })} aria-label="Skill order" />
                            <Button size="sm" className="h-8 gap-1" disabled={busy === sk.id} onClick={async () => { const ok = await act({ action: "creche-skill-save", id: sk.id, domainId: d.id, name: editSkill.skill.name, sortOrder: editSkill.skill.sortOrder }, sk.id, "Skill updated"); if (ok) setEditSkill(null); }}><Save className="size-3.5" /> Save</Button>
                            <Button size="sm" variant="ghost" className="h-8" onClick={() => setEditSkill(null)}>Cancel</Button>
                          </>
                        ) : (
                          <>
                            <span className="flex-1 text-sm">{sk.name}</span>
                            <Button size="sm" variant="ghost" className="h-7 size-7 p-0 opacity-0 group-hover:opacity-100" onClick={() => setEditSkill({ domainId: d.id, skill: sk })} aria-label={`Edit ${sk.name}`}><PencilLine className="size-3.5" /></Button>
                            <Button size="sm" variant="ghost" className="h-7 size-7 p-0 text-destructive opacity-0 group-hover:opacity-100" disabled={busy === sk.id} onClick={() => act({ action: "creche-skill-delete", id: sk.id }, sk.id, "Skill removed")} aria-label={`Delete ${sk.name}`}><Trash2 className="size-3.5" /></Button>
                          </>
                        )}
                      </div>
                    ))}
                    {d.skills.length === 0 && <p className="text-xs text-muted-foreground px-1">No skills yet for this domain.</p>}
                    <div className="flex gap-2 pt-1">
                      <Input className="h-8 flex-1 text-sm" placeholder="New skill / indicator (e.g. Shares toys with peers)" value={draft.name} onChange={(e) => setSkillDrafts({ ...skillDrafts, [d.id]: { ...draft, name: e.target.value } })} aria-label={`New skill for ${d.name}`} />
                      <Input className="h-8 w-16 text-sm tabular-nums" type="number" placeholder="Order" value={draft.sortOrder} onChange={(e) => setSkillDrafts({ ...skillDrafts, [d.id]: { ...draft, sortOrder: e.target.value } })} aria-label="New skill order" />
                      <Button size="sm" className="h-8 gap-1.5" disabled={!draft.name.trim() || busy === `skill-add-${d.id}`}
                        onClick={async () => { const ok = await act({ action: "creche-skill-save", domainId: d.id, name: draft.name, sortOrder: Number(draft.sortOrder) || d.skills.length + 1 }, `skill-add-${d.id}`, "Skill added"); if (ok) setSkillDrafts({ ...skillDrafts, [d.id]: { name: "", sortOrder: "" } }); }}>
                        <Plus className="size-3.5" /> Add skill
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* domain rename / add dialog */}
      <Dialog open={!!domainDraft} onOpenChange={(o) => !o && setDomainDraft(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{domainDraft?.id ? "Rename domain" : "Add developmental domain"}</DialogTitle></DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2"><Label>Domain name *</Label><Input placeholder="e.g. Communication & Language" value={domainDraft?.name ?? ""} onChange={(e) => setDomainDraft(domainDraft ? { ...domainDraft, name: e.target.value } : null)} /></div>
            <div className="space-y-1.5"><Label>Sort order</Label><Input type="number" value={domainDraft?.sortOrder ?? ""} onChange={(e) => setDomainDraft(domainDraft ? { ...domainDraft, sortOrder: e.target.value } : null)} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDomainDraft(null)}>Cancel</Button>
            <Button disabled={!domainDraft?.name.trim() || busy === "domain-save"} onClick={async () => {
              if (!domainDraft) return;
              const ok = await act({ action: "creche-domain-save", id: domainDraft.id, name: domainDraft.name, sortOrder: Number(domainDraft.sortOrder) || 0, active: domainDraft.active }, "domain-save", domainDraft.id ? "Domain updated" : "Domain added");
              if (ok) setDomainDraft(null);
            }}>{busy === "domain-save" ? "Saving…" : domainDraft?.id ? "Save domain" : "Add domain"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ASSESSMENT & SBA CONFIG — the four SBA column maxes (sub-total
   warns when ≠ 60), class-score weight % and the portfolio
   auto-fill weight % (system_settings parity, SchoolSetting KV).  */
function SbaConfigTab() {
  const { currentSchoolId } = useStore();
  const [cfg, setCfg] = useState<Record<string, number> | null>(null);
  const [form, setForm] = useState({ classTestMax: "", groupWorkMax: "", test2Max: "", projectMax: "", classScoreWeightPct: "", portfolioAutoFillPct: "" });
  const [busy, setBusy] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);

  const load = () => {
    if (!currentSchoolId) return;
    apiGet<{ config: Record<string, number> }>(`/api/school/${currentSchoolId}/ops/academics?action=sba-config`)
      .then((d) => {
        const c = d.config;
        setCfg(c);
        setForm({
          classTestMax: String(c["sba.classTestMax"] ?? ""), groupWorkMax: String(c["sba.groupWorkMax"] ?? ""),
          test2Max: String(c["sba.test2Max"] ?? ""), projectMax: String(c["sba.projectMax"] ?? ""),
          classScoreWeightPct: String(c["sba.classScoreWeightPct"] ?? ""), portfolioAutoFillPct: String(c["sba.portfolioAutoFillPct"] ?? ""),
        });
      })
      .catch((e) => toast({ title: "Load failed", description: e.message, variant: "destructive" }));
  };
  useEffect(load, [currentSchoolId]);

  const subtotal = Number(form.classTestMax || 0) + Number(form.groupWorkMax || 0) + Number(form.test2Max || 0) + Number(form.projectMax || 0);
  const misaligned = subtotal !== 60;
  const warn = misaligned && !acknowledged;

  async function save() {
    if (!currentSchoolId) return;
    setBusy(true);
    try {
      const res = await apiPost<{ config: Record<string, number> }>(`/api/school/${currentSchoolId}/ops/academics`, {
        action: "sba-config",
        classTestMax: Number(form.classTestMax), groupWorkMax: Number(form.groupWorkMax),
        test2Max: Number(form.test2Max), projectMax: Number(form.projectMax),
        classScoreWeightPct: Number(form.classScoreWeightPct), portfolioAutoFillPct: Number(form.portfolioAutoFillPct),
      });
      setCfg(res.config);
      setAcknowledged(false);
      toast({ title: "SBA configuration saved", description: `Sub-total ${subtotal} · class score ${form.classScoreWeightPct}% · exam ${100 - Number(form.classScoreWeightPct || 0)}%.` });
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  if (!cfg) return <LoadingBlock label="Loading SBA configuration…" />;

  const maxFields: { key: keyof typeof form; label: string; hint: string }[] = [
    { key: "classTestMax", label: "Class Test", hint: "usually 20" },
    { key: "groupWorkMax", label: "Group Work", hint: "usually 10" },
    { key: "test2Max", label: "Test 2", hint: "usually 20" },
    { key: "projectMax", label: "Project", hint: "usually 10" },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><Sigma className="size-4" /> SBA column maxima</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            The four fixed School-Based Assessment columns on the SBA sheet (Gradebook → SBA sheet). GES convention sums to <b>60</b> — the class score carries the rest of the term weight.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {maxFields.map((f) => (
              <div key={f.key} className="space-y-1.5">
                <Label>{f.label} <span className="text-muted-foreground font-normal">(max)</span></Label>
                <Input type="number" min={0} max={100} value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} placeholder={f.hint} />
              </div>
            ))}
          </div>
          <div className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${misaligned ? "border-amber-400 bg-amber-50/60 dark:bg-amber-950/20" : "border-emerald-400/60 bg-emerald-50/50 dark:bg-emerald-950/20"}`}>
            <div className="text-sm">
              <span className="text-muted-foreground">SBA sub-total (out of):</span> <b className="tabular-nums text-base">{subtotal}</b>
              {!misaligned && <span className="text-emerald-700 dark:text-emerald-400 text-xs ml-2">✓ matches the GES 60-mark convention</span>}
            </div>
            {misaligned && (
              <label className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400">
                <Checkbox checked={acknowledged} onCheckedChange={(v) => setAcknowledged(v === true)} />
                Proceed with a non-standard sub-total
              </label>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Term weighting &amp; portfolio auto-fill</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Class score = SBA sub-total × weight ÷ actual max (capped at the weight). Exam score = raw exam × (100 − weight) ÷ 100.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Class score weight %</Label>
              <Input type="number" min={0} max={99} value={form.classScoreWeightPct} onChange={(e) => setForm({ ...form, classScoreWeightPct: e.target.value })} placeholder="50" />
              <p className="text-[11px] text-muted-foreground">GES legacy is 50 (class 50 / exam 50); enter 30 for the 30/70 convention.</p>
            </div>
            <div className="space-y-1.5">
              <Label>Portfolio auto-fill weight %</Label>
              <Input type="number" min={0} max={100} value={form.portfolioAutoFillPct} onChange={(e) => setForm({ ...form, portfolioAutoFillPct: e.target.value })} placeholder="30" />
              <p className="text-[11px] text-muted-foreground">Auto-filled class test = portfolio term average % × this weight ÷ 100, clamped to the Class Test max.</p>
            </div>
          </div>
          <div className="rounded-xl border bg-secondary/40 p-3 text-sm space-y-1.5">
            <div className="flex justify-between"><span className="text-muted-foreground">Effective split</span><b>Class {form.classScoreWeightPct || 0}% · Exam {100 - Number(form.classScoreWeightPct || 0)}%</b></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Auto-fill ceiling (Class Test)</span><b className="tabular-nums">min({form.classTestMax || 0}, avg% × {form.portfolioAutoFillPct || 0}%)</b></div>
          </div>
          <Button className="gap-1.5" onClick={save} disabled={busy || !!warn}><Save className="size-4" /> {busy ? "Saving…" : "Save configuration"}</Button>
          {warn && <p className="text-xs text-amber-700 dark:text-amber-400">Tick “Proceed with a non-standard sub-total” above to save a sub-total other than 60.</p>}
        </CardContent>
      </Card>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   Database backups (CI3 admin/backup parity) — create / download /
   restore / delete full Postgres dumps of the school-system DB.
   Gated on backup.manage (SUPER_ADMIN + GROUP_OWNER only).
   ═══════════════════════════════════════════════════════════════ */
type BackupRow = {
  id: string; filename: string; sizeBytes: number; note: string | null;
  kind: string; createdByName: string; createdAt: string; fileExists: boolean;
};
type BackupData = { backups: BackupRow[]; diskUsageBytes: number; dir: string; lastBackupAt: string | null };

function humanBytes(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let v = bytes, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

function BackupTab({ schoolId }: { schoolId: string }) {
  const [data, setData] = useState<BackupData | null>(null);
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [note, setNote] = useState("");
  const [restoreTarget, setRestoreTarget] = useState<BackupRow | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<BackupRow | null>(null);

  const load = () => {
    apiGet<BackupData>(`/api/school/${schoolId}/ops/backup`)
      .then(setData)
      .catch((e) => toast({ title: "Load failed", description: e.message, variant: "destructive" }));
  };
  useEffect(load, [schoolId]);

  async function createBackup() {
    setCreating(true);
    try {
      const d = await apiPost<{ backup: BackupRow; message: string }>(`/api/school/${schoolId}/ops/backup`, { action: "create", note: note.trim() || undefined });
      toast({ title: "Backup created", description: `${d.backup.filename} · ${humanBytes(d.backup.sizeBytes)} — download a copy and keep it somewhere safe.` });
      setNote("");
      load();
    } catch (e: any) { toast({ title: "Backup failed", description: e.message, variant: "destructive" }); }
    finally { setCreating(false); }
  }

  /* fetch → blob download (the API needs the auth header, so no plain link) */
  async function download(filename: string) {
    try {
      const res = await fetch(`/api/school/${schoolId}/ops/backup?file=${encodeURIComponent(filename)}`, { headers: getHeaders() });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `Download failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast({ title: "Download started", description: filename });
    } catch (e: any) { toast({ title: "Download failed", description: e.message, variant: "destructive" }); }
  }

  async function act(action: string, payload: Record<string, unknown>, okTitle: string, okDesc?: string) {
    setBusy(true);
    try {
      const d = await apiPost<{ message?: string }>(`/api/school/${schoolId}/ops/backup`, { action, ...payload });
      toast({ title: okTitle, description: okDesc ?? d.message });
      load();
      return true;
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
      return false;
    } finally { setBusy(false); }
  }

  async function doRestore() {
    if (!restoreTarget) return;
    const ok = await act("restore", { filename: restoreTarget.filename, confirm: "RESTORE" }, "Database restored",
      `${restoreTarget.filename} replayed — refresh the app to load the restored data.`);
    setRestoreTarget(null);
    setConfirmText("");
    if (ok) load();
  }

  if (!data) return <LoadingBlock label="Loading backups…" />;
  const totalSize = data.backups.reduce((a, b) => a + b.sizeBytes, 0);

  return (
    <div className="space-y-4">
      {/* CI3 info-alert parity: what these backups are + the restore warning */}
      <div className="rounded-lg border-l-4 border-amber-400 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-muted-foreground">
        <b className="text-amber-800 dark:text-amber-300">Important:</b> each backup is a full <b>PostgreSQL dump</b> of the school-system database — learners, fees, marks, staff, everything — saved to <code>db/backups/</code> on the server. Download copies regularly and keep them somewhere safe.
        <br /><b className="text-amber-800 dark:text-amber-300">Warning:</b> restoring a backup <b>replaces all current data</b> with the snapshot!
      </div>

      {/* create + stats */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><DatabaseBackup className="size-4" /> Create a backup</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">Runs a full <code>pg_dump</code> (with DROP statements, so restores fully replace the live tables) and logs it below with its size and author. Large databases can take a minute.</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Optional note — e.g. “before end-of-term promotion”" aria-label="Backup note" />
              <Button className="gap-1.5 shrink-0" onClick={createBackup} disabled={creating}>
                {creating ? <span className="size-4 rounded-full border-2 border-current border-t-transparent animate-spin" /> : <Plus className="size-4" />}
                {creating ? "Dumping database…" : "Create backup"}
              </Button>
            </div>
          </CardContent>
        </Card>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-1 lg:content-start">
          <StatCard icon={<DatabaseBackup className="size-4" />} label="Backups" value={data.backups.length} sub={`logged in ${data.dir}`} />
          <StatCard icon={<HardDriveDownload className="size-4" />} label="On disk" value={humanBytes(data.diskUsageBytes)} sub={`${humanBytes(totalSize)} logged`} />
          <StatCard label="Last backup" value={data.lastBackupAt ? fmtDateTime(data.lastBackupAt) : "—"} sub={data.lastBackupAt ? "newest first below" : "none yet"} />
        </div>
      </div>

      {/* list */}
      <Card>
        <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Available backups ({data.backups.length})</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">Download · restore (destructive) · delete. Keep 3–5 recent snapshots and clear the rest.</p>
          </div>
          {data.backups.length > 0 && (
            <Button variant="outline" size="sm" className="gap-1.5 text-destructive hover:text-destructive" disabled={busy} onClick={() => act("cleanup", {}, "All backups cleared")}>
              <Trash2 className="size-4" /> Clear all
            </Button>
          )}
        </CardHeader>
        <CardContent className="p-0">
          {data.backups.length === 0 ? (
            <EmptyState icon={<DatabaseBackup className="size-6" />} title="No backups yet" hint="Create your first backup to get started." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-secondary/70">
                  <tr className="text-left border-b">
                    <th className="px-4 py-2.5 font-medium">Filename</th>
                    <th className="px-4 py-2.5 font-medium w-24">Size</th>
                    <th className="px-4 py-2.5 font-medium">Created by</th>
                    <th className="px-4 py-2.5 font-medium w-40">Date</th>
                    <th className="px-4 py-2.5 font-medium text-right w-44">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.backups.map((b) => (
                    <tr key={b.id} className="border-b last:border-0 hover:bg-secondary/30">
                      <td className="px-4 py-2.5">
                        <div className="font-medium font-mono text-xs break-all">{b.filename}</div>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <Badge variant="outline" className="text-[10px]">{b.kind === "AUTO" ? "Automatic" : "Manual"}</Badge>
                          {b.note && <span className="text-xs text-muted-foreground truncate max-w-56" title={b.note}>{b.note}</span>}
                          {!b.fileExists && <Badge variant="destructive" className="text-[10px]">file missing</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-muted-foreground">{humanBytes(b.sizeBytes)}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{b.createdByName}</td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">{fmtDateTime(b.createdAt)}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="outline" size="sm" className="size-8 p-0" aria-label={`Download ${b.filename}`} disabled={!b.fileExists} onClick={() => download(b.filename)}>
                            <Download className="size-4" />
                          </Button>
                          <Button variant="outline" size="sm" className="size-8 p-0 text-amber-700 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-400" aria-label={`Restore ${b.filename}`} disabled={!b.fileExists || busy} onClick={() => { setRestoreTarget(b); setConfirmText(""); }}>
                            <ArchiveRestore className="size-4" />
                          </Button>
                          <Button variant="outline" size="sm" className="size-8 p-0 text-destructive hover:text-destructive" aria-label={`Delete ${b.filename}`} disabled={busy} onClick={() => setDeleteTarget(b)}>
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* restore confirm — destructive, type RESTORE (CI3's js confirm, hardened) */}
      <Dialog open={!!restoreTarget} onOpenChange={(o) => { if (!o) { setRestoreTarget(null); setConfirmText(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><ArchiveRestore className="size-4 text-amber-600" /> Restore database backup</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-lg border-l-4 border-destructive bg-destructive/10 p-3 text-xs">
              <b className="text-destructive">This replaces ALL current data</b> — learners, fees, marks, staff and every other school in the system — with the snapshot in <span className="font-mono">{restoreTarget?.filename}</span> ({restoreTarget ? humanBytes(restoreTarget.sizeBytes) : ""}, {restoreTarget ? fmtDateTime(restoreTarget.createdAt) : ""}). Create a fresh backup first if the current data matters.
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="restore-confirm">Type <b>RESTORE</b> to confirm</Label>
              <Input id="restore-confirm" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="RESTORE" autoComplete="off" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRestoreTarget(null); setConfirmText(""); }} disabled={busy}>Cancel</Button>
            <Button variant="destructive" className="gap-1.5" disabled={confirmText !== "RESTORE" || busy} onClick={doRestore}>
              {busy ? <span className="size-4 rounded-full border-2 border-current border-t-transparent animate-spin" /> : <ArchiveRestore className="size-4" />}
              {busy ? "Restoring…" : "Restore database"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* delete confirm */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this backup?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-mono text-xs">{deleteTarget?.filename}</span> ({deleteTarget ? humanBytes(deleteTarget.sizeBytes) : ""}) will be permanently removed from the server. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={busy}
              onClick={() => { if (deleteTarget) act("delete", { filename: deleteTarget.filename }, "Backup deleted"); setDeleteTarget(null); }}>
              Delete backup
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/* ═════════════════════════════════════════════════════════════
   Wave 24 — Session Setup (Settings → Calendar).
   Years & terms are the rails every module rides on: registers,
   invoices, marks and report cards all resolve "the live term"
   through the isCurrent flags. This tab makes the calendar
   writable — create years (three terms laid out automatically),
   add/edit/remove terms, and flip the school's live session with
   one safe transaction. Terms holding real school data are
   delete-guarded with a plain-language reason.
   ═════════════════════════════════════════════════════════════ */

type SessionUsage = {
  results: number; cards: number; invoices: number; assessments: number;
  attendanceSessions: number; feeStructures: number; lessonNotes: number;
  syllabusTopics: number; resultApprovals: number;
};
type SessionTerm = { id: string; name: string; sequence: number; startsAt: string; endsAt: string; isCurrent: boolean; usage: SessionUsage };
type SessionYear = { id: string; name: string; isCurrent: boolean; startsAt: string; endsAt: string; terms: SessionTerm[] };
type SessionsPayload = { years: SessionYear[]; daysOpened: Record<string, number>; current: { yearId: string | null; termId: string | null } };

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const toInput = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const usageTotal = (u: SessionUsage) => Object.values(u).reduce((s, n) => s + n, 0);
function usageChips(u: SessionUsage): { label: string; n: number }[] {
  return [
    { label: "results", n: u.results }, { label: "report cards", n: u.cards },
    { label: "invoices", n: u.invoices }, { label: "assessments", n: u.assessments },
    { label: "registers", n: u.attendanceSessions }, { label: "fee structures", n: u.feeStructures },
    { label: "lesson notes", n: u.lessonNotes }, { label: "topics", n: u.syllabusTopics },
    { label: "approvals", n: u.resultApprovals },
  ].filter((c) => c.n > 0);
}

/* ═══════════════════════════════════════════════════════════
   Wave 76 — Term Closing & Rollover.
   The end-of-term walk: results approved & locked per class,
   the term billed, the library's books back, the next term on
   the calendar — one readiness board with close / reopen /
   roll-over as audited one-tap actions. Rollover flips the
   same isCurrent invariant the switcher above owns, so the
   whole school wakes up inside the new term.
   ═══════════════════════════════════════════════════════════ */
type TermCloseClass = { classroomId: string; name: string; enrolled: number; status: "DRAFT" | "SUBMITTED" | "APPROVED" | "LOCKED" };
type TermClosePayload = {
  term: { id: string; name: string; yearName: string; startsAt: string; endsAt: string; closedAt: string | null; isCurrent: boolean };
  results: { classes: TermCloseClass[]; total: number; approved: number; locked: number; allLocked: boolean };
  billing: { invoices: number; billedTotal: number; enrolled: number; billed: number; unbilled: number; coverage: number };
  library: { loansOut: number; loansOverdue: number };
  attendance: { sessions: number };
  calendar: { id: string; name: string; yearName: string | null; startsAt: string } | null;
};

function TermClosingPanel() {
  const { currentSchoolId } = useStore();
  const [data, setData] = useState<TermClosePayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<null | { kind: "close" | "rollover"; force: boolean }>(null);

  const load = () => {
    if (!currentSchoolId) return;
    apiGet<TermClosePayload>(`/api/school/${currentSchoolId}/ops/term-close`).then(setData).catch(() => setData(null));
  };
  useEffect(load, [currentSchoolId]);

  if (!data) return null; // hidden when unreadable (perm or data) — never blocks the sessions tab

  const t = data.term;
  const closed = !!t.closedAt;
  const cedis = (c: number) => `₵${(c / 100).toFixed(2)}`;
  const notLocked = data.results.classes.filter((c) => c.status !== "LOCKED");

  async function act(action: "close" | "reopen" | "rollover", force: boolean, title: string) {
    setBusy(true);
    try {
      const d = await apiPost<{ message?: string }>(`/api/school/${currentSchoolId}/ops/term-close`, { action, force });
      toast({ title, description: d.message });
      setConfirm(null);
      load();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
      setConfirm(null);
    } finally { setBusy(false); }
  }

  return (
    <Card className="border-primary/40">
      <CardHeader className="pb-3 flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <div>
          <CardTitle className="text-base flex flex-wrap items-center gap-2">
            <CalendarCheck className="size-4" /> Term closing — {t.name} · {t.yearName}
            {closed ? <Badge variant="secondary" className="gap-1"><Lock className="size-3" /> closed</Badge> : <Badge variant="outline" className="gap-1"><LockOpen className="size-3" /> open</Badge>}
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">{fmtDay(t.startsAt)} → {fmtDay(t.endsAt)}{closed ? ` · closed ${fmtDay(t.closedAt!)}` : ""}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {!closed && (
            <Button size="sm" variant="outline" className="gap-1" disabled={busy} onClick={() => setConfirm({ kind: "close", force: !data.results.allLocked })}>
              <Lock className="size-3.5" /> Close the term
            </Button>
          )}
          {closed && (
            <Button size="sm" variant="outline" className="gap-1" disabled={busy} onClick={() => act("reopen", false, "Term reopened")}>
              <LockOpen className="size-3.5" /> Reopen
            </Button>
          )}
          {data.calendar && (
            <Button size="sm" className="gap-1" disabled={busy || t.isCurrent === false} onClick={() => setConfirm({ kind: "rollover", force: !closed })}>
              <Rocket className="size-3.5" /> Roll over to {data.calendar.name}{data.calendar.yearName ? ` · ${data.calendar.yearName}` : ""}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <div className={cn("rounded-lg border p-2.5", data.results.allLocked ? "border-emerald-600/40 bg-emerald-500/5" : "border-amber-600/40 bg-amber-500/5")}>
            <div className="text-xs font-medium flex items-center gap-1.5"><GraduationCap className="size-3.5" /> Results</div>
            <div className="text-sm mt-0.5">{data.results.locked}/{data.results.total} classes locked</div>
            <div className="text-[11px] text-muted-foreground">{data.results.allLocked ? "every class approved & locked" : `${notLocked.length} still ${notLocked[0]?.status === "APPROVED" ? "awaiting lock" : "in draft"}`}</div>
          </div>
          <div className={cn("rounded-lg border p-2.5", data.billing.unbilled === 0 ? "border-emerald-600/40 bg-emerald-500/5" : "border-muted")}>
            <div className="text-xs font-medium flex items-center gap-1.5"><ReceiptText className="size-3.5" /> Billing</div>
            <div className="text-sm mt-0.5">{data.billing.coverage}% billed</div>
            <div className="text-[11px] text-muted-foreground">{data.billing.invoices} invoice{data.billing.invoices === 1 ? "" : "s"} · {cedis(data.billing.billedTotal)}{data.billing.unbilled > 0 ? ` · ${data.billing.unbilled} learner${data.billing.unbilled === 1 ? "" : "s"} unbilled` : ""}</div>
          </div>
          <div className={cn("rounded-lg border p-2.5", data.library.loansOut === 0 ? "border-emerald-600/40 bg-emerald-500/5" : "border-amber-600/40 bg-amber-500/5")}>
            <div className="text-xs font-medium flex items-center gap-1.5"><BookOpen className="size-3.5" /> Library</div>
            <div className="text-sm mt-0.5">{data.library.loansOut === 0 ? "All books back" : `${data.library.loansOut} out`}</div>
            <div className="text-[11px] text-muted-foreground">{data.library.loansOverdue > 0 ? `${data.library.loansOverdue} overdue — chase before closing` : "nothing overdue"}</div>
          </div>
          <div className="rounded-lg border p-2.5">
            <div className="text-xs font-medium flex items-center gap-1.5"><Users className="size-3.5" /> Registers</div>
            <div className="text-sm mt-0.5">{data.attendance.sessions} session{data.attendance.sessions === 1 ? "" : "s"}</div>
            <div className="text-[11px] text-muted-foreground">attendance taken this term</div>
          </div>
          <div className={cn("rounded-lg border p-2.5", data.calendar ? "border-emerald-600/40 bg-emerald-500/5" : "border-amber-600/40 bg-amber-500/5")}>
            <div className="text-xs font-medium flex items-center gap-1.5"><CalendarPlus className="size-3.5" /> Next term</div>
            <div className="text-sm mt-0.5">{data.calendar ? data.calendar.name : "Not created"}</div>
            <div className="text-[11px] text-muted-foreground">{data.calendar ? `${data.calendar.yearName ?? ""} · from ${fmtDay(data.calendar.startsAt)}` : "add a year in Academic sessions"}</div>
          </div>
        </div>
        {closed && !data.calendar && (
          <p className="text-xs text-muted-foreground mt-3">The term is closed and there is no next term on the calendar — create the next academic year above, then roll over.</p>
        )}
      </CardContent>

      {/* ── confirm close / rollover ── */}
      <AlertDialog open={!!confirm} onOpenChange={(o) => { if (!o) setConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm?.kind === "close" ? `Close ${t.name} · ${t.yearName}?` : `Roll over to ${data.calendar?.name ?? "the next term"}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "close" ? (
                data.results.allLocked
                  ? "Every class's terminal results are approved & locked. Closing stamps the term closed — report cards and marks stay readable, nothing new lands in the term."
                  : ` ${notLocked.length} of ${data.results.total} classes are not locked yet (${notLocked.slice(0, 3).map((c) => c.name).join(", ")}${notLocked.length > 3 ? "…" : ""}). You can force the close — their results stay unlocked and can still be locked later.`
              ) : (
                `The live session moves to ${data.calendar?.name}${data.calendar?.yearName ? ` · ${data.calendar.yearName}` : ""} — every dashboard, register and fee rail wakes up inside the new term. The old term${closed ? " is" : " is NOT"} closed${closed ? "" : " — close it first so its record freezes"}. Bill items carry over automatically; run Create invoices for the new term when you're ready to bill.`
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {confirm?.kind === "close" && !data.results.allLocked && (
            <label className="flex items-start gap-2 rounded-lg border border-amber-600/40 bg-amber-500/5 p-3 text-sm cursor-pointer">
              <Checkbox checked={confirm.force} onCheckedChange={(c) => setConfirm({ kind: "close", force: c === true })} className="mt-0.5" />
              <span className="font-medium">Close anyway (force) — leave the unlocked classes unlocked</span>
            </label>
          )}
          {confirm?.kind === "rollover" && !closed && (
            <label className="flex items-start gap-2 rounded-lg border border-amber-600/40 bg-amber-500/5 p-3 text-sm cursor-pointer">
              <Checkbox checked={confirm.force} onCheckedChange={(c) => setConfirm({ kind: "rollover", force: c === true })} className="mt-0.5" />
              <span className="font-medium">Roll over while the term is still open</span>
            </label>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className={cn(confirm?.kind === "close" && !data.results.allLocked && !confirm.force && "pointer-events-none opacity-50")}
              disabled={busy || (confirm?.kind === "close" && !data.results.allLocked && !confirm.force) || (confirm?.kind === "rollover" && !closed && !confirm.force)}
              onClick={() => confirm && act(confirm.kind, confirm.force, confirm.kind === "close" ? "Term closed" : "Term rolled over")}
            >
              {confirm?.kind === "close" ? "Close the term" : "Roll over"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function SessionCalendar() {
  const { currentSchoolId } = useStore();
  const [data, setData] = useState<SessionsPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [daysEdits, setDaysEdits] = useState<Record<string, string>>({});
  const [yearDlg, setYearDlg] = useState<null | { mode: "new" } | { mode: "edit"; year: SessionYear }>(null);
  const [termDlg, setTermDlg] = useState<null | { mode: "new"; year: SessionYear } | { mode: "edit"; year: SessionYear; term: SessionTerm }>(null);
  const [del, setDel] = useState<null | { kind: "year" | "term"; id: string; name: string }>(null);
  const [yearForm, setYearForm] = useState({ name: "", startsAt: "", endsAt: "", autoTerms: true });
  const [termForm, setTermForm] = useState({ name: "", sequence: "1", startsAt: "", endsAt: "" });

  const load = () => {
    if (!currentSchoolId) return;
    apiGet<SessionsPayload>(`/api/school/${currentSchoolId}/ops/sessions`).then(setData)
      .catch((e) => toast({ title: "Load failed", description: e.message, variant: "destructive" }));
  };
  useEffect(load, [currentSchoolId]);

  /* dialog forms reset whenever they open */
  useEffect(() => {
    if (!yearDlg) return;
    if (yearDlg.mode === "edit") setYearForm({ name: yearDlg.year.name, startsAt: toInput(yearDlg.year.startsAt), endsAt: toInput(yearDlg.year.endsAt), autoTerms: false });
    else setYearForm({ name: "", startsAt: "", endsAt: "", autoTerms: true });
  }, [yearDlg]);
  useEffect(() => {
    if (!termDlg) return;
    if (termDlg.mode === "edit") setTermForm({ name: termDlg.term.name, sequence: String(termDlg.term.sequence), startsAt: toInput(termDlg.term.startsAt), endsAt: toInput(termDlg.term.endsAt) });
    else {
      const next = Math.max(0, ...termDlg.year.terms.map((t) => t.sequence)) + 1;
      setTermForm({ name: "", sequence: String(Math.min(next, 12)), startsAt: toInput(termDlg.year.startsAt), endsAt: toInput(termDlg.year.endsAt) });
    }
  }, [termDlg]);

  if (!data) return <LoadingBlock label="Loading academic sessions…" />;
  const snap = data; // narrowed snapshot for closures

  async function act(payload: Record<string, unknown>, fallback: string) {
    setBusy(true);
    try {
      const d = await apiPost<{ message?: string }>(`/api/school/${currentSchoolId}/ops/sessions`, payload);
      toast({ title: d.message ?? fallback });
      setDel(null);
      load();
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  async function submitYear() {
    if (!yearDlg) return;
    setBusy(true);
    try {
      const base = { name: yearForm.name.trim(), startsAt: yearForm.startsAt || null, endsAt: yearForm.endsAt || null };
      const d = yearDlg.mode === "new"
        ? await apiPost<{ message?: string }>(`/api/school/${currentSchoolId}/ops/sessions`, { action: "create-year", ...base, autoTerms: yearForm.autoTerms })
        : await apiPost<{ message?: string }>(`/api/school/${currentSchoolId}/ops/sessions`, { action: "update-year", yearId: yearDlg.year.id, ...base });
      toast({ title: d.message ?? "Saved" });
      setYearDlg(null);
      load();
    } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
    finally { setBusy(false); }
  }

  async function submitTerm() {
    if (!termDlg) return;
    const seq = Number(termForm.sequence);
    if (!Number.isInteger(seq) || seq < 1 || seq > 12) {
      toast({ title: "Failed", description: "Sequence must be a whole number between 1 and 12", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const base = { name: termForm.name.trim() || `Term ${seq}`, sequence: seq, startsAt: termForm.startsAt || null, endsAt: termForm.endsAt || null };
      const d = termDlg.mode === "edit"
        ? await apiPost<{ message?: string }>(`/api/school/${currentSchoolId}/ops/sessions`, { action: "update-term", termId: termDlg.term.id, ...base })
        : await apiPost<{ message?: string }>(`/api/school/${currentSchoolId}/ops/sessions`, { action: "create-term", yearId: termDlg.year.id, ...base });
      toast({ title: d.message ?? "Saved" });
      setTermDlg(null);
      load();
    } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
    finally { setBusy(false); }
  }

  async function saveDays() {
    const changed: Record<string, number> = {};
    for (const [termId, v] of Object.entries(daysEdits)) {
      const n = Number(v);
      if (v !== "" && Number.isFinite(n) && n !== (snap.daysOpened?.[termId] ?? null)) changed[termId] = Math.round(n);
    }
    if (!Object.keys(changed).length) return;
    setBusy(true);
    try {
      await apiPost(`/api/school/${currentSchoolId}/settings`, { action: "update-preferences", daysOpened: changed });
      toast({ title: "Days opened saved", description: "Attendance-rate maths and lesson-note compliance now use the new term runtime." });
      setDaysEdits({});
      load();
    } catch (e: any) { toast({ title: "Failed", description: e.message, variant: "destructive" }); }
    finally { setBusy(false); }
  }

  const curYear = data.years.find((y) => y.isCurrent) ?? null;
  const curTerm = curYear?.terms.find((t) => t.isCurrent) ?? null;
  const termCount = data.years.reduce((s, y) => s + y.terms.length, 0);
  const termsInUse = data.years.reduce((s, y) => s + y.terms.filter((t) => usageTotal(t.usage) > 0).length, 0);

  const daysChanged: Record<string, number> = {};
  for (const [termId, v] of Object.entries(daysEdits)) {
    const n = Number(v);
    if (v !== "" && Number.isFinite(n) && n !== (data.daysOpened?.[termId] ?? null)) daysChanged[termId] = Math.round(n);
  }
  const daysDirty = Object.keys(daysChanged).length > 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={<CalendarRange className="size-4" />} label="Academic years" value={data.years.length} sub="sessions on record" />
        <StatCard label="Terms" value={termCount} sub={`${termsInUse} hold school data`} />
        <StatCard icon={<CheckCircle2 className="size-4" />} label="Current year" value={curYear?.name ?? "None"} tone="primary" sub={curTerm ? `${curTerm.name} is live` : "no live term"} />
        <StatCard label="Days opened set" value={Object.keys(data.daysOpened).length} sub="terms with runtime configured" tone="gold" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Academic sessions</h3>
          <p className="text-xs text-muted-foreground">Registers, invoices, marks and report cards all live inside a term — the flagged current year &amp; term is what the whole school works in.</p>
        </div>
        <Button size="sm" className="gap-1.5" onClick={() => setYearDlg({ mode: "new" })}><CalendarPlus className="size-4" /> New academic year</Button>
      </div>

      <TermClosingPanel />

      {data.years.length === 0 ? (
        <EmptyState icon={<CalendarRange className="size-5" />} title="No academic years yet" hint="Create the first year — First, Second and Third Term are laid out across its dates automatically." />
      ) : (
        <div className="space-y-4">
          {data.years.map((y) => (
            <Card key={y.id}>
              <CardHeader className="pb-3 flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                <div>
                  <CardTitle className="text-base flex flex-wrap items-center gap-2">
                    <CalendarRange className="size-4" /> {y.name}
                    {y.isCurrent && <Badge>Current year</Badge>}
                  </CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">{fmtDay(y.startsAt)} → {fmtDay(y.endsAt)} · {y.terms.length} term{y.terms.length === 1 ? "" : "s"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {!y.isCurrent && (
                    <Button size="sm" variant="outline" className="gap-1" disabled={busy} onClick={() => act({ action: "set-current-year", yearId: y.id }, "Current year switched")}>
                      <CheckCircle2 className="size-3.5" /> Set current
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="gap-1" onClick={() => setTermDlg({ mode: "new", year: y })}><Plus className="size-3.5" /> Add term</Button>
                  <Button size="sm" variant="ghost" className="size-8 p-0" aria-label={`Edit ${y.name}`} onClick={() => setYearDlg({ mode: "edit", year: y })}><Pencil className="size-3.5" /></Button>
                  <Button
                    size="sm" variant="ghost" className="size-8 p-0 text-destructive"
                    aria-label={`Delete ${y.name}`}
                    disabled={busy || y.isCurrent || y.terms.some((t) => usageTotal(t.usage) > 0)}
                    title={y.isCurrent ? "Current year — switch first" : y.terms.some((t) => usageTotal(t.usage) > 0) ? "In use — clear the term data first" : undefined}
                    onClick={() => setDel({ kind: "year", id: y.id, name: y.name })}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {y.terms.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No terms yet — add one so this year can hold registers, fees and results.</p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {y.terms.map((t) => {
                      const chips = usageChips(t.usage);
                      const locked = t.isCurrent || chips.length > 0;
                      return (
                        <div key={t.id} className={cn("rounded-lg border p-3", t.isCurrent && "border-primary bg-primary/5")}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-medium text-sm flex flex-wrap items-center gap-1.5">
                                <span className="truncate">{t.name}</span>
                                <Badge variant="outline" className="text-[10px] shrink-0">T{t.sequence}</Badge>
                                {t.isCurrent && <Badge variant="secondary" className="text-[10px] shrink-0">live</Badge>}
                              </div>
                              <div className="text-xs text-muted-foreground mt-0.5">{fmtDay(t.startsAt)} → {fmtDay(t.endsAt)}</div>
                            </div>
                            <div className="flex shrink-0 gap-0.5">
                              {!t.isCurrent && (
                                <Button size="sm" variant="ghost" className="h-7 size-7 p-0" aria-label={`Make ${t.name} the live term`} disabled={busy}
                                  onClick={() => act({ action: "set-current-term", termId: t.id }, "Live term switched")}>
                                  <CheckCircle2 className="size-3.5" />
                                </Button>
                              )}
                              <Button size="sm" variant="ghost" className="h-7 size-7 p-0" aria-label={`Edit ${t.name}`} onClick={() => setTermDlg({ mode: "edit", year: y, term: t })}>
                                <Pencil className="size-3" />
                              </Button>
                              <Button size="sm" variant="ghost" className="h-7 size-7 p-0 text-destructive" aria-label={`Delete ${t.name}`}
                                disabled={busy || locked}
                                title={t.isCurrent ? "Live term — switch first" : chips.length ? "In use" : undefined}
                                onClick={() => setDel({ kind: "term", id: t.id, name: t.name })}>
                                <Trash2 className="size-3" />
                              </Button>
                            </div>
                          </div>
                          {chips.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {chips.map((c) => (
                                <Badge key={c.label} variant="outline" className="text-[10px] font-normal">{c.n} {c.label}</Badge>
                              ))}
                            </div>
                          )}
                          <div className="mt-2">
                            <Label className="text-[11px] text-muted-foreground">Days opened (term runtime)</Label>
                            <Input
                              type="number" min="0" max="400" className="h-8 mt-1" placeholder="e.g. 60"
                              value={daysEdits[t.id] ?? (data.daysOpened?.[t.id] != null ? String(data.daysOpened[t.id]) : "")}
                              onChange={(e) => setDaysEdits({ ...daysEdits, [t.id]: e.target.value })}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Button size="sm" variant="outline" className="gap-1.5" disabled={!daysDirty || busy} onClick={saveDays}>
          <Save className="size-3.5" /> Save days opened{daysDirty ? ` (${Object.keys(daysChanged).length})` : ""}
        </Button>
        <p className="text-[11px] text-muted-foreground">Term runtime used for attendance-rate maths and lesson-note compliance (weeks elapsed ÷ days opened).</p>
      </div>

      {/* ── year dialog (new / edit) ── */}
      <Dialog open={!!yearDlg} onOpenChange={(o) => { if (!o) setYearDlg(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><CalendarPlus className="size-4" /> {yearDlg?.mode === "edit" ? `Edit ${yearDlg.year.name}` : "New academic year"}</DialogTitle>
            <DialogDescription>
              {yearDlg?.mode === "edit"
                ? "Rename the session or move its boundaries — terms keep their own dates."
                : "Name it like 2027/2028. Three terms are laid out across the dates automatically; you can fine-tune each one afterwards."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="year-name">Year name</Label>
              <Input id="year-name" value={yearForm.name} onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })} placeholder="2027/2028" maxLength={60} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Starts</Label><DateField value={yearForm.startsAt} onChange={(v) => setYearForm({ ...yearForm, startsAt: v ?? "" })} aria-label="Year start date" /></div>
              <div className="space-y-1.5"><Label>Ends</Label><DateField value={yearForm.endsAt} onChange={(v) => setYearForm({ ...yearForm, endsAt: v ?? "" })} aria-label="Year end date" /></div>
            </div>
            {yearDlg?.mode === "new" && (
              <label className="flex items-start gap-2 rounded-lg border p-3 text-sm cursor-pointer hover:bg-secondary/40">
                <Checkbox checked={yearForm.autoTerms} onCheckedChange={(c) => setYearForm({ ...yearForm, autoTerms: c === true })} className="mt-0.5" />
                <span>
                  <span className="font-medium">Create three terms</span>
                  <span className="block text-xs text-muted-foreground">First, Second and Third Term spread evenly across the year.</span>
                </span>
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setYearDlg(null)} disabled={busy}>Cancel</Button>
            <Button className="gap-1.5" disabled={busy || !yearForm.name.trim() || !yearForm.startsAt || !yearForm.endsAt} onClick={submitYear}>
              {busy ? <span className="size-4 rounded-full border-2 border-current border-t-transparent animate-spin" /> : <CalendarPlus className="size-4" />}
              {yearDlg?.mode === "edit" ? "Save changes" : "Create year"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── term dialog (new / edit) ── */}
      <Dialog open={!!termDlg} onOpenChange={(o) => { if (!o) setTermDlg(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Plus className="size-4" /> {termDlg?.mode === "edit" ? `Edit ${termDlg.term.name}` : `Add term to ${termDlg?.year.name}`}</DialogTitle>
            <DialogDescription>
              {termDlg?.mode === "edit"
                ? "Rename the term, renumber it or move its dates — existing data stays attached."
                : "Dates default to the year's boundaries; leave the name blank for First/Second/Third Term naming."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-[1fr_5rem] gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="term-name">Term name</Label>
                <Input id="term-name" value={termForm.name} onChange={(e) => setTermForm({ ...termForm, name: e.target.value })} placeholder="First Term" maxLength={80} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="term-seq">Order</Label>
                <Input id="term-seq" type="number" min="1" max="12" value={termForm.sequence} onChange={(e) => setTermForm({ ...termForm, sequence: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Starts</Label><DateField value={termForm.startsAt} onChange={(v) => setTermForm({ ...termForm, startsAt: v ?? "" })} aria-label="Term start date" /></div>
              <div className="space-y-1.5"><Label>Ends</Label><DateField value={termForm.endsAt} onChange={(v) => setTermForm({ ...termForm, endsAt: v ?? "" })} aria-label="Term end date" /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTermDlg(null)} disabled={busy}>Cancel</Button>
            <Button className="gap-1.5" disabled={busy || !Number.isInteger(Number(termForm.sequence)) || Number(termForm.sequence) < 1 || Number(termForm.sequence) > 12} onClick={submitTerm}>
              {busy ? <span className="size-4 rounded-full border-2 border-current border-t-transparent animate-spin" /> : <CheckCircle2 className="size-4" />}
              {termDlg?.mode === "edit" ? "Save changes" : "Add term"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── delete confirm ── */}
      <AlertDialog open={!!del} onOpenChange={(o) => { if (!o) setDel(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {del?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {del?.kind === "year"
                ? "The year and its empty terms will be removed. Years that hold results, invoices or attendance registers cannot be deleted."
                : "The term will be removed. Terms that hold results, invoices or attendance registers cannot be deleted."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                if (!del) return;
                act(del.kind === "year" ? { action: "delete-year", yearId: del.id } : { action: "delete-term", termId: del.id }, "Deleted");
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
