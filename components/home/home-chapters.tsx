import { ActHeader } from "@/components/home/act-header";
import { ActPhoto } from "@/components/home/act-photo";
import { seriesNumerals } from "@/components/series/series-reel";
import { Container } from "@/components/ui/layout";
import { getChapterComposition, type ChapterComposition } from "@/lib/home/acts";
import { homeExperienceConfig } from "@/lib/home/experience";
import type { NarrativePhoto } from "@/lib/home/selectors";
import { getCursorTargetAttributes } from "@/lib/interactions/cursor-target";
import { getSeriesHref } from "@/lib/series/selectors";
import type { LocalizedPhotoSeries } from "@/lib/series/types";
import type { HomeDictionary, Locale } from "@/types/dictionary";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";

export type HomeChapterEntry = {
  series: LocalizedPhotoSeries;
  frames: NarrativePhoto[];
};

const ratio = (photo: NarrativePhoto) => ({ "--r": photo.width / photo.height }) as CSSProperties;
/** Frames of the intimate row share one height, so the width follows the proportion. */
const rowSizes = (photo: NarrativePhoto) => {
  const r = photo.width / photo.height;
  return `(width < 900px) ${Math.ceil(53 * r)}vw, min(${Math.ceil(30 * r)}vw, ${Math.ceil(432 * r)}px)`;
};

// Act IV · The Chapters. The published series as chapters of one story, each
// with its own composition instead of one card repeated three times:
//   strip     title on the left, the cover large, the other frames in a row
//   mosaic    a wide cover with verticals stepping down beside it
//   intimate  a centred title over small frames, at the scale of the subject
// Each chapter is one link to its series page (stretched over the whole
// chapter); the photographs are decorative because the link names the series.
// A composition shows up to its own capacity of frames; the series page keeps
// them all.
export function HomeChapters({
  entries,
  home,
  locale,
}: {
  entries: HomeChapterEntry[];
  home: HomeDictionary;
  locale: Locale;
}) {
  return (
    <section
      id="series"
      aria-labelledby="chapters-title"
      className="rv-act rv-chaps"
      data-act="chapters"
      data-act-index="4"
    >
      <Container>
        <ActHeader
          index={3}
          label={home.acts.chapters.label}
          title={home.acts.chapters.title}
          headingId="chapters-title"
          description={home.acts.chapters.description}
          action={
            <Link href={`/${locale}/series`} className="rv-editorial-link">
              {home.series.cta}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          }
        />

        <ol className="rv-chaps__list">
          {entries.map(({ series, frames }, index) => {
            const composition = getChapterComposition(series.id, index);
            return (
              <li key={series.id} className="rv-chap" data-composition={composition} data-chapter={index + 1}>
                <ChapterBody
                  series={series}
                  frames={frames}
                  composition={composition}
                  index={index}
                  home={home}
                  locale={locale}
                />
              </li>
            );
          })}
        </ol>
      </Container>
    </section>
  );
}

function ChapterBody({ series, frames, composition, index, home, locale }: {
  series: LocalizedPhotoSeries;
  frames: NarrativePhoto[];
  composition: ChapterComposition;
  index: number;
  home: HomeDictionary;
  locale: Locale;
}) {
  const cover = frames.find((frame) => frame.id === series.coverPhotoId) ?? frames[0];
  const rest = frames.filter((frame) => frame !== cover);
  const count = series.photoIds.length;
  const prefetch = index === 0 ? homeExperienceConfig.prefetch.featuredSeries : homeExperienceConfig.prefetch.secondarySeries;

  const text = (
    <div className="rv-chap__text">
      <span aria-hidden="true" className="rv-chap__numeral"><span className="rv-mask"><span data-numeral={seriesNumerals[index] ?? index + 1} /></span></span>
      <h3 className="rv-chap__title">
        <Link
          href={getSeriesHref(locale, series.slug)}
          // `true` asks for a full RSC prefetch, which a static export cannot serve.
          prefetch={prefetch ? undefined : false}
          className="rv-chap__link"
          data-press-feedback
          {...getCursorTargetAttributes({ type: "explore", contrast: "dark" })}
          aria-label={`${series.title}, ${count} ${home.series.photographs}`}
        >
          <span className="rv-mask"><span>{series.title}</span></span>
        </Link>
      </h3>
      <p className="rv-slate">
        {series.location ? <><span>{series.location}</span><span aria-hidden="true" className="rv-slate__rule" /></> : null}
        {series.period ? <><span>{series.period}</span><span aria-hidden="true" className="rv-slate__rule" /></> : null}
        <span>{String(count).padStart(2, "0")} {home.series.photographs}</span>
      </p>
      <p className="rv-chap__desc">{series.description}</p>
      <span aria-hidden="true" className="rv-chap__cue">{home.acts.chapters.open}<ArrowRight className="size-4" /></span>
    </div>
  );

  const frame = (photo: NarrativePhoto | undefined, slot: string, sizes: string, wipe = false) =>
    photo ? (
      <div key={photo.id} className={`rv-chap__frame rv-chap__frame--${slot}`} style={ratio(photo)}>
        <ActPhoto photo={photo} decorative sizes={sizes}>
          {wipe ? <span aria-hidden="true" className="rv-matte rv-matte--wipe" /> : null}
        </ActPhoto>
      </div>
    ) : null;

  if (composition === "mosaic") {
    return (
      <>
        {frame(cover, "cover", "(width < 900px) 92vw, min(62vw, 893px)")}
        {frame(rest[0], "a", "(width < 900px) 53vw, min(30vw, 432px)")}
        {text}
        {frame(rest[1], "b", "(width < 900px) 46vw, min(24vw, 346px)")}
        {frame(rest[2], "c", "(width < 900px) 46vw, min(24vw, 346px)")}
      </>
    );
  }

  if (composition === "intimate") {
    return (
      <>
        {text}
        <div className="rv-chap__row">
          {[cover, ...rest].slice(0, 3).map((photo, slot) => frame(photo, String(slot + 1), rowSizes(photo)))}
        </div>
      </>
    );
  }

  return (
    <>
      {text}
      <div className="rv-chap__stage">
        {frame(cover, "cover", "(width < 900px) 92vw, min(58vw, 835px)", true)}
        <div className="rv-chap__row">
          {rest.slice(0, 4).map((photo) => (
            <div key={photo.id} className="rv-chap__thumb" style={ratio(photo)}>
              <ActPhoto photo={photo} decorative sizes="(width < 900px) 26vw, min(15vw, 216px)" />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
