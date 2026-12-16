"use client";
// ── Campus Cameras (wave 137 — the CCTV wall) ──
// Live camera grid for the whole school: HLS streams (hls.js), MJPEG IP
// cameras and SIMULATED feeds (canvas) side by side, fullscreen on tap,
// plus the security event ticker (motion, camera up/down, door access).
// RTSP-only cameras join the wall through the documented transcode step
// (go2rtc / mediamtx → HLS) — browsers cannot speak RTSP.
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { apiGet, apiPost } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ModuleHeader, LoadingBlock, EmptyState, StatCard, FormGrid } from "@/components/ui-helpers";
import { canAny } from "@/lib/rbac";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Cctv as CctvIcon, Video, Plus, Maximize2, Pencil, Trash2, RefreshCcw, Radio,
  DoorOpen, Footprints, TriangleAlert, CircleCheck, CircleAlert, ShieldAlert, Clock3,
} from "lucide-react";

const OPS = "/ops/cctv";

type Camera = {
  id: string; name: string; zone: string | null; streamType: string; streamUrl: string | null;
  status: string; lastSeenAt: string | null; sortOrder: number; active: boolean;
};
type CctvEvt = {
  id: string; kind: string; detail: string | null; at: string | null; cameraName: string | null; zone: string | null;
};
type Wall = { cameras: Camera[]; events: CctvEvt[]; eventsToday: number };

const EVENT_UI: Record<string, { label: string; icon: any; tone: string }> = {
  MOTION: { label: "Motion", icon: Footprints, tone: "text-sky-600 dark:text-sky-300" },
  CAMERA_ONLINE: { label: "Camera online", icon: CircleCheck, tone: "text-emerald-600 dark:text-emerald-300" },
  CAMERA_OFFLINE: { label: "Camera offline", icon: CircleAlert, tone: "text-red-600 dark:text-red-300" },
  TAMPER: { label: "Tamper alert", icon: TriangleAlert, tone: "text-amber-600 dark:text-amber-300" },
  DOOR_ACCESS: { label: "Door access", icon: DoorOpen, tone: "text-violet-600 dark:text-violet-300" },
};

const fmtTime = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");
const fmtAgo = (iso: string | null) => {
  if (!iso) return "never";
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
};

