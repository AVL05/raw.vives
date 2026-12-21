"use client";

import { readPhotoReturn } from "@/lib/archive/context";
import { getPhotoHref } from "@/lib/photos";
import type { Locale } from "@/types/dictionary";
import { useEffect } from "react";

// Lands a visitor on the act named by the URL hash and, when they come back
// from a photograph opened on the home, puts them on that photograph again
// with focus. The acts are server-rendered with reserved image boxes, so the
// layout is final by the time this runs; the hash target is aligned once.
export function HomeReturnRestore({ locale }: { locale: Locale }) {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    const target = id ? document.getElementById(id) : null;
    if (!target) return;

    const frame = window.requestAnimationFrame(() => {
      target.scrollIntoView({ block: "start", behavior: "instant" });
      const saved = readPhotoReturn(locale);
      if (saved?.returnHref !== `/${locale}#${id}`) return;
      const link = target.querySelector<HTMLAnchorElement>(`a[href="${getPhotoHref(locale, saved.photoId)}"]`);
      if (!link) return;
      link.scrollIntoView({ block: "center", behavior: "instant" });
      link.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [locale]);

  return null;
}
