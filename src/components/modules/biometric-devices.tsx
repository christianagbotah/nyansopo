"use client";
// ── Attendance Devices (wave 136 — ZKTeco-style biometric terminals) ──
// The console for biometric attendance: terminal registry (fingerprint /
// face / card), staff↔device-ID mappings, the live punch log and the sync
// journal. Punches flow into the Staff Attendance & Duty register
// automatically — first punch of the day is the clock-in (GES 08:00 rule),
// the last afternoon punch is the clock-out.
import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { apiGet, apiPost } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ModuleHeader, LoadingBlock, EmptyState, StatCard, FormGrid } from "@/components/ui-helpers";
import { canAny } from "@/lib/rbac";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Fingerprint, ScanFace, CreditCard, Layers, Plus, RefreshCcw, PlugZap, Trash2, Pencil,
  KeyRound, UserCheck, Radar, History, Clock3, CircleCheck, CircleDashed, CircleAlert,
  Smartphone, MapPin, ArrowDownToLine, ArrowUpFromLine, Fingerprint as FingerIcon,
} from "lucide-react";

const OPS = "/ops/biometric";

type Device = {
  id: string; name: string; kind: string; mode: string; location: string | null;
  host: string | null; port: number; serialNo: string | null; userCount: number;
  ingestKey: string; status: string; lastSyncAt: string | null; lastPunchAt: string | null;
  punchCount: number; active: boolean; mappings: number; createdAt: string | null;
};
type PunchRow = {
  id: string; deviceName: string; deviceUserId: string; staffName: string | null;
  staffCode: string | null; punchedAt: string | null; verifyMode: string; direction: string;
};
type SyncLogRow = {
  id: string; deviceName: string; startedAt: string | null; finishedAt: string | null;
  pulled: number; imported: number; skipped: number; status: string; message: string | null;
};
type MappingRow = {
  id: string; deviceId: string; deviceUserId: string; staffId: string;
  staffName: string; staffCode: string | null; staffRole: string | null;
};
type Board = {
  devices: Device[];
  punchesToday: number;
  punches: PunchRow[];
  syncLogs: SyncLogRow[];
  mappings: MappingRow[];
  staff: { id: string; fullName: string; role: string; staffCode: string | null; category: string; position: string | null }[];
  unmapped: { deviceId: string; deviceUserId: string; punches: number; lastSeen: string | null }[];
};

const KIND_ICON: Record<string, any> = { FINGERPRINT: Fingerprint, FACE: ScanFace, CARD: CreditCard, MULTI: Layers };
const VERIFY_ICON: Record<string, any> = { FINGER: FingerIcon, FACE: ScanFace, CARD: CreditCard, PIN: Layers, UNKNOWN: Radar };

