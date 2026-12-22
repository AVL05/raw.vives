"use client";

import { useEffect } from "react";
import { decodeHash } from "@/lib/url-hash";

export function SeriesReturnFocus() {
  useEffect(() => {
    // Looked up by id: the fragment is visitor input, never a CSS selector.
    const id = decodeHash(window.location.hash);
    if (id?.startsWith("series-photo-")) document.getElementById(id)?.focus({ preventScroll: true });
  }, []);
  return null;
}
