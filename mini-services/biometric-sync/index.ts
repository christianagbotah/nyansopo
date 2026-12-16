/* ─────────────────────────────────────────────────────────────────────────
 * Nyansapo Campus Bridge — biometric-sync (wave 136)
 * Port 3010 · independent Bun mini-service
 *
 * The school's link between biometric hardware and the cloud:
 *
 *   ┌────────────┐   ZK protocol    ┌─────────────┐   HTTP + ingest key
 *   │ ZKTeco     │◄──── TCP/UDP ───│   this      │────► /api/biometric/ingest
 *   │ terminals  │     :4370       │   bridge    │      (main app, port 3000)
 *   └────────────┘                 └─────────────┘▲
 *                                                 │ GET /api/biometric/poll
 *                                     every POLL_SECONDS (device work list)
 *
 * 1. SCHEDULER — every POLL_SECONDS the bridge asks the main app which
 *    devices are active (x-service-key), pulls new punches off each
 *    terminal and pushes them to the ingest API with the device key.
 * 2. CONSOLE RELAY — the admin console's "Test connection" and "Sync now"
 *    call this service's /test and /sync directly (server-to-server).
 * 3. SIMULATOR — devices registered in SIMULATED mode generate
 *    deterministic punches (same seed → same timestamps) so schools can
 *    trial the whole flow — including re-sync idempotency — before the
 *    first real terminal is mounted on the wall.
 *
 * Real-device support is zklib (ZK wire protocol, TCP or UDP 4370) — the
 * same protocol family as ZKTeco iClock/SpeedFace/K40 terminals.
 * ──────────────────────────────────────────────────────────────────────── */

import ZKLib from "zklib";

const PORT = 3010;
const MAIN_APP_URL = (process.env.MAIN_APP_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const SERVICE_KEY = process.env.BIOMETRIC_SERVICE_KEY ?? "";
const POLL_SECONDS = Math.max(15, Number(process.env.POLL_SECONDS ?? 45));
const ZK_TIMEOUT_MS = Math.max(2000, Number(process.env.ZK_TIMEOUT_MS ?? 8000));
const ZK_TRANSPORT: "udp" | "tcp" = process.env.ZK_TRANSPORT === "tcp" ? "tcp" : "udp";

const startedAt = Date.now();
let polls = 0;
let lastPollAt: number | null = null;
let lastPollError: string | null = null;
let polling = false;

const log = (msg: string) => console.log(`[biometric-sync ${new Date().toISOString().slice(11, 19)}] ${msg}`);

/* ── ZK terminal client (zklib, callback API → promises) ─────────────── */

type ZkAttendance = { uid: number; id: number; state: number; timestamp: Date };
type ZkUser = { uid: number; name?: string; role?: number; cardno?: number; userid?: string };

function withZk<T>(host: string, port: number, fn: (zk: ZKLib) => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const zk = new (ZKLib as any)({
      ip: host,
      port,
      inport: 52000 + Math.floor(Math.random() * 2000),
      timeout: ZK_TIMEOUT_MS,
      connectionType: ZK_TRANSPORT,
      attendanceParser: "legacy",
    }) as ZKLib;
    zk.connect((err?: Error) => {
      if (err) return reject(new Error(`terminal unreachable (${host}:${port} ${ZK_TRANSPORT}) — ${err.message}`));
      fn(zk).then(
        (result) => zk.disconnect(() => resolve(result)),
        (e) => {
          try { zk.disconnect(() => undefined); } catch { /* already closed */ }
          reject(e instanceof Error ? e : new Error(String(e)));
        },
      );
    });
  });
}

const callZk = <T>(zk: ZKLib, method: keyof ZKLib): Promise<T> =>
  new Promise<T>((resolve, reject) =>
    (zk as any)[method]((err: Error | null, data: T) => (err ? reject(err) : resolve(data))),
  );

/** ZKTeco verify-state code → our vocabulary. */
function verifyOf(state: number): string {
  if (state === 1) return "FINGER";
  if (state === 2) return "CARD";
  if (state === 15) return "FACE";
  if (state === 0 || state === 3) return "PIN";
  return "UNKNOWN";
}

