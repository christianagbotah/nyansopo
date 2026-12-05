"use client";
// Registers the service worker, tracks online/offline, flushes the sync queue,
// refreshes the offline data pack, and surfaces install/offline UI globally.
// wave 98: also flushes on tab-regain and on a gentle interval (mobile webviews
// and the Capacitor shells don't always fire `online` while backgrounded), and
// subscribes to the native Network/App plugins when running inside a shell.
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { flushQueue, warmPack } from "@/lib/api";
import { initNativeNetwork, initNativeResume, platformLabel } from "@/lib/native";
import { toast } from "@/hooks/use-toast";

export function PwaBootstrap() {
  const session = useStore((s) => s.session);
  const setOnline = useStore((s) => s.setOnline);
  const queue = useStore((s) => s.queue);

  useEffect(() => {
    setOnline(navigator.onLine);
    const announce = (res: Awaited<ReturnType<typeof flushQueue>> | null, online: boolean) => {
      if (!online) {
        toast({ title: "You are offline", description: "Keep working — attendance, payments, marks and enrolments queue, and the last-loaded rosters and sheets stay readable from the data pack." });
        return;
      }
      if (res && res.synced) toast({ title: `⟳ Synced ${res.synced} offline action${res.synced > 1 ? "s" : ""}`, description: "Network restored — your queue has been uploaded to the cloud." });
      else if (res && res.conflicts) toast({ title: `${res.conflicts} conflict(s) held for review`, description: "Newer server data exists — an administrator resolves them in the Sync Center." });
      else if (res && res.failed) toast({ title: `${res.failed} action(s) could not sync`, description: res.messages.join(" · "), variant: "destructive" });
      else toast({ title: "Back online", description: "Nyansapo is connected again." });
    };
    const onOnline = async () => {
      const wasOffline = !useStore.getState().online; // dedupe: shells fire both native + window events
      setOnline(true);
      const st = useStore.getState();
      const res = st.session && st.queue.length ? await flushQueue() : null;
      if (wasOffline) announce(res, true);
      // read-side sync (wave 40): writes went up — now bring the data back
      // down. Warming refreshes every packed section (attendance registers,
      // POS rosters, gradebook sheets) and journals a PULL entry, so the
      // device's offline pack is fresh for the next blackout. Silent: no toast.
      if (useStore.getState().session) warmPack().catch(() => {});
    };
    const onOffline = () => {
      const wasOnline = useStore.getState().online;
      setOnline(false);
      if (wasOnline) announce(null, false);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    // wave 98 — shells talk native: the Capacitor Network plugin fires where
    // browser events miss (backgrounded webviews). Its listener does the same
    // announce/flush/warm dance by invoking the same handlers.
    let unsubs: Array<() => void> = [];
    initNativeNetwork((connected) => (connected ? onOnline() : onOffline())).then((un) => { if (un) unsubs.push(un); });
    initNativeResume(() => {
      const st = useStore.getState();
      if (st.session && st.online && st.queue.length) flushQueue().catch(() => {});
      if (st.session && st.online) warmPack().catch(() => {});
    }).then((un) => { if (un) unsubs.push(un); });

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      unsubs.forEach((u) => { try { u(); } catch { /* ignore */ } });
    };
  }, [setOnline]);

  // register service worker (production builds only). In dev the SW's
  // /_next/static/ caching would serve STALE Turbopack chunks — filenames are
  // reused while their content changes on every edit, so an old chunk (e.g.
  // pre-currency-sweep "GH₵" text) hydrates against fresh SSR HTML and crashes
  // with a hydration mismatch. Through the https preview gateway the browser
  // is NOT on localhost, so dev must not rely on the SW's own IS_DEV guard:
  // we skip registration AND heal any SW an earlier visit left behind.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
      return;
    }
    navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
    if (window.caches) window.caches.keys().then((ks) => ks.forEach((k) => window.caches.delete(k))).catch(() => {});
  }, []);

  // try flushing on load if online with pending ops
  useEffect(() => {
    if (session && navigator.onLine && queue.length) flushQueue();
  }, [session]);

  // wave 98 — flush on tab regain + a gentle periodic retry. Mobile webviews
  // (and the Capacitor shells) often skip the `online` event while backgrounded;
  // visibilitychange + interval close that hole. Both are guarded: online,
  // signed-in, something to do, not already syncing — and automatic flushes
  // never touch held ops (poison protection), so nothing loops.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const st = useStore.getState();
      if (st.session && st.online && st.queue.length && !st.syncing) flushQueue().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisible);
    const t = setInterval(() => {
      const st = useStore.getState();
      if (st.session && st.online && st.queue.length && !st.syncing) flushQueue().catch(() => {});
    }, 90_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(t);
    };
  }, []);

  return null;
}
