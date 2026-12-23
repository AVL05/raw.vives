import { ChapterFrame, type ChapterContext } from "@/components/series/chapter-frame";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import type { ArchivePhoto } from "@/lib/archive/types";
import { splitChapterTitle } from "@/lib/series/chapters";
import type { ChapterOpening as Opening, LocalizedPhotoSeries } from "@/lib/series/types";
import type { SeriesDictionary } from "@/types/dictionary";
import { Fragment } from "react";

const openingSizes: Record<Opening, string> = {
  projection: "(max-width: 899px) 100vw, 80vw",
  monument: "(max-width: 899px) 100vw, 78vw",
  encounter: "(max-width: 899px) 80vw, 40vw",
};

// Act I. The same three elements, title, photograph and page, stand in a
// different relation in each opening:
//   projection  the title comes out of the dark and crosses the night sky
//   monument    the photograph rests on a title as wide as the page
//   encounter   the title makes room for the photograph between its two words
export function ChapterOpening({ opening, series, cover, context, breadcrumbLabel, dictionary, light }: {
  opening: Opening;
  series: LocalizedPhotoSeries;
  cover: ArchivePhoto;
  context: ChapterContext;
  breadcrumbLabel: string;
  dictionary: SeriesDictionary;
  light: string;
}) {
  const lines = splitChapterTitle(series.title);
  return (
    <header className="rv-open" data-opening={opening} data-light={light}>
      <Breadcrumbs
        ariaLabel={breadcrumbLabel}
        items={[{ label: dictionary.indexTitle, href: `/${context.locale}/series` }, { label: series.title }]}
        className="rv-open__trail"
      />
      <div className="rv-open__stage">
        <h1 className="rv-open__title">
          {lines.map((line, index) => (
            <Fragment key={line}>
              {index > 0 ? " " : null}
              <span data-chapter-line>{line}</span>
            </Fragment>
          ))}
        </h1>
        <ChapterFrame photo={cover} context={context} sizes={openingSizes[opening]} priority />
      </div>
    </header>
  );
}

// Act II. The words that already belong to the series, and nothing else.
export function ChapterText({ series, dictionary }: { series: LocalizedPhotoSeries; dictionary: SeriesDictionary }) {
  return (
    <div className="rv-context">
      <p className="rv-context__text">{series.description}</p>
      <dl className="rv-context__data">
        {series.location ? <div><dt>{dictionary.location}</dt><dd>{series.location}</dd></div> : null}
        {series.period ? <div><dt>{dictionary.period}</dt><dd>{series.period}</dd></div> : null}
        <div><dt>{dictionary.photographs}</dt><dd>{series.photoIds.length}</dd></div>
      </dl>
    </div>
  );
}