/** Pull attendance logs off a real terminal, filtered to `since`. */
async function pullReal(host: string, port: number, since: Date | null): Promise<{ punches: { uid: string; at: string; verify: string }[]; serial: string | null; userCount: number | null }> {
  return withZk(host, port, async (zk) => {
    const logs = await callZk<ZkAttendance[]>(zk, "getAttendance");
    let serial: string | null = null;
    let userCount: number | null = null;
    try { serial = String(await callZk<string>(zk, "getSerialNumber")).trim(); } catch { /* some firmwares refuse — non-fatal */ }
    try { const users = await callZk<ZkUser[]>(zk, "getUsers"); userCount = Array.isArray(users) ? users.length : null; } catch { /* non-fatal */ }

    const punches = (logs ?? [])
      .map((a) => ({ uid: String(a.uid), at: a.timestamp, verify: verifyOf(a.state) }))
      .filter((p) => !!p.uid && !isNaN(p.at.getTime()) && (!since || p.at > since))
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .map((p) => ({ uid: p.uid, at: p.at.toISOString(), verify: p.verify }));

    return { punches, serial, userCount };
  });
}

/* ── simulator — deterministic punches for trial runs ─────────────────── */

function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Deterministic campus day: each enrolled user arrives between 06:20 and
 * 07:58 (85% of staff — punctual), a straggler 08:05–08:45 (10%), 5% no
 * show; 75% of arrivals clock out 15:30–16:45. Same seed → same timestamps,
 * so a re-sync feeds the same punchKeys and dedupes instead of duplicating.
 */
function simulatePunches(users: string[], since: Date | null, now: Date): { punches: { uid: string; at: string; verify: string }[]; serial: string; userCount: number } {
  const out: { uid: string; at: string; verify: string }[] = [];
  for (let dayOffset = -2; dayOffset <= 0; dayOffset++) {
    const day = new Date(now.getTime() + dayOffset * 86_400_000);
    if (day.getUTCDay() === 0 || day.getUTCDay() === 6) continue; // weekends — campus closed
    const dayKey = day.toISOString().slice(0, 10);
    for (const uid of users) {
      const s1 = hash32(`${uid}:${dayKey}:in`);
      const roll = s1 % 100;
      if (roll >= 95) continue; // absent
      const late = roll >= 85;
      const minutes = late ? 485 + (s1 % 40) : 380 + (s1 % 98); // 06:20–07:57 / 08:05–08:44
      const inAt = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), Math.floor(minutes / 60), minutes % 60, 0));
      if (inAt <= now && (!since || inAt > since)) out.push({ uid, at: inAt.toISOString(), verify: "FINGER" });

      const s2 = hash32(`${uid}:${dayKey}:out`);
      if (s2 % 100 < 75) {
        const outMin = 930 + (s2 % 76); // 15:30–16:45
        const outAt = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), Math.floor(outMin / 60), outMin % 60, 0));
        if (outAt <= now && (!since || outAt > since)) out.push({ uid, at: outAt.toISOString(), verify: "FINGER" });
      }
    }
  }
  out.sort((a, b) => a.at.localeCompare(b.at));
  return { punches: out, serial: `SIM-${hash32(users.join(",")).toString(16).toUpperCase()}`, userCount: users.length };
}

/* ── the scheduler — bridge work loop ─────────────────────────────────── */

