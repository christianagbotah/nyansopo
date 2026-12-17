"use client";

/* ── Production readiness · route-segment error boundary ────────────────
 * Catches unhandled render/data errors inside the app shell (layout and
 * nav stay mounted, only the failing segment swaps to this panel) so one
 * broken widget never blanks the whole school console.
 * global-error.tsx is the last-resort variant for root-layout failures.
 *
 * 2026-12-17 incident follow-up: an open tab that survives a dev-server
 * restart (safety-net typecheck revive, OOM kill + watchdog restart, or a
 * production deploy) keeps fetching lazy chunks from the OLD manifest — the
 * next next/dynamic import then throws "Failed to load chunk …", which is
 * not a code bug and always heals on reload. The boundary now auto-reloads
 * once for that error class (session-guarded, max one per 5 min so a real
 * failure never loops), and the copy only mentions the support reference
 * when a digest actually exists (client-side errors have none — "note the
 * reference below" with nothing below misled the 00:09 reporter).
 * ────────────────────────────────────────────────────────────────────── */

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";

const CHUNK_RELOAD_KEY = "nyansapo:chunk-reload-at";
const CHUNK_RELOAD_COOLDOWN_MS = 5 * 60 * 1000;

/** Stale-manifest lazy-load failures (Turbopack + webpack phrasings). */
function isChunkLoadFailure(message?: string): boolean {
  if (!message) return false;
  return /Failed to load chunk|Loading chunk \d+ failed|Loading CSS chunk \d+ failed|Importing a module script failed/i.test(message);
}

export default function SegmentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const chunkFailure = isChunkLoadFailure(error.message);

  useEffect(() => {
    // Server already logs the real cause; surface the digest for support.
    console.error("[nyansapo] segment error", error.digest ?? error.message);
    if (!chunkFailure) return;
    // one self-heal per cooldown — a stale tab reloads itself clean, a
    // genuinely broken view never reload-loops
    try {
      const last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? 0);
      if (Date.now() - last < CHUNK_RELOAD_COOLDOWN_MS) return;
      sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
      window.location.reload();
    } catch {
      /* private-browsing sessionStorage — fall through to the manual panel */
    }
  }, [error, chunkFailure]);

  return (
    <div
      role="alert"
      className="flex min-h-[60vh] items-center justify-center px-4 py-10"
    >
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="flex items-start gap-4">
          <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10">
            <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold leading-snug">
              {chunkFailure ? "Nyansapo just refreshed itself" : "Something broke on this page"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {chunkFailure ? (
                <>
                  A new version was deployed while this page was open. It is
                  reloading automatically — if it doesn’t come back in a few
                  seconds, use Try again.
                </>
              ) : (
                <>
                  The rest of Nyansapo is still working. Retry this section first
                  {error.digest ? " — if it keeps failing, note the reference below and contact support." : " — if it keeps failing, contact support."}
                </>
              )}
            </p>
          </div>
        </div>

        {error.digest ? (
          <p className="mt-4 break-all rounded-md bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">
            reference: {error.digest}
          </p>
        ) : null}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Button onClick={reset} className="w-full sm:w-auto">
            <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
            Try again
          </Button>
          <Button asChild variant="outline" className="w-full sm:w-auto">
            <Link href="/">
              <Home className="mr-2 h-4 w-4" aria-hidden />
              Back to dashboard
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
