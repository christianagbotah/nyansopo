"use client";

/* ── Production readiness · route-segment error boundary ────────────────
 * Catches unhandled render/data errors inside the app shell (layout and
 * nav stay mounted, only the failing segment swaps to this panel) so one
 * broken widget never blanks the whole school console.
 * global-error.tsx is the last-resort variant for root-layout failures.
 * ────────────────────────────────────────────────────────────────────── */

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function SegmentError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Server already logs the real cause; surface the digest for support.
    console.error("[nyansapo] segment error", error.digest ?? error.message);
  }, [error]);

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
              Something broke on this page
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              The rest of Nyansapo is still working. Retry this section first —
              if it keeps failing, note the reference below and contact support.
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