const fmtTime = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—");
const fmtAgo = (iso: string | null) => {
  if (!iso) return "never";
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

export function BiometricDevices() {
  const { currentSchoolId, session, navTarget } = useStore();
  const canManage = canAny(session?.permissions, ["biometric.manage"]);
  const base = currentSchoolId ? `/api/school/${currentSchoolId}${OPS}` : "";

  const [board, setBoard] = useState<Board | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [tab, setTab] = useState("devices");
  const [busy, setBusy] = useState<string | null>(null);
  const [deviceDialog, setDeviceDialog] = useState<Device | "new" | null>(null);
  const [mapDialog, setMapDialog] = useState<{ deviceId?: string; deviceUserId?: string } | null>(null);

  /* deep link */
  useEffect(() => {
    if (navTarget?.tab && ["devices", "mappings", "punches", "synclog"].includes(navTarget.tab)) setTab(navTarget.tab);
  }, [navTarget]);

  const load = () => {
    if (!base) return;
    apiGet<Board>(base).then(setBoard).catch((e: Error) => setLoadErr(e.message));
  };
  useEffect(load, [base]);

  const act = async (action: string, payload: Record<string, unknown>, okMsg: (r: any) => string) => {
    if (!base) return;
    setBusy(action === "syncNow" || action === "test" ? String(payload.id) : action);
    try {
      const r = await apiPost(base, { action, ...payload });
      toast({ title: okMsg(r) });
      load();
    } catch (e: any) {
      toast({ title: "Action failed", description: e.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  if (!board) {
    return loadErr ? (
      <EmptyState icon={<CircleAlert className="size-8" />} title="Attendance devices unavailable" hint={loadErr} />
    ) : (
      <LoadingBlock label="Loading terminals…" />
    );
  }

  const online = board.devices.filter((d) => d.status === "ONLINE" && d.active).length;
  const mapped = new Set(board.mappings.map((m) => m.staffId)).size;

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Attendance Devices"
        description="Biometric terminals (ZKTeco-compatible fingerprint, face & card) that clock staff in and out — wired straight into the staff register."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={load} className="min-h-9">
              <RefreshCcw className="size-4" /> Refresh
            </Button>
            {canManage && (
              <Button size="sm" onClick={() => setDeviceDialog("new")} className="min-h-9">
                <Plus className="size-4" /> Add terminal
              </Button>
            )}
          </div>
        }
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="devices" className="gap-1.5"><Smartphone className="size-4" />Terminals</TabsTrigger>
          <TabsTrigger value="mappings" className="gap-1.5"><UserCheck className="size-4" />Staff mapping</TabsTrigger>
          <TabsTrigger value="punches" className="gap-1.5"><Fingerprint className="size-4" />Punch log</TabsTrigger>
          <TabsTrigger value="synclog" className="gap-1.5"><History className="size-4" />Sync journal</TabsTrigger>
        </TabsList>

        {/* ── terminals ── */}
        <TabsContent value="devices" className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard icon={<CircleCheck className="size-5" />} label="Terminals online" value={`${online}/${board.devices.length}`} tone="primary" />
            <StatCard icon={<Fingerprint className="size-5" />} label="Punches today" value={board.punchesToday} sub="auto-imported" />
            <StatCard icon={<UserCheck className="size-5" />} label="Staff mapped" value={mapped} sub="clock by device ID" />
            <StatCard icon={<CircleAlert className="size-5" />} label="Unmapped IDs" value={board.unmapped.length} sub={board.unmapped.length ? "need mapping" : "all clear"} tone={board.unmapped.length ? "danger" : "default"} />
          </div>

          {!board.devices.length ? (
            <EmptyState
              icon={<Fingerprint className="size-8" />}
              title="No terminals yet"
              hint={canManage ? "Add a terminal to start — the built-in SIMULATOR mode needs no hardware and demonstrates the whole flow." : "Ask an administrator to register the school's terminals."}
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {board.devices.map((d) => {
                const Icon = KIND_ICON[d.kind] ?? Layers;
                const dot = d.status === "ONLINE" ? "bg-emerald-500" : d.status === "ERROR" ? "bg-red-500" : "bg-slate-400";
                return (
                  <Card key={d.id} className="overflow-hidden">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", d.status === "ONLINE" ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : "bg-slate-500/15 text-slate-500")}>
                          <Icon className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate font-semibold">{d.name}</p>
                            {!d.active && <Badge variant="outline" className="text-[10px]">paused</Badge>}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1"><span className={cn("size-2 rounded-full", dot)} />{d.status.toLowerCase()}</span>
                            {d.location && <span className="inline-flex items-center gap-1"><MapPin className="size-3" />{d.location}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/50 p-2.5 text-center">
                        <div>
                          <p className="text-sm font-bold tabular-nums">{d.punchCount}</p>
                          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">punches</p>
                        </div>
                        <div>
                          <p className="text-sm font-bold tabular-nums">{d.mappings}</p>
                          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">mapped</p>
                        </div>
                        <div>
                          <p className="text-sm font-bold tabular-nums">{d.userCount || "—"}</p>
                          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">enrolled</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>{d.mode === "SIMULATED" ? "simulator" : `${d.host}:${d.port}`}{d.serialNo ? ` · ${d.serialNo}` : ""}</span>
                        <span>synced {fmtAgo(d.lastSyncAt)}</span>
                      </div>

                      {canManage && (
                        <div className="flex flex-wrap gap-2 border-t pt-3">
                          <Button
                            size="sm" variant="secondary" className="min-h-9 flex-1"
                            disabled={busy === d.id}
                            onClick={() => act("syncNow", { id: d.id }, (r) => `Synced ${d.name}: ${r.imported} new punch(es)${r.skipped ? `, ${r.skipped} already known` : ""}`)}
                          >
                            {busy === d.id ? <RefreshCcw className="size-4 animate-spin" /> : <ArrowDownToLine className="size-4" />} Sync now
                          </Button>
                          <Button
                            size="sm" variant="outline" className="min-h-9"
                            disabled={busy === d.id}
                            onClick={() => act("test", { id: d.id }, () => `${d.name} reachable${d.serialNo ? ` — ${d.serialNo}` : ""}`)}
                          >
                            <PlugZap className="size-4" /> Test
                          </Button>
                          <Button size="sm" variant="outline" className="min-h-9" onClick={() => setDeviceDialog(d)} aria-label={`Edit ${d.name}`}>
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            size="sm" variant="outline" className="min-h-9 text-destructive hover:text-destructive"
                            onClick={() => act("deleteDevice", { id: d.id }, () => `${d.name} removed`)}
                            aria-label={`Remove ${d.name}`}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ── staff mapping ── */}
        <TabsContent value="mappings" className="space-y-4">
          {canManage && (
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setMapDialog({})} className="min-h-9">
                <Plus className="size-4" /> Map a device user
              </Button>
            </div>
          )}
          {board.unmapped.length > 0 && (
            <Card className="border-amber-500/40 bg-amber-500/5">
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><CircleAlert className="size-4 text-amber-500" /> Unmapped device users — punches recorded, register not updated</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {board.unmapped.map((u) => {
                  const dev = board.devices.find((d) => d.id === u.deviceId);
                  return (
                    <button
                      key={`${u.deviceId}-${u.deviceUserId}`}
                      className="flex min-h-9 items-center gap-2 rounded-full border border-amber-500/40 bg-background px-3 py-1.5 text-xs font-medium hover:bg-amber-500/10"
                      onClick={() => (canManage ? setMapDialog({ deviceId: u.deviceId, deviceUserId: u.deviceUserId }) : toast({ title: "You need the manage devices permission" }))}
                    >
                      <span className="font-mono">{u.deviceUserId}</span>
                      <span className="text-muted-foreground">on {dev?.name ?? "terminal"} · {u.punches} punch(es)</span>
                      <UserCheck className="size-3.5" />
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          )}
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3">Device user</th>
                      <th className="px-4 py-3">Terminal</th>
                      <th className="px-4 py-3">Staff member</th>
                      {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {board.mappings.map((m) => (
                      <tr key={m.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="px-4 py-3 font-mono">{m.deviceUserId}</td>
                        <td className="px-4 py-3">{board.devices.find((d) => d.id === m.deviceId)?.name ?? "—"}</td>
                        <td className="px-4 py-3">{m.staffName}{m.staffCode ? <span className="ml-2 text-xs text-muted-foreground">{m.staffCode}</span> : null}</td>
                        {canManage && (
                          <td className="px-4 py-3 text-right">
                            <Button
                              size="sm" variant="ghost" className="min-h-9 text-destructive hover:text-destructive"
                              onClick={() => act("deleteMapping", { id: m.id }, () => `Unmapped ${m.deviceUserId}`)}
                              aria-label={`Unmap ${m.deviceUserId}`}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                    {!board.mappings.length && (
                      <tr><td colSpan={canManage ? 4 : 3} className="px-4 py-10 text-center text-muted-foreground">No staff mapped yet — map device IDs so punches land on the register.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── punch log ── */}
        <TabsContent value="punches" className="space-y-4">
          <Card>
            <CardContent className="p-0">
              {!board.punches.length ? (
                <EmptyState icon={<Fingerprint className="size-8" />} title="No punches yet" hint="Punches appear here the moment a terminal reports them." />
              ) : (
                <ul className="divide-y">
                  {board.punches.map((p) => {
                    const VI = VERIFY_ICON[p.verifyMode] ?? Radar;
                    const out = p.direction === "OUT";
                    return (
                      <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                        <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", out ? "bg-orange-500/15 text-orange-600 dark:text-orange-300" : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300")}>
                          {out ? <ArrowUpFromLine className="size-4" /> : <VI className="size-4" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {p.staffName ?? <span className="text-muted-foreground">Unmapped user {p.deviceUserId}</span>}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {p.deviceName} · {p.verifyMode.toLowerCase()}{out ? " · clock-out" : ""}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{fmtTime(p.punchedAt)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── sync journal ── */}
        <TabsContent value="synclog" className="space-y-4">
          <Card>
            <CardContent className="p-0">
              {!board.syncLogs.length ? (
                <EmptyState icon={<History className="size-8" />} title="No syncs yet" hint="Every poll — automatic or manual — is journalled here." />
              ) : (
                <div className="divide-y">
                  {board.syncLogs.map((l) => (
                    <div key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
                      {l.status === "OK" ? <CircleCheck className="size-4 shrink-0 text-emerald-500" /> : l.status === "PARTIAL" ? <CircleAlert className="size-4 shrink-0 text-amber-500" /> : <CircleAlert className="size-4 shrink-0 text-red-500" />}
                      <span className="font-medium">{l.deviceName}</span>
                      <span className="text-xs text-muted-foreground">
                        {l.imported} imported · {l.pulled} read · {l.skipped} known{l.message ? ` · ${l.message}` : ""}
                      </span>
                      <span className="ml-auto flex items-center gap-1 text-xs tabular-nums text-muted-foreground"><Clock3 className="size-3" />{fmtTime(l.startedAt)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* add / edit terminal dialog */}
      {deviceDialog && (
        <DeviceDialog
          initial={deviceDialog === "new" ? null : deviceDialog}
          onClose={() => setDeviceDialog(null)}
          onSave={async (payload, isEdit) => {
            if (!base) return;
            try {
              await apiPost(base, { action: isEdit ? "updateDevice" : "createDevice", ...payload });
              toast({ title: isEdit ? "Terminal updated" : "Terminal registered" });
              setDeviceDialog(null);
              load();
            } catch (e: any) {
              toast({ title: "Save failed", description: e.message, variant: "destructive" });
            }
          }}
          onRotate={async (id) => {
            await act("rotateKey", { id }, () => "Ingest key rotated — update any gateway using the old key");
          }}
        />
      )}

      {/* map device user dialog */}
      {mapDialog && (
        <MapDialog
          board={board}
          initial={mapDialog}
          canManage={canManage}
          onClose={() => setMapDialog(null)}
          onSave={async (payload) => {
            if (!base) return;
            try {
              await apiPost(base, { action: "saveMapping", ...payload });
              toast({ title: "Mapping saved — future punches will clock this staff member" });
              setMapDialog(null);
              load();
            } catch (e: any) {
              toast({ title: "Save failed", description: e.message, variant: "destructive" });
            }
          }}
        />
      )}
    </div>
  );
}

/* ── add / edit terminal ── */
function DeviceDialog({ initial, onClose, onSave, onRotate }: {
  initial: Device | null;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>, isEdit: boolean) => void;
  onRotate: (id: string) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState(initial?.kind ?? "FINGERPRINT");
  const [mode, setMode] = useState(initial?.mode ?? "SIMULATED");
  const [host, setHost] = useState(initial?.host ?? "");
  const [port, setPort] = useState(String(initial?.port ?? 4370));
  const [location, setLocation] = useState(initial?.location ?? "");
  const [active, setActive] = useState(initial?.active ?? true);
  const [showKey, setShowKey] = useState(false);
  const isEdit = !!initial;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit terminal" : "Add a biometric terminal"}</DialogTitle>
          <DialogDescription>
            ZKTeco-style terminals (iClock, SpeedFace, K40…) speak the ZK protocol on port 4370. Simulator mode needs no hardware.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <FormGrid cols={2}>
            <FormField label="Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Staff Entrance Terminal" />
            </FormField>
            <FormField label="Location">
              <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Staff Room Door" />
            </FormField>
            <FormField label="Device type">
              <Select value={kind} onValueChange={setKind}>
                <SelectTrigger className="min-h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="FINGERPRINT">Fingerprint</SelectItem>
                  <SelectItem value="FACE">Face recognition</SelectItem>
                  <SelectItem value="CARD">RFID card</SelectItem>
                  <SelectItem value="MULTI">Multi-mode</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Mode">
              <Select value={mode} onValueChange={setMode}>
                <SelectTrigger className="min-h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="SIMULATED">Simulator (no hardware)</SelectItem>
                  <SelectItem value="ZKTECO_TCP">ZKTeco terminal (TCP)</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Terminal IP / host" required={mode === "ZKTECO_TCP"} span={mode === "ZKTECO_TCP" ? 2 : 1} hint={mode === "ZKTECO_TCP" ? "The terminal's address on the school network" : "Not needed in simulator mode"}>
              <Input value={host} onChange={(e) => setHost(e.target.value)} placeholder="192.168.1.50" disabled={mode === "SIMULATED"} />
            </FormField>
            <FormField label="Port">
              <Input value={port} onChange={(e) => setPort(e.target.value)} inputMode="numeric" disabled={mode === "SIMULATED"} />
            </FormField>
            <FormField label="Polling" span={2} hint="A paused terminal is skipped by the campus bridge">
              <div className="flex items-center gap-2">
                <Switch checked={active} onCheckedChange={setActive} id="dev-active" />
                <Label htmlFor="dev-active" className="text-sm font-normal text-muted-foreground">{active ? "Active — bridge polls this terminal" : "Paused"}</Label>
              </div>
            </FormField>
          </FormGrid>

          {isEdit && (
            <div className="rounded-lg border bg-muted/40 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium">Device ingest key (API push)</p>
                  <p className="truncate font-mono text-xs text-muted-foreground">{showKey ? initial!.ingestKey : "•".repeat(24)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" variant="ghost" className="min-h-9" onClick={() => setShowKey(!showKey)}>{showKey ? "Hide" : "Show"}</Button>
                  <Button size="sm" variant="outline" className="min-h-9" onClick={() => onRotate(initial!.id)}>
                    <KeyRound className="size-3.5" /> Rotate
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="min-h-9">Cancel</Button>
          <Button
            className="min-h-9"
            disabled={!name.trim() || (mode === "ZKTECO_TCP" && !host.trim())}
            onClick={() =>
              onSave(
                isEdit
                  ? { id: initial!.id, name: name.trim(), kind, mode, host: mode === "ZKTECO_TCP" ? host.trim() : null, port: Number(port) || 4370, location: location.trim() || null, active }
                  : { name: name.trim(), kind, mode, host: mode === "ZKTECO_TCP" ? host.trim() : null, port: Number(port) || 4370, location: location.trim() || null },
                isEdit,
              )
            }
          >
            {isEdit ? "Save changes" : "Register terminal"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── map a device user to a staff member ── */
function MapDialog({ board, initial, canManage, onClose, onSave }: {
  board: Board;
  initial: { deviceId?: string; deviceUserId?: string };
  canManage: boolean;
  onClose: () => void;
  onSave: (payload: { deviceId: string; deviceUserId: string; staffId: string }) => void;
}) {
  const [deviceId, setDeviceId] = useState(initial.deviceId ?? board.devices[0]?.id ?? "");
  const [deviceUserId, setDeviceUserId] = useState(initial.deviceUserId ?? "");
  const [staffId, setStaffId] = useState("");
  const [q, setQ] = useState("");

  const staff = board.staff.filter((s) => !q || s.fullName.toLowerCase().includes(q.toLowerCase()) || (s.staffCode ?? "").toLowerCase().includes(q.toLowerCase()));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Map a device user to staff</DialogTitle>
          <DialogDescription>The ID enrolled on the terminal (shown on the device or in its user list) becomes that staff member&apos;s clock.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <FormField label="Terminal">
            <Select value={deviceId} onValueChange={setDeviceId}>
              <SelectTrigger className="min-h-9"><SelectValue placeholder="Choose terminal" /></SelectTrigger>
              <SelectContent>
                {board.devices.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </FormField>
          <FormField label="Device user ID" required>
            <Input value={deviceUserId} onChange={(e) => setDeviceUserId(e.target.value)} placeholder="e.g. 1001" inputMode="numeric" />
          </FormField>
          <FormField label="Staff member" required>
            <div className="space-y-2">
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search staff…" />
              <div className="max-h-56 space-y-1 overflow-y-auto nice-scroll rounded-lg border p-1">
                {staff.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setStaffId(s.id)}
                    className={cn(
                      "flex min-h-10 w-full items-center justify-between gap-2 rounded-md px-3 text-left text-sm transition-colors",
                      staffId === s.id ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                    )}
                  >
                    <span className="truncate">{s.fullName}</span>
                    <span className="shrink-0 text-xs opacity-70">{s.staffCode ?? s.role}</span>
                  </button>
                ))}
                {!staff.length && <p className="px-3 py-4 text-center text-sm text-muted-foreground">No match</p>}
              </div>
            </div>
          </FormField>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="min-h-9">Cancel</Button>
          <Button className="min-h-9" disabled={!deviceId || !deviceUserId.trim() || !staffId || !canManage} onClick={() => onSave({ deviceId, deviceUserId: deviceUserId.trim(), staffId })}>
            Save mapping
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* small local FormField so the dialogs stay self-contained (same look as ui-helpers) */
function FormField({ label, required, hint, span, children }: { label: string; required?: boolean; hint?: string; span?: 1 | 2; children: React.ReactNode }) {
  return (
    <div className={span === 2 ? "sm:col-span-2" : undefined}>
      <Label className="text-xs font-medium text-muted-foreground">
        {label}{required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      <div className="mt-1.5">{children}</div>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
