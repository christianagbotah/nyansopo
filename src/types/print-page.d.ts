import type { DetailedHTMLProps, HTMLAttributes } from "react";

/* ── <page> — the print-sheet container element carried over verbatim from
 * the legacy CodeIgniter bill/report templates (`.ci3-bill page { … }`):
 * a plain block element driven entirely by print CSS — @page sizes, page
 * margins, `@media screen { page { display: none } }`. React 19 keeps the
 * JSX intrinsic table on the react module's JSX namespace, hence the module
 * augmentation (no attributes beyond standard HTML + key). ───────────── */
declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      page: DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}
