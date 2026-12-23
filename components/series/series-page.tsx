import { ChapterClosing, NextChapter } from "@/components/series/chapter-closing";
import { ChapterMotion } from "@/components/series/chapter-motion";
import { ChapterOpening, ChapterText } from "@/components/series/chapter-opening";
import { ChapterScene } from "@/components/series/chapter-scene";
import { SeriesDevelopmentTools } from "@/components/series/series-development-tools";
import { SeriesProgress } from "@/components/series/series-progress";
import { SeriesReturnFocus } from "@/components/series/series-return-focus";
import type { ArchivePhoto } from "@/lib/archive/types";
import { DEFAULT_LIGHT, getChapterOpening } from "@/lib/series/chapters";
import { getLocalizedSeries, getNextSeries, resolveSeriesCover } from "@/lib/series/selectors";
import type { PhotoSeries } from "@/lib/series/types";
import type { Locale, SeriesDictionary } from "@/types/dictionary";
import type { CSSProperties } from "react";

const openingLight = (series: PhotoSeries) => series.blocks[0]?.light ?? DEFAULT_LIGHT;

// Beyond the Frame · The Chapters. Opening, context, sequence, closing and next
// chapter: shared parts, composed by lib/series/chapters.ts for each series.
export function SeriesPage({ locale, dictionary, rawSeries, photos, breadcrumbLabel }: {
  locale: Locale;
  dictionary: SeriesDictionary;
  rawSeries: PhotoSeries;
  photos: readonly ArchivePhoto[];
  breadcrumbLabel: string;
}) {
  const series = getLocalizedSeries(rawSeries, locale);
  const byId = new Map(photos.map((photo) => [photo.id, photo]));
  const cover = resolveSeriesCover(rawSeries, photos);
  if (!cover) return null;

  const context = {
    locale,
    slug: series.slug,
    positions: new Map(series.photoIds.map((id, index) => [id, index + 1])),
    total: series.photoIds.length,
  };
  // The cover opens the series; whatever is left of each block is a scene.
  const scenes = rawSeries.blocks
    .map((block) => ({
      light: block.light ?? DEFAULT_LIGHT,
      photos: block.photoIds.flatMap((id) => (id !== cover.id && byId.has(id) ? [byId.get(id)!] : [])),
    }))
    .filter((scene) => scene.photos.length);
  const next = getNextSeries(series.id);
  const nextCover = next ? resolveSeriesCover(next, photos) : null;
  const light = openingLight(rawSeries);

  return (
    <main id="main-content" tabIndex={-1} className="rv-chapter" data-chapter={series.id} style={{ "--light": light } as CSSProperties}>
      <SeriesReturnFocus />
      <SeriesDevelopmentTools />
      <ChapterMotion />
      <SeriesProgress total={context.total} />
      <ChapterOpening
        opening={getChapterOpening(rawSeries, cover)}
        series={series}
        cover={cover}
        context={context}
        breadcrumbLabel={breadcrumbLabel}
        dictionary={dictionary}
        light={light}
      />
      <ChapterText series={series} dictionary={dictionary} />
      {scenes.map((scene, index) => (
        <ChapterScene key={scene.photos[0].id} photos={scene.photos} index={index} light={scene.light} context={context}>
          {index === scenes.length - 1 ? <ChapterClosing locale={locale} dictionary={dictionary} /> : null}
        </ChapterScene>
      ))}
      {next && nextCover ? (
        <NextChapter locale={locale} dictionary={dictionary} series={getLocalizedSeries(next, locale)} cover={nextCover} light={openingLight(next)} />
      ) : null}
    </main>
  );
}
