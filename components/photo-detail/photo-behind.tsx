"use client";

import { usePhotoDetailContext } from "@/components/photo-detail/photo-detail-context";
import { PhotoDetailActions } from "@/components/photo-detail/photo-detail-actions";
import { serializeArchiveState } from "@/lib/archive/url";
import { defaultArchiveState } from "@/lib/archive/types";
import { getTechnicalData } from "@/lib/photo-detail/selectors";
import { archivePageHref } from "@/lib/routes";
import type { GalleryDictionary, PhotoDetailDictionary, SeriesDictionary } from "@/types/dictionary";
import Link from "next/link";
import type { ReactNode } from "react";

// Behind the Frame: what is known about the photograph, and only that. A fact
// that the archive does not hold has no row.
export function PhotoBehind({ dictionary, galleryDictionary, seriesDictionary, children }: {
  dictionary: PhotoDetailDictionary;
  galleryDictionary: GalleryDictionary;
  seriesDictionary: SeriesDictionary;
  /** The series the photograph belongs to. */
  children?: ReactNode;
}) {
  const { locale, current, seriesMembership } = usePhotoDetailContext();
  const rows: Array<[string, ReactNode]> = [
    [dictionary.category, (
      <Link key="category" href={`${archivePageHref(locale)}${serializeArchiveState({ ...defaultArchiveState, category: current.category })}`}>
        {galleryDictionary.categories[current.category]}
      </Link>
    )],
    [dictionary.year, current.year],
    // Only a series whose place is confirmed declares one.
    ...(seriesMembership?.location ? [[seriesDictionary.location, seriesMembership.location] as [string, ReactNode]] : []),
    [dictionary.publishedSize, `${current.width} × ${current.height} px`],
    ...getTechnicalData(current).map(({ key, value }) => [dictionary[key], value] as [string, ReactNode]),
  ];
  return (
    <div className="rv-behind">
      <h2 id="behind-title" tabIndex={-1} className="rv-behind__title">{dictionary.behind}</h2>
      <p className="rv-behind__story">{current.description}</p>
      <dl className="rv-behind__data">
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {children}
      <PhotoDetailActions dictionary={dictionary} imageHref={current.src} />
      <p className="rv-behind__keys">{dictionary.keyboardHelp}<br />{dictionary.zoomHelp}</p>
    </div>
  );
}
