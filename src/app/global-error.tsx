"use client";

/* ── Production readiness · last-resort error boundary ──────────────────
 * Fires when the ROOT LAYOUT itself throws (fonts, providers, shell).
 * It must render its own <html>/<body> because the app shell is gone.
 * ────────────────────────────────────────────────────────────────────── */

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[nyansapo] global error", error.digest ?? error.message);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#131009",
          color: "#f5f2ea",
          fontFamily:
            "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          padding: "1.5rem",
        }}
      >
        <main
          style={{
            maxWidth: 26 * 16,
            width: "100%",
            border: "1px solid rgba(245,242,234,0.14)",
            borderRadius: 16,
            padding: "2rem",
          }}
          role="alert"
        >
          <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
            <span
              style={{
                flexShrink: 0,
                width: 40,
                height: 40,
                borderRadius: 9999,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "rgba(220,38,38,0.16)",
              }}
              aria-hidden
            >
              <AlertTriangle size={20} color="#ef4444" />
            </span>
            <div>
              <h1 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>
                Nyansapo could not load
              </h1>
              <p
                style={{
                  margin: "8px 0 0",
                  fontSize: 14,
                  opacity: 0.72,
                  lineHeight: 1.5,
                }}
              >
                A critical error stopped the application shell. Retry after a
                moment; if it persists, quote the reference below when reaching
                support.
              </p>
            </div>
          </div>

          {error.digest ? (
            <p
              style={{
                marginTop: 16,
                fontFamily: "ui-monospace, monospace",
                fontSize: 12,
                opacity: 0.6,
                wordBreak: "break-all",
                background: "rgba(245,242,234,0.06)",
                borderRadius: 8,
                padding: "8px 12px",
              }}
            >
              reference: {error.digest}
            </p>
          ) : null}

          <button
            onClick={reset}
            style={{
              marginTop: 24,
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              background: "#0e5f3f",
              color: "#fff",
              border: "none",
              borderRadius: 10,
              padding: "10px 18px",
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <RefreshCw size={16} aria-hidden />
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
