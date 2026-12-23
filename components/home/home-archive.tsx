import { ActHeader, padAct } from "@/components/home/act-header";
import { ActPhoto } from "@/components/home/act-photo";
import { HomePhotoLink } from "@/components/home/home-photo-link";
import { Container } from "@/components/ui/layout";
import { defaultArchiveState } from "@/lib/archive/types";
import { serializeArchiveState } from "@/lib/archive/url";
import { homeTableSizes } from "@/lib/images/sizes";
import type { HomeActsData } from "@/lib/home/acts";
import type { ArchiveSummary } from "@/lib/home/selectors";
import { archivePageHref } from "@/lib/routes";
import type { GalleryDictionary, HomeDictionary, Locale } from "@/types/dictionary";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";

// Act V · The Archive. An invitation, not a copy: a light table with a
// representative selection of the catalogue (every category present, none of
// the photographs already shown in the acts above) and the way into the full
// instrument on /archive. Frames keep their proportions; the number under each
// is its place on the table, and the title appears on hover or focus.
export function HomeArchive({
  data,
  summary,
  home,
  gallery,
  locale,
}: {
  data: HomeActsData["archive"];
  summary: ArchiveSummary;
  home: HomeDictionary;
  gallery: GalleryDictionary;
  locale: Locale;
}) {
  const shown = data.photos.length;
  const count = home.acts.archive.count.replace("{shown}", String(shown)).replace("{total}", String(data.total));

  return (
    <section
      id="gallery"
      aria-labelledby="archive-title"
      className="rv-act rv-arch"
      data-act="archive"
      data-act-index="5"
    >
      <Container>
        <ActHeader
          index={4}
          label={home.acts.archive.label}
          title={home.acts.archive.title}
          headingId="archive-title"
          description={home.manifesto.archiveNote}
        />

        <div className="rv-arch__bar">
          <p className="rv-slate">
            <span>{count}</span><span aria-hidden="true" className="rv-slate__rule" /><span>{summary.startYear}–{summary.endYear}</span>
          </p>
          <nav aria-label={gallery.categoriesLabel} className="rv-arch__cats">
            {summary.categories.map(({ category, count: total }) => (
              <Link
                key={category}
                href={`${archivePageHref(locale)}${serializeArchiveState({ ...defaultArchiveState, category })}`}
                prefetch={false}
                className="rv-arch__cat"
              >
                {gallery.categories[category]}<span>{padAct(total)}</span>
              </Link>
            ))}
          </nav>
        </div>

        <p className="rv-sheet-readout rv-arch__caption" aria-hidden="true">{gallery.contactSheet}</p>

        <div className="rv-arch__stage">
        <ol className="rv-strip rv-strip--sheet rv-arch__table">
          {data.photos.map((photo, index) => (
            <li key={photo.id} className="rv-strip__item" style={{ "--r": photo.width / photo.height, "--w": `${photo.width}px` } as CSSProperties}>
              <HomePhotoLink
                locale={locale}
                photoId={photo.id}
                returnAnchor="gallery"
                label={`${padAct(index + 1)}. ${photo.title}, ${gallery.categories[photo.category]}, ${photo.year}`}
                className="rv-sheet-frame group"
              >
                <ActPhoto photo={photo} sizes={homeTableSizes(photo)} />
                <span aria-hidden="true" className="rv-sheet-frame__number">{padAct(index + 1)}</span>
                <span aria-hidden="true" className="rv-sheet-frame__cap">{photo.title}</span>
              </HomePhotoLink>
            </li>
          ))}
        </ol>
        <span aria-hidden="true" className="rv-arch__light" />
        </div>

        <div className="rv-arch__cta">
          <Link href={archivePageHref(locale)} className="rv-editorial-link">
            {home.archive.cta}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </Container>
    </section>
  );
}
