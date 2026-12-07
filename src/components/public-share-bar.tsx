"use client";
/* Action bar for the public invoice statement (wave 105). Parents land here
   from a WhatsApp link on a budget phone — the three actions they actually
   need: forward it onward (WhatsApp chooser / wa.me fallback), print or save
   it as a PDF for records, and copy the link to resend. Nothing here leaks
   more than the page itself already shows (the cuid URL is the access
   token); the message text only restates the visible balance. */
import { useState, useSyncExternalStore } from "react";
import { Printer, MessageCircle, Link2, Check } from "lucide-react";

const subscribeNoop = () => () => {};

export function PublicShareBar({
  schoolName,
  studentName,
  invoiceNo,
  balanceLabel,
  settled,
}: {
  schoolName: string;
  studentName: string;
  invoiceNo: string;
  balanceLabel: string;
  settled: boolean;
}) {
  const [copied, setCopied] = useState(false);
  /* Web Share API: desktop Chrome without a share target and every SSR pass
     report false — the wa.me fallback covers them (lint-clean feature detect) */
  const canShare = useSyncExternalStore(
    subscribeNoop,
    () => typeof navigator !== "undefined" && !!navigator.share,
    () => false,
  );

  async function shareNative() {
    const url = window.location.href;
    const text = message();
    try {
      await navigator.share({ title: `${schoolName} — fees statement`, text, url });
    } catch {
      /* user dismissed the sheet — nothing to do */
    }
  }

  function message() {
    const ref = invoiceNo ? `invoice ${invoiceNo}, ` : "";
    const state = settled
      ? `statement — fully settled, medaase!`
      : `outstanding balance ${balanceLabel}`;
    return `${schoolName}: fees statement for ${studentName} — ${ref}${state}. View online: ${window.location.href}`;
  }

  function shareWhatsApp() {
    window.open(`https://wa.me/?text=${encodeURIComponent(message())}`, "_blank", "noopener,noreferrer");
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard denied (older WebView) — the link is already in the bar */
    }
  }

  const base =
    "inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-[13px] font-semibold text-neutral-700 shadow-sm transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-500 focus-visible:ring-offset-1 min-h-[44px]";

  return (
    <div className="no-print max-w-2xl mx-auto mt-4 flex flex-wrap items-center justify-center gap-2">
      <button type="button" onClick={() => window.print()} className={base} aria-label="Print or save this statement as a PDF">
        <Printer className="size-4" aria-hidden /> Print / Save PDF
      </button>
      {canShare ? (
        <button type="button" onClick={shareNative} className={base} aria-label="Share this statement">
          <MessageCircle className="size-4" aria-hidden /> Share…
        </button>
      ) : (
        <button type="button" onClick={shareWhatsApp} className={base} aria-label="Forward this statement on WhatsApp">
          <MessageCircle className="size-4" aria-hidden /> WhatsApp
        </button>
      )}
      <button type="button" onClick={copyLink} className={base} aria-label="Copy the link to this statement">
        {copied ? <Check className="size-4 text-emerald-600" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
        {copied ? "Link copied" : "Copy link"}
      </button>
    </div>
  );
}