async function pollCycle(): Promise<void> {
  if (polling) return;
  if (!SERVICE_KEY) return; // unconfigured — the console can still use /test & /sync directly
  polling = true;
  try {
    const res = await fetch(`${MAIN_APP_URL}/api/biometric/poll`, { headers: { "x-service-key": SERVICE_KEY } });
    if (res.status !== 200) { lastPollError = `poll HTTP ${res.status}`; return; }
    const body = await res.json() as { devices: { id: string; name: string; mode: string; host: string | null; port: number; ingestKey: string; since: string | null; users: string[] }[] };
    lastPollError = null;
    polls++;
    lastPollAt = Date.now();
    for (const d of body.devices ?? []) {
      let punches: { uid: string; at: string; verify: string }[] = [];
      try {
        if (d.mode === "SIMULATED") {
          punches = simulatePunches(d.users ?? [], d.since ? new Date(d.since) : null, new Date()).punches;
        } else if (d.host) {
          punches = (await pullReal(d.host, d.port, d.since ? new Date(d.since) : null)).punches;
        }
      } catch (e: any) {
        log(`pull failed for "${d.name}" (${d.host}): ${e?.message ?? e}`);
        continue; // device stays on its last known status; console "Test" surfaces the error
      }
      if (!punches.length) continue;
      try {
        const r = await fetch(`${MAIN_APP_URL}/api/biometric/ingest`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-ingest-key": d.ingestKey },
          body: JSON.stringify({ punches }),
        });
        const j = await r.json().catch(() => ({} as any));
        if (!r.ok) log(`ingest rejected for "${d.name}": HTTP ${r.status} ${j?.error ?? ""}`);
        else if (j.imported) log(`"${d.name}": imported ${j.imported} punch(es)`);
      } catch (e: any) {
        log(`ingest unreachable for "${d.name}": ${e?.message ?? e}`);
      }
    }
  } catch (e: any) {
    lastPollError = e?.message ?? String(e);
  } finally {
    polling = false;
  }
}

setInterval(pollCycle, POLL_SECONDS * 1000);
pollCycle(); // first cycle at boot

/* ── HTTP surface for the admin console (server-to-server) ────────────── */

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

Bun.serve({
  port: PORT,
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);

    if (req.method === "GET" && url.pathname === "/health") {
      return json({
        ok: true,
        service: "biometric-sync",
        port: PORT,
        uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
        transport: ZK_TRANSPORT,
        pollSeconds: POLL_SECONDS,
        mainApp: MAIN_APP_URL,
        scheduler: SERVICE_KEY ? "on" : "off (BIOMETRIC_SERVICE_KEY unset)",
        polls, lastPollAt, lastPollError,
      });
    }

    if (req.method === "POST" && (url.pathname === "/test" || url.pathname === "/sync")) {
      let body: any;
      try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
      const device = body?.device ?? {};
      const users: string[] = Array.isArray(body?.users) ? body.users.map(String) : [];
      const since: Date | null = body?.since ? new Date(body.since) : null;
      const isSim = String(device.mode ?? "").toUpperCase() === "SIMULATED";

      // connectivity test — a handshake against the terminal (or the simulator)
      if (url.pathname === "/test") {
        if (isSim) return json({ ok: true, simulated: true, serial: `SIM-${Math.abs(hash32(String(device.name ?? "sim"))).toString(16).toUpperCase()}`, userCount: users.length });
        if (!device.host) return json({ error: "No host configured" }, 400);
        try {
          const r = await pullReal(String(device.host), Number(device.port ?? 4370), null);
          return json({ ok: true, simulated: false, serial: r.serial, userCount: r.userCount });
        } catch (e: any) {
          return json({ error: e?.message ?? String(e) }, 502);
        }
      }

      // sync — pull new punches (device.lastPunchAt filters what's new)
      if (isSim) {
        const sim = simulatePunches(users, since, new Date());
        return json({ ok: true, simulated: true, punches: sim.punches });
      }
      if (!device.host) return json({ error: "No host configured" }, 400);
      try {
        const r = await pullReal(String(device.host), Number(device.port ?? 4370), since);
        return json({ ok: true, simulated: false, punches: r.punches, serial: r.serial, userCount: r.userCount });
      } catch (e: any) {
        return json({ error: e?.message ?? String(e) }, 502);
      }
    }

    return json({ error: "Not found" }, 404);
  },
});

log(`campus bridge up on :${PORT} — transport=${ZK_TRANSPORT} poll=${POLL_SECONDS}s main=${MAIN_APP_URL} scheduler=${SERVICE_KEY ? "on" : "OFF (no service key)"}`);
