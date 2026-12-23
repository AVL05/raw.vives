"use client";

import { readPhotoReturn } from "@/lib/archive/context";
import { getPhotoHref } from "@/lib/photos/href";
import { decodeHash } from "@/lib/url-hash";
import type { Locale } from "@/types/dictionary";
import { useEffect } from "react";

/** Key in history.state of the home entry that was left towards a photograph. */
const DEPARTURE = "rawVivesDeparture";

type Departure = { href: string; index: number; keyboard: boolean };

const linksTo = (href: string) => [...document.querySelectorAll<HTMLAnchorElement>(`main a[href="${href}"]`)];

/** Lands on the act named by the hash and, coming from its photograph, on it. */
function alignOnAct(locale: Locale, id: string, target: HTMLElement) {
  target.scrollIntoView({ block: "start", behavior: "instant" });
  const saved = readPhotoReturn(locale);
  if (saved?.returnHref !== `/${locale}#${id}`) return;
  // The photograph last seen may not hang here: then, the nearest one before it.
  const link = [saved.photoId, ...[...(saved.visited ?? [])].reverse()]
    .map((id) => target.querySelector<HTMLAnchorElement>(`a[href="${getPhotoHref(locale, id)}"]`))
    .find(Boolean);
  if (!link) return;
  link.scrollIntoView({ block: "center", behavior: "instant" });
  link.focus({ preventScroll: true });
}

/**
 * Back and forward bring this same history entry, mark included. The browser
 * already restores the scroll, so only the focus is missing; it is given once,
 * without moving the page and never over something already focused.
 */
function refocusDeparture() {
  const { [DEPARTURE]: departure, ...state } = (window.history.state ?? {}) as Record<string, unknown>;
  if (!departure) return;
  window.history.replaceState(state, "");
  if (document.activeElement && document.activeElement !== document.body) return;
  const { href, index, keyboard } = departure as Departure;
  // focusVisible: no ring after a click or a tap, where the browser allows it.
  linksTo(href)[index]?.focus({ preventScroll: true, focusVisible: keyboard } as FocusOptions);
}

// Lands a visitor on the act named by the URL hash and, when they come back
// from a photograph opened on the home, puts them on that photograph again
// with focus. The acts are server-rendered with reserved image boxes, so the
// layout is final by the time this runs; the hash target is aligned once.
export function HomeReturnRestore({ locale }: { locale: Locale }) {
  useEffect(() => {
    /** Marks the entry being left, whichever link to a photograph is used. */
    const remember = (event: MouseEvent) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element).closest<HTMLAnchorElement>(`main a[href^="/${locale}/photo/"]`);
      if (!link) return;
      const href = link.getAttribute("href")!;
      const departure: Departure = { href, index: linksTo(href).indexOf(link), keyboard: link.matches(":focus-visible") };
      window.history.replaceState({ ...window.history.state, [DEPARTURE]: departure }, "");
    };
    // A page revived from the back/forward cache does not mount again.
    const revived = (event: PageTransitionEvent) => {
      if (event.persisted) refocusDeparture();
    };
    // Capture: before the link's own handler leaves the page.
    document.addEventListener("click", remember, true);
    window.addEventListener("pageshow", revived);

    // A malformed fragment names no act: the page is left as the browser put it.
    const id = decodeHash(window.location.hash);
    const target = id ? document.getElementById(id) : null;
    const frame = window.requestAnimationFrame(() => {
      if (id && target) alignOnAct(locale, id, target);
      refocusDeparture();
    });
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("click", remember, true);
      window.removeEventListener("pageshow", revived);
    };
  }, [locale]);

  return null;
}
