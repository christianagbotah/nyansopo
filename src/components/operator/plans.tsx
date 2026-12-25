"use client";
/* ── Wave 145 · Packages — the catalogue schools choose from ────────────────
 * Read-only view of the control-plane plan catalogue with live per-school
 * counts, so the operator can answer "how many schools are on Growth?"
 * without opening the database. (Plan edits stay in the control plane —
 * prices change rarely and belong beside the seed matrix.)
 * ──────────────────────────────────────────────────────────────────────── */
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, Package, UserPlus } from "lucide-react";
import { ConsoleError, ConsoleLoading, cedi, type OperatorData } from "./data";

export function Packages({
  data, error, onProvision,
}: {
  data: OperatorData | null; error: string | null; onProvision: () => void;
}) {
  const schools = useMemo(() => (data?.tenants ?? []).filter((t) => t.kind === "SCHOOL"), [data]);
  const byPlan = useMemo(() => {
    const m = new Map<string, { total: number; active: number; trialing: number }>();
    for (const s of schools) {
      const e = m.get(s.planCode) ?? { total: 0, active: 0, trialing: 0 };
      e.total++;
      if (s.status === "ACTIVE") e.active++;
      if (s.status === "TRIALING") e.trialing++;
      m.set(s.planCode, e);
    }
    return m;
  }, [schools]);

  if (error) return <ConsoleError message={error} />;
  if (!data) return <ConsoleLoading label="Loading packages…" />;

  return (
    <div className="space-y-4">
      <div className="grid md:grid-cols-3 gap-4 items-stretch">
        {data.plans.map((p) => {
          const stats = byPlan.get(p.code) ?? { total: 0, active: 0, trialing: 0 };
          return (
            <Card key={p.code} className="flex flex-col">
              <CardContent className="p-5 flex flex-col flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-lg">{p.name}</div>
                  <Badge variant="outline" className="gap-1"><Package className="size-3" /> {p.moduleCount} modules</Badge>
                </div>
                <div className="mt-3">
                  <span className="text-3xl font-bold">{cedi(p.pricePerStudentPerTermCents)}</span>
                  <span className="text-sm text-muted-foreground"> / student / term</span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  {[
                    { l: "Schools", v: stats.total },
                    { l: "Active", v: stats.active },
                    { l: "Trialing", v: stats.trialing },
                  ].map((x) => (
                    <div key={x.l} className="rounded-lg border bg-card p-2">
                      <div className="text-lg font-bold tabular-nums leading-tight">{x.v}</div>
                      <div className="text-[11px] text-muted-foreground">{x.l}</div>
                    </div>
                  ))}
                </div>
                <ul className="mt-4 space-y-1.5 text-sm flex-1">
                  <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />Own private database per school</li>
                  <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />Soft enforcement — never locked out mid-term</li>
                  <li className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />MoMo, bank, card or cash settlement</li>
                </ul>
                <Button variant="outline" className="mt-4 w-full gap-1.5" onClick={onProvision}>
                  <UserPlus className="size-4" /> Provision on {p.name}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground max-w-2xl">
        The module allowlist per package (what each school&apos;s staff can open) is defined in the control-plane seed matrix — the shell filters every module through it. Prices are per student per term in Ghana cedis; the trial always runs to the end of the current GES term.
      </p>
    </div>
  );
}
