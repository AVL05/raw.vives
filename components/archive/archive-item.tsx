"use client";

import { PhotoTransitionLink } from "@/components/motion/photo-transition-link";
import type { ArchivePlacement } from "@/lib/archive/composition";
import { saveArchiveContext, savePhotoReturn } from "@/lib/archive/context";
import type { ArchivePhoto, ArchiveState } from "@/lib/archive/types";
import { serializeArchiveState } from "@/lib/archive/url";
import { homeExperienceConfig } from "@/lib/home/experience";
import { getCursorTargetAttributes } from "@/lib/interactions/cursor-target";
import { getLocalizedSeries, getSeriesForPhoto } from "@/lib/series/selectors";
import type { GalleryDictionary, Locale } from "@/types/dictionary";
import Image from "next/image";
import { type CSSProperties, useState } from "react";

const fallbackImage = "/photos/optimized/800/1.webp";

const sizesByVariant = {
  lead: "(max-width: 767px) 100vw, 92vw",
  duo: "(max-width: 767px) 92vw, 54vw",
  strip: "(max-width: 767px) 92vw, 32vw",
  solo: "(max-width: 767px) 92vw, 46vw",
} as const;

/** Where the visit started, so the photograph can bring the visitor back. */
export function rememberArchiveVisit({
  photoId,
  locale,
  state,
  sectionHash,
  origin,
}: {
  photoId: number;
  locale: Locale;
  state: ArchiveState;
  sectionHash: string;
  origin?: "sheet";
}) {
  const archiveHref = `${window.location.pathname}${window.location.search}${sectionHash}`;
  const visit = { locale, photoId, scrollY: window.scrollY, savedAt: Date.now() };
  saveArchiveContext({ ...visit, archiveHref, state, origin });
  savePhotoReturn({ ...visit, returnHref: archiveHref });
}

export function ArchiveItem({
  photo,
  placement,
  locale,
  state,
  dictionary,
  sectionHash = "#gallery",
}: {
  photo: ArchivePhoto;
  placement: ArchivePlacement;
  locale: Locale;
  state: ArchiveState;
  dictionary: GalleryDictionary;
  sectionHash?: string;
}) {
  const [source, setSource] = useState(photo.src);
  const [imageFailed, setImageFailed] = useState(false);
  const rawSeries = getSeriesForPhoto(photo.id);
  const series = rawSeries ? getLocalizedSeries(rawSeries, locale) : null;
  const href = `/${locale}/photo/${photo.id}${serializeArchiveState(state)}`;

  return (
    <article
      id={`archive-photo-${photo.id}`}
      className="rv-print"
      style={{
        "--r": photo.width / photo.height,
        "--w": `${photo.width}px`,
        "--start": placement.start,
        "--span": placement.span,
      } as CSSProperties}
      data-archive-item
      data-photo-id={photo.id}
      data-drop={placement.drop || undefined}
      data-side={placement.start > 4 ? "end" : "start"}
    >
      <PhotoTransitionLink
        photoId={photo.id}
        href={href}
        prefetch={homeExperienceConfig.prefetch.archiveItems}
        onBeforeNavigate={() => rememberArchiveVisit({ photoId: photo.id, locale, state, sectionHash })}
        className="rv-print__link"
        data-press-feedback
        {...getCursorTargetAttributes({ type: "view", contrast: "dark" })}
        aria-label={`${photo.title}, ${dictionary.categories[photo.category]}, ${photo.year}`}
      >
        <figure>
          <div className="rv-print__media">
            {!imageFailed ? (
              <Image
                src={source}
                alt={photo.alt || photo.description || photo.title}
                fill
                loading="lazy"
                decoding="async"
                sizes={sizesByVariant[placement.variant]}
                placeholder={photo.blurDataURL && source === photo.src ? "blur" : undefined}
                blurDataURL={photo.blurDataURL}
                onError={() => {
                  if (source !== fallbackImage) setSource(fallbackImage);
                  else setImageFailed(true);
                }}
              />
            ) : (
              <span className="rv-meta">{dictionary.imageError}</span>
            )}
          </div>
          <figcaption className="rv-print__caption">
            <span className="rv-print__place">{String(photo.curatedIndex + 1).padStart(2, "0")}</span>
            <h3 className="rv-print__title">{photo.title}</h3>
            <p className="rv-print__meta">
              <span>{dictionary.categories[photo.category]}</span>
              <span aria-hidden="true">·</span>
              <span>{photo.year}</span>
            </p>
            {series ? <p className="rv-print__meta">{dictionary.seriesLabel}: {series.title}</p> : null}
          </figcaption>
        </figure>
      </PhotoTransitionLink>
    </article>
  );
}
