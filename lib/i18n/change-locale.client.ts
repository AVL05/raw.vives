import { carryPhotoVisit } from "@/lib/archive/context";
import { saveLocalePreference } from "@/lib/i18n/locale-cookie.client";
import type { Locale } from "@/types/dictionary";

/** Every language link: remembers the choice and, on a photograph, the way back. */
export function changeLocale(from: Locale, to: Locale) {
  saveLocalePreference(to);
  const photoId = Number(/\/photo\/(\d+)/.exec(window.location.pathname)?.[1]);
  if (photoId && from !== to) carryPhotoVisit(from, to, photoId);
}
