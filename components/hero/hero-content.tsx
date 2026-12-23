import type { HeroDictionary, Locale } from "@/types/dictionary";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import Link from "next/link";

// The wordmark is the page heading. Its letters are decorative (aria-hidden)
// and the accessible name carries the author, so assistive technology reads
// "raw.vives, Fotografías de Alex Vicente" once.
export function HeroWordmark({ dictionary }: { dictionary: HeroDictionary }) {
  return (
    <h1 id="hero-title" className="rv-sig__word" data-hero-word>
      <span aria-hidden="true" className="rv-sig__word-line">raw.</span>
      <span aria-hidden="true" className="rv-sig__word-line">vives</span>
      <span className="sr-only">{dictionary.title}. {dictionary.byline}</span>
    </h1>
  );
}

// Positioning, museum label of the photograph and the ways into the site.
// Product copy is the existing dictionary copy; nothing here is new text.
export function HeroCaption({
  dictionary,
  locale,
  photoId,
  photoTitle,
  photoYear,
}: {
  dictionary: HeroDictionary;
  locale: Locale;
  photoId: number;
  photoTitle: string;
  photoYear: string;
}) {
  return (
    <div className="rv-sig__copy">
      <div className="rv-sig__copy-in rv-container">
        <div className="rv-sig__statement" data-hero-title-line>
          <p className="rv-sig__tagline">{dictionary.titleLineOne} {dictionary.titleLineTwo}</p>
          <p className="rv-slate mt-2">{dictionary.eyebrow}</p>
        </div>
        <div className="rv-sig__actions">
          <Link
            href={`/${locale}/photo/${photoId}`}
            className="rv-slate rv-sig__label"
            aria-label={`${dictionary.openPhoto}: ${String(photoId).padStart(2, "0")}, ${photoTitle}, ${photoYear}`}
          >
            {String(photoId).padStart(2, "0")} · {photoTitle} · {photoYear}
          </Link>
          <div className="rv-sig__links">
            <Link href={`/${locale}/archive`} className="rv-editorial-link">{dictionary.cta}<ArrowUpRight aria-hidden="true" className="size-4" /></Link>
            <Link href="#selected-work" className="rv-editorial-link max-md:hidden">{dictionary.scroll}<ArrowDown aria-hidden="true" className="size-4" /></Link>
          </div>
        </div>
      </div>
    </div>
  );
}
