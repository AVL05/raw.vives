import { homeCuration } from "@/lib/home/curation";
import type { Locale } from "@/types/dictionary";

// Cards shown when a link is shared. They carry no localized copy, so one file
// serves both languages. Drawn by scripts/build-share-cards.ts.
export const shareCardSize = { width: 1200, height: 630 } as const;

function shareCard(name: string, alt: string) {
  return { url: `/og/${name}.jpg`, ...shareCardSize, type: "image/jpeg", alt };
}

const alts = {
  es: { home: "Cordillera al anochecer, fotografía de Alex Vicente", archive: "Seis fotografías del archivo de Alex Vicente", series: "Portadas de las series fotográficas de Alex Vicente" },
  en: { home: "Mountain range at dusk, photograph by Alex Vicente", archive: "Six photographs from Alex Vicente's archive", series: "Covers of Alex Vicente's photographic series" },
} satisfies Record<Locale, Record<string, string>>;

export const photoShareCard = (id: number, alt: string) => shareCard(`photo-${id}`, alt);
export const seriesShareCard = (slug: string, alt: string) => shareCard(`series-${slug}`, alt);
/** The home opens on this photograph, so it shares that photograph's card. */
export const homeShareCard = (locale: Locale) => photoShareCard(homeCuration.heroPhotoId, alts[locale].home);
export const archiveShareCard = (locale: Locale) => shareCard("archive", alts[locale].archive);
export const seriesIndexShareCard = (locale: Locale) => shareCard("series", alts[locale].series);
