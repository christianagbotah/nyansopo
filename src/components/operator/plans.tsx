"use client";
/* ── Wave 146 · Packages — the catalogue, now editable ────────────────────
 * Was read-only ("plan edits stay in the control plane"). The operator
 * now owns the catalogue end-to-end: rename a package, change the price,
 * move the trial window, raise the student cap, rewrite the feature
 * bullets — and, the heart of it, COMPOSE the module allowlist (what each
 * package's schools can actually open). The allowlist is the gating
 * contract: the school shell filters every module through it and the ops
 * API gate enforces it server-side, so an edit reaches staff at their
 * next sign-in.
 *
 *   · cards     — live stats per package (schools / active / trialing)
 *   · editor    — a dialog: pricing, caps, bullets + a grouped module
 *                 picker with per-tier presets and select-all toggles
 *   · create    — a brand-new package (code is immutable once created)
 *   · delete    — refused while any tenant still sits on the package
 *
 * Edits re-mirror into every tenant database on the plan (server-side),
 * keeping each school's billing display truthful.
 * ──────────────────────────────────────────────────────────────────────── */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { apiGet, apiPost } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  AlertTriangle, CheckCircle2, Package, PackagePlus, Pencil, Power, Loader2, Trash2, Users,
} from "lucide-react";
import { ConsoleError, ConsoleLoading, cedi, type OperatorData, type PlanRow } from "./data";
import { PLAN_MODULE_GROUPS, PLAN_MODULE_LABELS, PLAN_PRESETS } from "@/lib/plan-modules";

type EditorState =
  | { mode: "closed" }
  | { mode: "create" }
  | { mode: "edit"; plan: PlanRow };

export function Packages({
  data, error, onProvision, refresh,
}: {
  data: OperatorData | null; error: string | null; onProvision: () => void; refresh: () => void;
}) {
  const [plans, setPlans] = useState<PlanRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorState>({ mode: "closed" });

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const r = await apiGet<{ plans: PlanRow[] }>("/api/platform/plans");
      setPlans(r.plans);
    } catch (e: any) {
      setLoadError(e.message ?? "Could not load packages");
    }
  }, []);

  // initial catalogue load (project convention: data-loading effects carry the
  // rule disable — the fetch is async, setState happens after the await)
  useEffect(() => { load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect

  if (error) return <ConsoleError message={error} />;
  if (!data) return <ConsoleLoading label="Loading packages…" />;
  if (loadError) return <ConsoleError message={loadError} />;
  if (!plans) return <ConsoleLoading label="Loading the catalogue…" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-muted-foreground flex-1 min-w-64">
          The catalogue schools choose from — every card is editable: price, caps, feature bullets and the
          module allowlist that gates what each school&apos;s staff can open.
        </p>
        <Button onClick={() => setEditor({ mode: "create" })} className="gap-1.5">
          <PackagePlus className="size-4" /> New package
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 items-stretch">
        {plans.map((p) => <PlanCard key={p.id} plan={p} onEdit={() => setEditor({ mode: "edit", plan: p })} onProvision={onProvision} />)}
      </div>
      {plans.length === 0 && (
        <p className="text-sm text-muted-foreground py-8 text-center">No packages yet — create the first one.</p>
      )}

      {editor.mode !== "closed" && (
        <PackageEditor
          state={editor}
          catalogue={plans}
          onClose={() => setEditor({ mode: "closed" })}
          onSaved={() => { load(); refresh(); }}
        />
      )}
    </div>
  );
}

