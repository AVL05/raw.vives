"use client";

import { usePhotoDetailContext } from "@/components/photo-detail/photo-detail-context";
import { getSeriesHref, getSeriesPosition } from "@/lib/series/selectors";
import type { Locale, SeriesDictionary } from "@/types/dictionary";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

export function PhotoDetailSeries({ locale, dictionary }: { locale: Locale; dictionary: SeriesDictionary }) {
  const { current, seriesMembership } = usePhotoDetailContext();
  if (!seriesMembership) return null;
  const position = getSeriesPosition(seriesMembership, current.id);
  if (!position) return null;
  return (
    <Link href={getSeriesHref(locale, seriesMembership.slug)} className="rv-behind__series">
      <span>{dictionary.partOfSeries} · {position.current} / {position.total}</span>
      <strong>{seriesMembership.title}</strong>
      <ArrowRight aria-hidden="true" />
    </Link>
  );
}
