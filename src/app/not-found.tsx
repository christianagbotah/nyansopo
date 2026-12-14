import Link from "next/link";
import { Compass, Home, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

/* ── Production readiness · branded 404 ─────────────────────────────────
 * Replaces Next's default bare 404. Kept server-rendered and static so it
 * is cheap to serve and works even when the API is down.
 * ────────────────────────────────────────────────────────────────────── */

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm sm:p-8">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <Compass className="h-6 w-6 text-primary" aria-hidden />
        </span>
        <p className="mt-4 font-mono text-sm text-muted-foreground">404</p>
        <h1 className="mt-1 text-xl font-semibold">This path does not exist</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The page may have been moved, renamed, or it never existed. If you
          followed a link from inside Nyansapo, head back to the dashboard —
          your data is unaffected.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Button asChild className="w-full sm:w-auto">
            <Link href="/">
              <Home className="mr-2 h-4 w-4" aria-hidden />
              Dashboard
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="w-full sm:w-auto"
            onClick={undefined}
          >
            <a href="javascript:history.back()">
              <ArrowLeft className="mr-2 h-4 w-4" aria-hidden />
              Go back
            </a>
          </Button>
        </div>
      </div>
    </main>
  );
}
