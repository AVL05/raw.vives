import type { ArchiveState } from "@/lib/archive/types";
import type { Locale } from "@/types/dictionary";

export type ArchiveNavigationContext = {
  locale: Locale;
  photoId: number;
  archiveHref: string;
  scrollY: number;
  state: ArchiveState;
  savedAt: number;
  /** Opened from the light table instead of from its print. */
  origin?: "sheet";
  /** The photograph the archive was left by, once the visitor has moved on to others. */
  openedId?: number;
  /** Already restored: it only counts again if the visitor returns to a photograph. */
  spent?: boolean;
};

const MAX_CONTEXT_AGE = 1000 * 60 * 60 * 6;

export function getArchiveContextKey(locale: Locale) {
  return `raw-vives:archive-context:${locale}`;
}

export function saveArchiveContext(context: ArchiveNavigationContext) {
  try {
    window.sessionStorage.setItem(
      getArchiveContextKey(context.locale),
      JSON.stringify(context),
    );
  } catch {
    // The URL and native history remain the functional fallback.
  }
}

export type PhotoReturnContext = {
  locale: Locale;
  photoId: number;
  returnHref: string;
  scrollY: number;
  savedAt: number;
  /** Photographs seen since the origin, the first being the one it was left by. */
  visited?: number[];
};

const PHOTO_RETURN_PREFIX = "raw-vives:photo-return";

// Lightweight "back to origin" for photo pages: every gallery-like entry
// (home sections, /archive, series teasers) stores where the visit started.
// Series context (?series=) still wins; direct visits fall back to /archive.
export function savePhotoReturn(context: PhotoReturnContext) {
  try {
    window.sessionStorage.setItem(
      `${PHOTO_RETURN_PREFIX}:${context.locale}`,
      JSON.stringify(context),
    );
  } catch {
    // Native history remains the functional fallback.
  }
}

export function readPhotoReturn(locale: Locale, photoId?: number): PhotoReturnContext | null {
  try {
    const raw = window.sessionStorage.getItem(`${PHOTO_RETURN_PREFIX}:${locale}`);
    if (!raw) return null;
    const context = JSON.parse(raw) as PhotoReturnContext;
    if (
      context.locale !== locale ||
      !Number.isInteger(context.photoId) || context.photoId <= 0 ||
      (photoId !== undefined && context.photoId !== photoId && !context.visited?.includes(photoId)) ||
      typeof context.returnHref !== "string" ||
      !Number.isFinite(context.savedAt) ||
      Date.now() - context.savedAt > MAX_CONTEXT_AGE
    ) {
      return null;
    }
    return context;
  } catch {
    return null;
  }
}

/**
 * The visitor is on another photograph without having gone back to the origin:
 * by the viewer, a related work or the browser's history. Both contexts follow,
 * so any way back leads to the same place and to the photograph last seen.
 */
export function movePhotoVisit(locale: Locale, photoId: number, returnHref: string) {
  const saved = readPhotoReturn(locale);
  const seen = saved?.returnHref === returnHref ? saved.visited ?? [saved.photoId] : [];
  savePhotoReturn({
    locale,
    photoId,
    returnHref,
    scrollY: saved?.scrollY ?? 0,
    savedAt: Date.now(),
    visited: seen.includes(photoId) ? seen : [...seen, photoId],
  });
  const archive = readArchiveContext(locale);
  if (archive?.archiveHref !== returnHref) return;
  const moved = archive.photoId !== photoId ? { photoId, openedId: archive.openedId ?? archive.photoId } : {};
  saveArchiveContext({ ...archive, ...moved, spent: false, savedAt: Date.now() });
}

/** Changing language on a photograph keeps the way back, in the new language. */
export function carryPhotoVisit(from: Locale, to: Locale, photoId: number) {
  // Always a path of this site under its language: only the prefix changes.
  const translate = (href: string) => href.replace(new RegExp(`^/${from}(?=[/?#]|$)`), `/${to}`);
  const saved = readPhotoReturn(from, photoId);
  if (!saved) return;
  savePhotoReturn({ ...saved, photoId, locale: to, returnHref: translate(saved.returnHref) });
  const archive = readArchiveContext(from);
  if (archive?.archiveHref !== saved.returnHref) return;
  saveArchiveContext({ ...archive, locale: to, archiveHref: translate(archive.archiveHref) });
}

export function resolvePhotoReturnHref({
  seriesHref,
  storedHref,
  fallbackHref,
}: {
  seriesHref: string | null;
  storedHref: string | null;
  fallbackHref: string;
}): string {
  return seriesHref ?? storedHref ?? fallbackHref;
}

export function readArchiveContext(
  locale: Locale,
  photoId?: number,
): ArchiveNavigationContext | null {
  try {
    const raw = window.sessionStorage.getItem(getArchiveContextKey(locale));
    if (!raw) return null;
    const context = JSON.parse(raw) as ArchiveNavigationContext;
    if (
      context.locale !== locale ||
      (photoId !== undefined && context.photoId !== photoId) ||
      Date.now() - context.savedAt > MAX_CONTEXT_AGE
    ) {
      return null;
    }
    return context;
  } catch {
    return null;
  }
}
