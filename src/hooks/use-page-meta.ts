import { useEffect } from "react";
import type { PageMeta } from "@/data/seo";

/** Keeps document.title and the meta description in sync after client-side navigation. */
export function usePageMeta(meta: PageMeta) {
  useEffect(() => {
    document.title = meta.title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", meta.description);
  }, [meta]);
}
