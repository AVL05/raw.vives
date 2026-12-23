import type { Locale } from "@/types/dictionary";

// Apart from lib/photos/index.ts because client components need it, and that
// module brings the whole catalogue with it.

// Canonical photo href. Numeric today to preserve existing URLs; a later
// phase can switch the default to slug without changing call sites.
export function getPhotoHref(locale: Locale | string, id: number): string {
  return `/${locale}/photo/${id}`;
}
