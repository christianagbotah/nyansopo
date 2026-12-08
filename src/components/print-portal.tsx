"use client";
/* ── Print Portal Orchestrator ──────────────────────────────────────────
   Wave 105 — the print engine that makes every document print correctly.

   WHY: receipts, report cards and statements live inside Radix dialogs
   (fixed-position overlays with scroll clamps). The old CSS-only approach
   (body * { visibility:hidden } + .print-area { position:absolute; inset:0 })
   clipped sheets to one viewport — headers cut off, values amputated, 90%
   blank pages — and printed the public /invoice + /statement routes blank
   (they have no .print-area at all, so EVERYTHING was hidden).

   HOW: on beforeprint we physically MOVE the active print-areas into a
   body-level portal root. Printed from there they are plain static flow:
   no fixed ancestor, no scroll clamp, no dialog overlay — multi-page A4
   runs, thermal rolls and A5 sheets all paginate exactly like paper.
   Everything else on the page is display:none'd via body.print-portal-active
   (see globals.css), and the theme is forced light for the duration (paper
   is always white — dark-mode ink would wash out). afterprint puts every
   node back exactly where it came from.

   Scope resolution: when dialogs/sheets are open we print only the topmost
   one that contains a .print-area (a receipt dialog stacked over a day-close
   dialog prints just the receipt). With no dialog open, the visible page
   print-areas print (profile cards, registers, ledgers). Hidden
   .print-only-root sheets (reminder-letter runs) are always collected from
   the active scope. If nothing qualifies the portal stays empty and the
   browser prints the page as-is — which is exactly what the public
   invoice/statement routes need. */
import { useEffect } from "react";

type MovedNode = {
  node: HTMLElement;
  parent: HTMLElement;
  next: Node | null;
};

export function PrintPortal() {
  useEffect(() => {
    const portalRoot = document.createElement("div");
    portalRoot.className = "print-portal-root";
    portalRoot.setAttribute("data-print-portal", "");
    portalRoot.setAttribute("aria-hidden", "true");
    document.body.appendChild(portalRoot);

    const moved: MovedNode[] = [];
    let wasDark = false;
    let active = false;

    const isVisible = (el: HTMLElement) => el.getClientRects().length > 0;

    /** the topmost open dialog/sheet that actually contains a print-area */
    const resolveScope = (): ParentNode => {
      const overlays = Array.from(
        document.querySelectorAll<HTMLElement>(
          '[data-slot="dialog-content"][data-state="open"], ' +
          '[data-slot="alert-dialog-content"][data-state="open"], ' +
          '[data-slot="sheet-content"][data-state="open"]'
        )
      );
      for (let i = overlays.length - 1; i >= 0; i--) {
        if (overlays[i].querySelector(".print-area")) return overlays[i];
      }
      return document;
    };

    const collect = (): HTMLElement[] => {
      const scope = resolveScope();
      const areas = Array.from(scope.querySelectorAll<HTMLElement>(".print-area"));
      /* visible areas print; hidden print-only-roots (screen-less sheets like
         reminder-letter runs) print too — visibility check would drop them */
      const picked = areas.filter((a) => isVisible(a) || a.classList.contains("print-only-root"));
      if (picked.length) return picked;
      /* no print-area in the active scope: fall back to any hidden
         print-only-root in the document (defensive — reminder runs) */
      return Array.from(document.querySelectorAll<HTMLElement>(".print-area.print-only-root"));
    };

    const beforePrint = () => {
      if (active) return; // idempotent (Chrome fires beforeprint per print)
      const picked = collect();
      if (!picked.length) return; // plain page print (public routes, etc.)
      active = true;
      /* paper is always light: drop .dark so dark: utilities resolve to the
         light palette for the moved sheets; restored in afterprint */
      wasDark = document.documentElement.classList.contains("dark");
      if (wasDark) document.documentElement.classList.remove("dark");
      for (const node of picked) {
        if (node.contains(portalRoot)) continue; // safety: never move self-host
        moved.push({ node, parent: node.parentElement as HTMLElement, next: node.nextSibling });
        portalRoot.appendChild(node); // DOM order preserved → sheet order kept
      }
      if (portalRoot.childNodes.length) document.body.classList.add("print-portal-active");
    };

    const afterPrint = () => {
      if (!active) return;
      active = false;
      document.body.classList.remove("print-portal-active");
      /* restore in reverse so each node lands back before its former next
         sibling (exact original position) */
      for (let i = moved.length - 1; i >= 0; i--) {
        const { node, parent, next } = moved[i];
        try { parent.insertBefore(node, next); } catch { parent.appendChild(node); }
      }
      moved.length = 0;
      if (wasDark) document.documentElement.classList.add("dark");
    };

    window.addEventListener("beforeprint", beforePrint);
    window.addEventListener("afterprint", afterPrint);
    /* backstop: if a browser skips afterprint (older WebViews), any focus
     * back on the page after the dialog closes restores the DOM */
    window.addEventListener("focus", afterPrint);
    /* matchMedia backstop for engines that only signal media changes */
    const mq = window.matchMedia("print");
    const onMq = (e: MediaQueryListEvent) => (e.matches ? beforePrint() : afterPrint());
    mq.addEventListener("change", onMq);

    return () => {
      window.removeEventListener("beforeprint", beforePrint);
      window.removeEventListener("afterprint", afterPrint);
      window.removeEventListener("focus", afterPrint);
      mq.removeEventListener("change", onMq);
      afterPrint(); // never leave moved nodes behind on unmount
      portalRoot.remove();
    };
  }, []);

  return null;
}
