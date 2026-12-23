"use client";

import { ArchiveItem } from "@/components/archive/archive-item";
import { useArchivePhotoMotion } from "@/hooks/use-archive-photo-motion";
import { composeArchive } from "@/lib/archive/composition";
import type { ArchivePhoto, ArchiveState } from "@/lib/archive/types";
import { archivePrintSizes } from "@/lib/images/sizes";
import type { GalleryDictionary, Locale } from "@/types/dictionary";
import { useMemo, useRef } from "react";

// The prints. `photos` is what is loaded; the composition is decided per batch
// in lib/archive/composition.ts, so it does not move when more are loaded.
export function ArchiveGrid({
  photos,
  locale,
  state,
  dictionary,
  collectionKey,
  sectionHash,
}: {
  photos: ArchivePhoto[];
  locale: Locale;
  state: ArchiveState;
  dictionary: GalleryDictionary;
  collectionKey: string;
  sectionHash?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const spreads = useMemo(() => composeArchive(photos), [photos]);
  useArchivePhotoMotion({
    scope: rootRef,
    collectionKey,
    visibleIds: photos.map((photo) => photo.id),
  });

  return (
    <div ref={rootRef} id="archive-results" className="rv-prints" tabIndex={-1}>
      {spreads.map((spread) => (
        <div
          key={spread.items[0]!.photo.id}
          className="rv-spread"
          data-spread={spread.variant}
          data-paired={spread.variant === "duo" && spread.items.every(({ photo }) => photo.width / photo.height < 1.2) ? "" : undefined}
        >
          {spread.items.map(({ photo, placement, index }) => (
            <ArchiveItem
              key={photo.id}
              photo={photo}
              placement={placement}
              sizes={archivePrintSizes(photo, placement, spread.items.map((item) => item.photo))}
              first={index === 0}
              locale={locale}
              state={state}
              dictionary={dictionary}
              sectionHash={sectionHash}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
