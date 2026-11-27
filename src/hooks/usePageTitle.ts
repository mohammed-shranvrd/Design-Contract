import { useEffect } from "react";

/** Set a readable per-page document title: «صفحه — قرارداد طراحی». */
export function usePageTitle(page?: string) {
  useEffect(() => {
    document.title = page ? `${page} — قرارداد طراحی` : "قرارداد طراحی";
  }, [page]);
}