/* ── one catalogue card ── */
function PlanCard({ plan, onEdit, onProvision }: { plan: PlanRow; onEdit: () => void; onProvision: () => void }) {
  const schools = plan.schoolCount;
  return (
    <Card className={cn("flex flex-col", !plan.active && "opacity-70")}>
      <CardContent className="p-5 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-bold text-lg truncate">{plan.name}</div>
            <div className="text-[11px] text-muted-foreground font-mono truncate">{plan.code}</div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!plan.active && <Badge variant="secondary" className="gap-1"><Power className="size-3" /> retired</Badge>}
            <Badge variant="outline" className="gap-1"><Package className="size-3" /> {plan.moduleCodes.length} modules</Badge>
          </div>
        </div>

        <div className="mt-3">
          <span className="text-3xl font-bold">{cedi(plan.pricePerStudentPerTermCents)}</span>
          <span className="text-sm text-muted-foreground"> / student / term</span>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
          <span>{plan.maxStudents ? `Up to ${plan.maxStudents} students` : "Unlimited students"}</span>
          <span>{plan.trialDays}-day trial window</span>
        </div>

        <ul className="mt-4 space-y-1.5 text-sm flex-1">
          {(plan.features.length ? plan.features : ["Own private database per school", "Soft enforcement — never locked out mid-term", "MoMo, bank, card or cash settlement"]).slice(0, 6).map((f, i) => (
            <li key={i} className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />{f}</li>
          ))}
        </ul>

        <div className="mt-4 rounded-lg border bg-card px-3 py-2 flex items-center gap-2 text-sm">
          <Users className="size-4 text-muted-foreground" aria-hidden />
          <span className="font-semibold tabular-nums">{schools}</span>
          <span className="text-muted-foreground">school{schools === 1 ? "" : "s"} on this package</span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="outline" className="gap-1.5" onClick={onEdit}>
            <Pencil className="size-4" /> Edit package
          </Button>
          <Button variant="outline" className="gap-1.5" onClick={onProvision}>
            <PackagePlus className="size-4" /> Provision
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/* ── the editor dialog ── */
type FormState = {
  code: string; // immutable in edit mode
  name: string;
  description: string;
  price: string; // cedis, converted to pesewas on save
  trialDays: string;
  maxStudents: string; // blank = unlimited
  features: string; // one bullet per line
  active: boolean;
  sortOrder: string;
  moduleCodes: string[];
};

function PackageEditor({
  state, catalogue, onClose, onSaved,
}: {
  state: Exclude<EditorState, { mode: "closed" }>;
  catalogue: PlanRow[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = state.mode === "edit";
  const plan = state.mode === "edit" ? state.plan : null;
  const inUse = plan?.schoolCount ?? 0;

  const [form, setForm] = useState<FormState>(() => ({
    code: plan?.code ?? "",
    name: plan?.name ?? "",
    description: plan?.description ?? "",
    price: plan ? String(plan.pricePerStudentPerTermCents / 100) : "",
    trialDays: String(plan?.trialDays ?? 90),
    maxStudents: plan?.maxStudents ? String(plan.maxStudents) : "",
    features: (plan?.features ?? []).join("\n"),
    active: plan?.active ?? true,
    sortOrder: String(plan?.sortOrder ?? (catalogue.length + 1)),
    moduleCodes: plan ? [...plan.moduleCodes] : [...PLAN_PRESETS.starter],
  }));
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }));

  const toggleModule = (id: string, on: boolean) =>
    set("moduleCodes", on ? [...form.moduleCodes, id] : form.moduleCodes.filter((m) => m !== id));

  const applyPreset = (code: string) => {
    const preset = PLAN_PRESETS[code];
    if (preset) set("moduleCodes", [...preset]);
  };

  const groupState = (modules: string[]) => {
    const on = modules.filter((m) => form.moduleCodes.includes(m)).length;
    return { on, total: modules.length, all: on === modules.length, some: on > 0 && on < modules.length };
  };
  const toggleGroup = (modules: string[]) => {
    const g = groupState(modules);
    set("moduleCodes", g.all ? form.moduleCodes.filter((m) => !modules.includes(m)) : [...new Set([...form.moduleCodes, ...modules])]);
  };

  const priceCents = Math.round((parseFloat(form.price.replace(/,/g, "")) || 0) * 100);

  const save = async () => {
    const name = form.name.trim();
    if (name.length < 2) { toast({ title: "Name the package", description: "A school reads this on every billing screen.", variant: "destructive" }); return; }
    if (!isEdit && !/^[a-z0-9-]{2,24}$/.test(form.code.trim().toLowerCase())) { toast({ title: "Pick a valid code", description: "2–24 lowercase letters, digits or dashes — it becomes the package's permanent id.", variant: "destructive" }); return; }
    if (form.moduleCodes.length === 0) { toast({ title: "Unlock at least one module", description: "The allowlist is what a school's staff can open — an empty package would brick their console.", variant: "destructive" }); return; }

    const payload = {
      action: isEdit ? "plan.update" : "plan.create",
      ...(isEdit ? {} : { code: form.code.trim().toLowerCase() }),
      ...(isEdit ? { id: plan.id } : {}),
      name,
      description: form.description.trim(),
      pricePerStudentPerTermCents: priceCents,
      trialDays: Math.max(0, Math.round(parseInt(form.trialDays || "0", 10) || 0)),
      maxStudents: form.maxStudents.trim() ? Math.max(1, Math.round(parseInt(form.maxStudents, 10) || 0)) : null,
      moduleCodes: form.moduleCodes,
      features: form.features.split("\n").map((s) => s.trim()).filter(Boolean),
      sortOrder: Math.max(0, Math.round(parseInt(form.sortOrder || "0", 10) || 0)),
      active: form.active,
    };
    setBusy(true);
    try {
      const r = await apiPost<{ mirrored?: number }>("/api/platform/plans", payload);
      toast({
        title: isEdit ? "Package updated" : "Package created",
        description: isEdit
          ? `${name} saved${typeof r.mirrored === "number" && r.mirrored > 0 ? ` — re-mirrored into ${r.mirrored} school database${r.mirrored === 1 ? "" : "s"}` : ""}. Module changes reach staff at their next sign-in.`
          : `${name} is live in the catalogue.`,
      });
      onSaved();
      onClose();
    } catch (e: any) {
      toast({ title: "Could not save the package", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const destroy = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      await apiPost("/api/platform/plans", { action: "plan.delete", id: plan.id });
      toast({ title: "Package deleted", description: `${plan.name} is out of the catalogue.` });
      onSaved();
      onClose();
    } catch (e: any) {
      toast({ title: "Could not delete", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="max-w-3xl max-h-[92dvh] overflow-y-auto nice-scroll">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit ${plan?.name}` : "New package"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? inUse > 0
                ? `${inUse} school${inUse === 1 ? " is" : "s are"} on this package — every change applies immediately at their next sign-in.`
                : "No schools are on this package yet — safe to rework it freely."
              : "Compose a package: pricing, caps and the module allowlist that gates what its schools can open."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pkg-name">Package name</Label>
            <Input id="pkg-name" value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Growth" maxLength={60} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pkg-code">Code {isEdit && <span className="text-muted-foreground font-normal">(permanent — schools reference it)</span>}</Label>
            <Input id="pkg-code" value={form.code} onChange={(e) => set("code", e.target.value.toLowerCase())} placeholder="growth" disabled={isEdit} className="font-mono" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pkg-price">Price per student / term (GH₵)</Label>
            <Input id="pkg-price" inputMode="decimal" value={form.price} onChange={(e) => set("price", e.target.value)} placeholder="6" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pkg-trial">Trial days</Label>
              <Input id="pkg-trial" inputMode="numeric" value={form.trialDays} onChange={(e) => set("trialDays", e.target.value.replace(/\D/g, ""))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pkg-max">Max students</Label>
              <Input id="pkg-max" inputMode="numeric" value={form.maxStudents} onChange={(e) => set("maxStudents", e.target.value.replace(/\D/g, ""))} placeholder="unlimited" />
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="pkg-desc">Short description</Label>
            <Input id="pkg-desc" value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Single school getting started" maxLength={300} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="pkg-features">Feature bullets <span className="text-muted-foreground font-normal">(one per line — shown on the card and at sign-up)</span></Label>
            <Textarea id="pkg-features" rows={4} value={form.features} onChange={(e) => set("features", e.target.value)} placeholder={"Full school management suite\nAttendance, grades & report sheets\nParent portal + SMS"} />
          </div>
        </div>

        {/* ── the module allowlist ── */}
        <div className="rounded-xl border">
          <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 border-b">
            <div className="text-sm font-semibold">Module allowlist</div>
            <Badge variant="outline" className="tabular-nums">{form.moduleCodes.length} of {PLAN_MODULE_GROUPS.reduce((a, g) => a + g.modules.length, 0)} unlocked</Badge>
            <div className="ml-auto flex items-center gap-1.5">
              {Object.keys(PLAN_PRESETS).map((code) => (
                <Button key={code} type="button" variant="ghost" size="sm" className="h-7 text-xs capitalize" onClick={() => applyPreset(code)}>
                  {code} preset
                </Button>
              ))}
            </div>
          </div>
          <div className="p-3 grid gap-3 md:grid-cols-2">
            {PLAN_MODULE_GROUPS.map((g) => {
              const s = groupState(g.modules);
              return (
                <div key={g.id} className="rounded-lg bg-muted/40 p-2.5">
                  <div className="flex items-center gap-2 mb-1.5">
                    <Checkbox
                      id={`grp-${g.id}`}
                      checked={s.all ? true : s.some ? "indeterminate" : false}
                      onCheckedChange={() => toggleGroup(g.modules)}
                      aria-label={`Toggle all: ${g.label}`}
                    />
                    <label htmlFor={`grp-${g.id}`} className="text-sm font-semibold cursor-pointer select-none">
                      {g.label} <span className="text-xs font-normal text-muted-foreground">({s.on}/{s.total})</span>
                    </label>
                  </div>
                  <p className="text-[11px] text-muted-foreground mb-1.5 pl-7">{g.hint}</p>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 max-h-56 overflow-y-auto nice-scroll pr-1">
                    {g.modules.map((m) => (
                      <label key={m} className="flex items-center gap-1.5 text-xs rounded px-1 py-0.5 cursor-pointer hover:bg-background/60">
                        <Checkbox
                          checked={form.moduleCodes.includes(m)}
                          onCheckedChange={(v) => toggleModule(m, v === true)}
                          aria-label={PLAN_MODULE_LABELS[m] ?? m}
                        />
                        <span className="truncate">{PLAN_MODULE_LABELS[m] ?? m}</span>
                      </label>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Switch id="pkg-active" checked={form.active} onCheckedChange={(v) => set("active", v)} />
            <Label htmlFor="pkg-active" className="cursor-pointer">
              Offered to new schools
              <span className="block text-xs font-normal text-muted-foreground">
                {isEdit && !form.active && inUse > 0 ? "Retiring hides it from provisioning — the schools already on it keep their access." : "Retire a package without touching its existing schools."}
              </span>
            </Label>
          </div>
          {isEdit && (
            <Button type="button" variant="ghost" className="text-destructive hover:text-destructive gap-1.5" onClick={() => setConfirmDelete(true)} disabled={inUse > 0}>
              <Trash2 className="size-4" /> {inUse > 0 ? `${inUse} school${inUse === 1 ? "" : "s"} on it — cannot delete` : "Delete package"}
            </Button>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={save} disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
            {isEdit ? "Save changes" : "Create package"}
          </Button>
        </DialogFooter>

        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2"><AlertTriangle className="size-5 text-destructive" /> Delete “{plan?.name}”?</AlertDialogTitle>
              <AlertDialogDescription>
                The package leaves the catalogue permanently. No schools are on it, so nothing else changes.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction onClick={destroy} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
