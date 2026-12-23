import type { ArchivePhoto } from "@/lib/archive/types";
import { getCursorTargetAttributes } from "@/lib/interactions/cursor-target";
import { archivePageHref } from "@/lib/routes";
import { getSeriesHref } from "@/lib/series/selectors";
import type { LocalizedPhotoSeries } from "@/lib/series/types";
import type { Locale, SeriesDictionary } from "@/types/dictionary";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";

// Act IV. Stands beside the last photograph, or under it.
export function ChapterClosing({ locale, dictionary }: { locale: Locale; dictionary: SeriesDictionary }) {
  return (
    <div className="rv-ending">
      <h2 className="rv-ending__title">{dictionary.closingTitle}</h2>
      <div className="rv-ending__links">
        <Link href={archivePageHref(locale)} className="rv-editorial-link">{dictionary.exploreArchive}</Link>
        <Link href={`/${locale}/series`} className="rv-editorial-link">{dictionary.backToIndex}</Link>
      </div>
    </div>
  );
}

// Act V. The next series, already under its own light: one link.
export function NextChapter({ locale, dictionary, series, cover, light }: {
  locale: Locale;
  dictionary: SeriesDictionary;
  series: LocalizedPhotoSeries;
  cover: ArchivePhoto;
  light: string;
}) {
  return (
    <section className="rv-next" data-light={light} aria-labelledby="next-series-title">
      <Link
        href={getSeriesHref(locale, series.slug)}
        prefetch={false}
        className="rv-next__link"
        data-press-feedback
        {...getCursorTargetAttributes({ type: "explore", contrast: "dark" })}
      >
        <div className="rv-next__text">
          <p className="rv-next__label">{dictionary.nextSeries}</p>
          <h2 id="next-series-title" className="rv-next__title">{series.title}</h2>
          <span aria-hidden="true" className="rv-next__cue">{dictionary.openSeries}<ArrowRight className="size-4" /></span>
        </div>
        <div className="rv-next__media" data-chapter-media style={{ "--r": cover.width / cover.height, "--w": `${cover.width}px` } as CSSProperties}>
          <Image src={cover.src} alt="" fill sizes="(max-width: 899px) 100vw, 45vw" />
        </div>
      </Link>
    </section>
  );
}
