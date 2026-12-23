import { PhotoTransitionLink } from "@/components/motion/photo-transition-link";
import type { ArchivePhoto } from "@/lib/archive/types";
import { getCursorTargetAttributes } from "@/lib/interactions/cursor-target";
import { getSeriesPhotoHref } from "@/lib/series/selectors";
import type { Locale } from "@/types/dictionary";
import Image from "next/image";
import type { CSSProperties } from "react";

export type ChapterContext = {
  locale: Locale;
  slug: string;
  positions: ReadonlyMap<number, number>;
  total: number;
};

const pad = (value: number) => String(value).padStart(2, "0");

// One photograph of a series: whole, in its own proportions, linked to its page
// and never larger than its source. `#series-photo-{id}` is the return anchor;
// the article itself is never transformed, so the anchor stays exact.
export function ChapterFrame({ photo, context, sizes, role, priority = false }: {
  photo: ArchivePhoto;
  context: ChapterContext;
  sizes: string;
  role?: "tall" | "small";
  priority?: boolean;
}) {
  const position = context.positions.get(photo.id) ?? 1;
  return (
    <article
      id={`series-photo-${photo.id}`}
      tabIndex={-1}
      data-series-photo
      data-series-index={position}
      data-role={role}
      className="rv-frame"
      style={{ "--r": photo.width / photo.height, "--w": `${photo.width}px` } as CSSProperties}
    >
      <PhotoTransitionLink
        photoId={photo.id}
        href={getSeriesPhotoHref(context.locale, photo.id, context.slug)}
        prefetch={false}
        className="rv-frame__link"
        data-press-feedback
        {...getCursorTargetAttributes({ type: "view", contrast: "dark" })}
      >
        <figure>
          <div className="rv-frame__media" data-chapter-media>
            <Image
              src={photo.src}
              alt={photo.alt || photo.description}
              fill
              priority={priority}
              fetchPriority={priority ? "high" : undefined}
              loading={priority ? undefined : "lazy"}
              sizes={sizes}
            />
          </div>
          <figcaption className="rv-frame__caption">
            <span className="rv-frame__place" aria-label={`${position} / ${context.total}`}>{pad(position)}</span>
            <h2 className="rv-frame__title">{photo.title}</h2>
          </figcaption>
        </figure>
      </PhotoTransitionLink>
      <p className="rv-frame__note">{photo.description}</p>
    </article>
  );
}