export function CampusCameras() {
  const { currentSchoolId, session } = useStore();
  const canManage = canAny(session?.permissions, ["cctv.manage"]);
  const base = currentSchoolId ? `/api/school/${currentSchoolId}${OPS}` : "";

  const [wall, setWall] = useState<Wall | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Camera | null>(null);
  const [editDialog, setEditDialog] = useState<Camera | "new" | null>(null);

  const load = () => {
    if (!base) return;
    apiGet<Wall>(base).then(setWall).catch((e: Error) => setLoadErr(e.message));
  };
  useEffect(load, [base]);

  const act = async (action: string, payload: Record<string, unknown>, okMsg: string) => {
    if (!base) return;
    try {
      await apiPost(base, { action, ...payload });
      toast({ title: okMsg });
      load();
    } catch (e: any) {
      toast({ title: "Action failed", description: e.message, variant: "destructive" });
    }
  };

  if (!wall) {
    return loadErr ? (
      <EmptyState icon={<TriangleAlert className="size-8" />} title="Camera wall unavailable" hint={loadErr} />
    ) : (
      <LoadingBlock label="Loading the wall…" />
    );
  }

  const active = wall.cameras.filter((c) => c.active);
  const online = active.filter((c) => c.status === "ONLINE").length;

  return (
    <div className="space-y-4">
      <ModuleHeader
        title="Campus Cameras"
        description="The whole school on one wall — gate, corridors, assembly hall and playground, live from any device."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={load} className="min-h-9">
              <RefreshCcw className="size-4" /> Refresh
            </Button>
            {canManage && (
              <Button size="sm" onClick={() => setEditDialog("new")} className="min-h-9">
                <Plus className="size-4" /> Add camera
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={<CctvIcon className="size-5" />} label="Cameras" value={`${online}/${wall.cameras.length}`} sub="online" tone="primary" />
        <StatCard icon={<ShieldAlert className="size-5" />} label="Events today" value={wall.eventsToday} sub="security ticker" />
        <StatCard icon={<DoorOpen className="size-5" />} label="Zones covered" value={new Set(active.map((c) => c.zone ?? "General")).size} />
        <StatCard icon={<Clock3 className="size-5" />} label="Last event" value={wall.events[0] ? fmtAgo(wall.events[0].at) : "—"} sub={wall.events[0]?.cameraName ?? ""} />
      </div>

      {/* the wall */}
      {!active.length ? (
        <EmptyState
          icon={<CctvIcon className="size-8" />}
          title="No cameras on the wall"
          hint={canManage ? "Add your first camera — SIMULATED feeds need no hardware and demonstrate the wall instantly." : "Ask an administrator to register the school's cameras."}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {active.map((c) => (
            <button
              key={c.id}
              className="group overflow-hidden rounded-xl border bg-card text-left shadow-sm transition-all hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setExpanded(c)}
              aria-label={`Open ${c.name} fullscreen`}
            >
              <div className="relative aspect-video w-full bg-slate-950">
                <CameraFeed camera={c} compact />
                <span className="absolute right-2 top-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white opacity-0 transition-opacity group-hover:opacity-100">
                  <Maximize2 className="mr-1 inline size-3" />fullscreen
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{c.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{c.zone ?? "General"} · {c.streamType.toLowerCase()}</p>
                </div>
                <span className={cn("size-2.5 shrink-0 rounded-full", c.status === "ONLINE" ? "bg-emerald-500" : "bg-red-500")} aria-label={c.status} />
              </div>
            </button>
          ))}
        </div>
      )}

      {/* security ticker */}
      <Card>
        <CardContent className="p-0">
          <p className="flex items-center gap-2 border-b px-4 py-3 text-sm font-semibold">
            <Radio className="size-4 text-emerald-500" /> Security feed
          </p>
          {!wall.events.length ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">No security events yet — motion, door access and camera health land here.</p>
          ) : (
            <ul className="divide-y">
              {wall.events.map((e) => {
                const ui = EVENT_UI[e.kind] ?? EVENT_UI.MOTION;
                const Icon = ui.icon;
                return (
                  <li key={e.id} className="flex items-center gap-3 px-4 py-2.5">
                    <Icon className={cn("size-4 shrink-0", ui.tone)} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">
                        <span className="font-medium">{e.cameraName ?? "Campus"}</span>
                        <span className="text-muted-foreground"> — {ui.label}</span>
                      </p>
                      {e.detail && <p className="truncate text-xs text-muted-foreground">{e.detail}</p>}
                    </div>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{fmtTime(e.at)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* fullscreen view */}
      {expanded && (
        <Dialog open onOpenChange={(o) => !o && setExpanded(null)}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CctvIcon className="size-5" /> {expanded.name}
              </DialogTitle>
              <DialogDescription>
                {expanded.zone ?? "General"} · {expanded.streamType === "SIMULATED" ? "simulated feed" : expanded.streamType.toLowerCase() + " stream"} ·{" "}
                <span className={expanded.status === "ONLINE" ? "text-emerald-600 dark:text-emerald-300" : "text-red-600 dark:text-red-300"}>
                  {expanded.status.toLowerCase()}
                </span>
                {expanded.lastSeenAt ? ` · seen ${fmtAgo(expanded.lastSeenAt)}` : ""}
              </DialogDescription>
            </DialogHeader>
            <div className="overflow-hidden rounded-lg bg-slate-950">
              <div className="aspect-video w-full">
                <CameraFeed camera={expanded} />
              </div>
            </div>
            {canManage && (
              <DialogFooter>
                <Button variant="outline" size="sm" className="min-h-9" onClick={() => { setEditDialog(expanded); setExpanded(null); }}>
                  <Pencil className="size-4" /> Edit camera
                </Button>
              </DialogFooter>
            )}
          </DialogContent>
        </Dialog>
      )}

      {/* add / edit camera */}
      {editDialog && (
        <CameraDialog
          initial={editDialog === "new" ? null : editDialog}
          onClose={() => setEditDialog(null)}
          onSave={async (payload, isEdit) => {
            if (!base) return;
            try {
              await apiPost(base, { action: "saveCamera", ...payload });
              toast({ title: isEdit ? "Camera updated" : "Camera added to the wall" });
              setEditDialog(null);
              load();
            } catch (e: any) {
              toast({ title: "Save failed", description: e.message, variant: "destructive" });
            }
          }}
          onDelete={async (id, name) => {
            await act("deleteCamera", { id }, `${name} removed`);
          }}
        />
      )}
    </div>
  );
}

/* ── one feed — dispatches by stream type ── */
export function CameraFeed({ camera, compact = false }: { camera: Camera; compact?: boolean }) {
  if (camera.streamType === "HLS") return <HlsFeed url={camera.streamUrl} compact={compact} name={camera.name} />;
  if (camera.streamType === "MJPEG") return <MjpegFeed url={camera.streamUrl} compact={compact} name={camera.name} />;
  return <SimFeed camera={camera} compact={compact} />;
}

/* HLS stream — hls.js (native Safari HLS falls back to <video src>) */
function HlsFeed({ url, compact, name }: { url: string | null; compact: boolean; name: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || !url) return;
    setErr(null);
    let hls: any = null;
    (async () => {
      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = url;
      } else {
        const Hls = (await import("hls.js")).default;
        if (Hls.isSupported()) {
          hls = new Hls({ enableWorker: true });
          hls.loadSource(url);
          hls.attachMedia(video);
          hls.on(Hls.Events.ERROR, (_e: unknown, data: any) => {
            if (data?.fatal) setErr("Stream unavailable — check the camera URL or network");
          });
        } else {
          setErr("This browser cannot play HLS");
        }
      }
      video.play().catch(() => undefined);
    })();
    return () => { hls?.destroy?.(); };
  }, [url]);

  return (
    <FeedShell compact={compact} name={name} live>
      {url ? (
        err ? (
          <FeedError msg={err} />
        ) : (
          <video ref={ref} className="size-full object-cover" muted playsInline controls={false} autoPlay />
        )
      ) : (
        <FeedError msg="No stream URL configured" />
      )}
    </FeedShell>
  );
}

/* MJPEG — the IP camera serves a multipart JPEG stream; <img> renders it natively */
function MjpegFeed({ url, compact, name }: { url: string | null; compact: boolean; name: string }) {
  const [err, setErr] = useState<string | null>(null);
  return (
    <FeedShell compact={compact} name={name} live>
      {url ? (
        err ? (
          <FeedError msg={err} />
        ) : (
          <img src={url} alt={`${name} live feed`} className="size-full object-cover" onError={() => setErr("Camera feed unavailable — check the URL or network")} />
        )
      ) : (
        <FeedError msg="No stream URL configured" />
      )}
    </FeedShell>
  );
}

/* Simulated feed — a deterministic campus scene on canvas (demo wall) */
function SimFeed({ camera, compact }: { camera: Camera; compact: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // deterministic per-camera scene
    const seedBase = [...camera.name].reduce((h, ch) => (Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0), 0x811c9dc5);
    const rnd = (n: number) => ((Math.imul(seedBase ^ (n * 2654435761), 2246822519) >>> 0) % 1000) / 1000;

    const walkers = Array.from({ length: 7 }, (_, i) => ({
      x: rnd(i + 1),
      y: 0.55 + rnd(i + 9) * 0.35,
      speed: 0.00012 + rnd(i + 17) * 0.00028,
      dir: rnd(i + 23) > 0.5 ? 1 : -1,
      size: 2.5 + rnd(i + 31) * 2.5,
    }));
    const trees = Array.from({ length: 5 }, (_, i) => ({ x: 0.06 + rnd(i + 41) * 0.9, s: 14 + rnd(i + 47) * 22 }));
    const buildings = Array.from({ length: 3 }, (_, i) => ({ x: 0.08 + rnd(i + 53) * 0.75, w: 0.12 + rnd(i + 59) * 0.2, h: 0.1 + rnd(i + 61) * 0.16 }));

    let raf = 0;
    let alive = true;
    const draw = (t: number) => {
      if (!alive) return;
      const w = (canvas.width = canvas.clientWidth * (window.devicePixelRatio > 1 ? 1.5 : 1));
      const h = (canvas.height = canvas.clientHeight * (window.devicePixelRatio > 1 ? 1.5 : 1));
      const time = t / 1000;

      // sky → ground
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#1e2a3a");
      sky.addColorStop(0.62, "#2f4152");
      sky.addColorStop(0.63, "#22160f");
      sky.addColorStop(1, "#31241a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // structures
      for (const b of buildings) {
        ctx.fillStyle = "rgba(16,22,30,0.9)";
        ctx.fillRect(b.x * w, (0.63 - b.h) * h, b.w * w, b.h * h);
        ctx.fillStyle = "rgba(253,224,71,0.13)";
        for (let wy = 0; wy < 3; wy++) {
          for (let wx = 0; wx < 3; wx++) {
            if ((wx + wy + Math.floor(b.x * 10)) % 3 === 0)
              ctx.fillRect(b.x * w + (0.02 + wx * 0.03) * w, (0.63 - b.h + 0.02 + wy * 0.04) * h, 0.014 * w, 0.026 * h);
          }
        }
      }
      // trees
      for (const tr of trees) {
        ctx.fillStyle = "rgba(10,18,14,0.85)";
        ctx.beginPath();
        ctx.ellipse(tr.x * w, 0.64 * h, tr.s * (w / 480), tr.s * 1.35 * (w / 480), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // walkers
      for (const p of walkers) {
        const px = ((p.x + time * p.speed * p.dir * 60) % 1.2 + 1.2) % 1.2 - 0.1;
        ctx.fillStyle = "rgba(250,250,250,0.75)";
        ctx.beginPath();
        ctx.ellipse(px * w, p.y * h, p.size * (w / 480), p.size * 1.9 * (w / 480), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // scanline shimmer
      ctx.fillStyle = "rgba(255,255,255,0.016)";
      for (let y = (time * 40) % 6; y < h; y += 6) ctx.fillRect(0, y, w, 1);

      // vignette
      const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.95);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.5)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);

      // OSD — name + clock + REC
      ctx.font = `${Math.max(10, w / 42)}px ui-monospace, monospace`;
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fillText(camera.name.toUpperCase(), w * 0.03, h * 0.09);
      ctx.fillText(new Date().toLocaleString([], { dateStyle: "short", timeStyle: "medium" }), w * 0.03, h * 0.955);
      if (Math.floor(time * 1.4) % 2 === 0) {
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.arc(w * 0.94, h * 0.08, Math.max(3, w / 130), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.fillText("REC", w * 0.955, h * 0.09);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { alive = false; cancelAnimationFrame(raf); };
  }, [camera.name]);

  return (
    <FeedShell compact={compact} name={camera.name} live simulated>
      <canvas ref={canvasRef} className="size-full" aria-label={`${camera.name} simulated live feed`} />
    </FeedShell>
  );
}

/* shared feed chrome — label + live badge over the player */
function FeedShell({ compact, name, live, simulated, children }: { compact: boolean; name: string; live?: boolean; simulated?: boolean; children: React.ReactNode }) {
  return (
    <div className="relative size-full">
      {children}
      {/* bottom-right: the canvas OSD owns top-left (name) and the REC dot the
          top-right, so the badge stays clear of both */}
      <div className="pointer-events-none absolute bottom-2 right-2 flex items-center gap-1.5">
        {live && (
          <span className="rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-bold tracking-widest text-red-400">
            {simulated ? "SIMULATED" : "LIVE"}
          </span>
        )}
        {!compact && <span className="rounded bg-black/50 px-1.5 py-0.5 text-[10px] font-medium text-white/90">{name}</span>}
      </div>
    </div>
  );
}

function FeedError({ msg }: { msg: string }) {
  return (
    <div className="grid size-full place-items-center bg-slate-950 text-center">
      <div className="px-4">
        <Video className="mx-auto mb-2 size-7 text-slate-600" />
        <p className="text-xs text-slate-400">{msg}</p>
      </div>
    </div>
  );
}

/* ── add / edit camera dialog ── */
function CameraDialog({ initial, onClose, onSave, onDelete }: {
  initial: Camera | null;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>, isEdit: boolean) => void;
  onDelete: (id: string, name: string) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [zone, setZone] = useState(initial?.zone ?? "");
  const [streamType, setStreamType] = useState(initial?.streamType ?? "SIMULATED");
  const [streamUrl, setStreamUrl] = useState(initial?.streamUrl ?? "");
  const [active, setActive] = useState(initial?.active ?? true);
  const isEdit = !!initial;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit camera" : "Add a camera"}</DialogTitle>
          <DialogDescription>
            HLS (.m3u8) and MJPEG streams play in the browser. RTSP-only cameras need a transcode step first (go2rtc / mediamtx → HLS) — see the Help Center guide.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <FormGrid cols={2}>
            <div>
              <Label className="text-xs font-medium text-muted-foreground">Name<span className="ml-0.5 text-destructive">*</span></Label>
              <Input className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} placeholder="Main Gate" />
            </div>
            <div>
              <Label className="text-xs font-medium text-muted-foreground">Zone</Label>
              <Input className="mt-1.5" value={zone} onChange={(e) => setZone(e.target.value)} placeholder="Perimeter" />
            </div>
            <div>
              <Label className="text-xs font-medium text-muted-foreground">Stream type</Label>
              <Select value={streamType} onValueChange={setStreamType}>
                <SelectTrigger className="mt-1.5 min-h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="SIMULATED">Simulated (demo wall)</SelectItem>
                  <SelectItem value="HLS">HLS (.m3u8)</SelectItem>
                  <SelectItem value="MJPEG">MJPEG (IP camera)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="sm:col-span-2">
              <Label className="text-xs font-medium text-muted-foreground">
                Stream URL{streamType !== "SIMULATED" && <span className="ml-0.5 text-destructive">*</span>}
              </Label>
              <Input
                className="mt-1.5" value={streamUrl} onChange={(e) => setStreamUrl(e.target.value)}
                placeholder={streamType === "HLS" ? "https://nvr.local/cam1/index.m3u8" : "http://192.168.1.84:8080/video"}
                disabled={streamType === "SIMULATED"}
              />
              {streamType === "SIMULATED" && <p className="mt-1 text-xs text-muted-foreground">Simulated feeds render a live campus scene — perfect for evaluating the wall before hardware arrives.</p>}
            </div>
            <div className="sm:col-span-2">
              <div className="flex items-center gap-2">
                <Switch checked={active} onCheckedChange={setActive} id="cam-active" />
                <Label htmlFor="cam-active" className="text-sm font-normal text-muted-foreground">{active ? "On the wall" : "Hidden from the wall"}</Label>
              </div>
            </div>
          </FormGrid>
        </div>
        <DialogFooter className="flex-row flex-wrap gap-2">
          {isEdit && (
            <Button
              variant="outline" className="mr-auto min-h-9 text-destructive hover:text-destructive"
              onClick={() => { onDelete(initial!.id, initial!.name); onClose(); }}
            >
              <Trash2 className="size-4" /> Remove
            </Button>
          )}
          <Button variant="outline" onClick={onClose} className="min-h-9">Cancel</Button>
          <Button
            className="min-h-9"
            disabled={!name.trim() || (streamType !== "SIMULATED" && !streamUrl.trim())}
            onClick={() =>
              onSave(
                isEdit
                  ? { id: initial!.id, name: name.trim(), zone: zone.trim() || null, streamType, streamUrl: streamType === "SIMULATED" ? null : streamUrl.trim(), active }
                  : { name: name.trim(), zone: zone.trim() || null, streamType, streamUrl: streamType === "SIMULATED" ? null : streamUrl.trim() },
                isEdit,
              )
            }
          >
            {isEdit ? "Save changes" : "Add camera"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
