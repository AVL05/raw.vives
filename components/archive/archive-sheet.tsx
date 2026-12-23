"use client";

import { rememberArchiveVisit } from "@/components/archive/archive-item";
import type { ArchivePhoto, ArchiveState } from "@/lib/archive/types";
import { serializeArchiveState } from "@/lib/archive/url";
import { archiveTableSizes } from "@/lib/images/sizes";
import type { GalleryDictionary, Locale } from "@/types/dictionary";
import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, type KeyboardEvent, memo, useMemo, useState } from "react";

export const padPlace = (photo: Pick<ArchivePhoto, "curatedIndex">) => String(photo.curatedIndex + 1).padStart(2, "0");

const Frame = memo(function Frame({
  photo,
  href,
  label,
  lit,
  tabIndex,
}: {
  photo: ArchivePhoto;
  href: string;
  label: string;
  lit: boolean;
  tabIndex: number;
}) {
  return (
    <li
      className="rv-table__frame"
      data-lit={lit}
      style={{ "--r": photo.width / photo.height } as CSSProperties}
    >
      <Link
        href={href}
        prefetch={false}
        data-sheet-photo={photo.id}
        tabIndex={lit ? tabIndex : -1}
        aria-hidden={lit ? undefined : true}
        aria-label={label}
      >
        <Image
          src={photo.src}
          alt=""
          width={photo.width}
          height={photo.height}
          sizes={archiveTableSizes(photo)}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
          placeholder={photo.blurDataURL ? "blur" : "empty"}
          blurDataURL={photo.blurDataURL}
        />
      </Link>
    </li>
  );
});

// The light table: the whole collection at a glance, always in catalogue
// order. A filter does not remove frames, it switches their light off, so the
// visitor sees where the matching photographs live. The prints come below.
export function ArchiveSheet({
  photos,
  matches,
  state,
  locale,
  dictionary,
  hydrated,
  sectionHash,
}: {
  photos: readonly ArchivePhoto[];
  matches: readonly ArchivePhoto[];
  state: ArchiveState;
  locale: Locale;
  dictionary: GalleryDictionary;
  hydrated: boolean;
  sectionHash: string;
}) {
  const [inspected, setInspected] = useState<number | null>(null);
  const [current, setCurrent] = useState<number | null>(null);
  const lit = useMemo(() => new Set(matches.map((photo) => photo.id)), [matches]);
  const search = serializeArchiveState(state);
  const describe = (photo: ArchivePhoto) => `${photo.title}, ${dictionary.categories[photo.category]}, ${photo.year}`;
  const shown = photos.find((photo) => photo.id === inspected && lit.has(photo.id));
  // One tab stop for the table once the arrows work; every link without them.
  const stop = current !== null && lit.has(current) ? current : photos.find((photo) => lit.has(photo.id))?.id;

  const photoOf = (target: EventTarget) => {
    const id = (target as HTMLElement).closest<HTMLElement>("[data-sheet-photo]")?.dataset.sheetPhoto;
    return photos.find((photo) => String(photo.id) === id);
  };

  const move = (event: KeyboardEvent<HTMLElement>) => {
    const links = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-lit="true"] a')];
    const at = links.indexOf(event.target as HTMLElement);
    if (at < 0) return;
    const next = {
      ArrowRight: at + 1,
      ArrowDown: at + 1,
      ArrowLeft: at - 1,
      ArrowUp: at - 1,
      Home: 0,
      End: links.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    links[Math.min(links.length - 1, Math.max(0, next))]?.focus();
  };

  return (
    <div className="rv-table" role="group" aria-label={dictionary.contactSheet} aria-describedby="archive-sheet-hint">
      <p id="archive-sheet-hint" className="sr-only">{dictionary.sheetHint}</p>
      <div className="rv-table__slide">
        <ol
          className="rv-table__frames"
          style={{
            "--ratios": matches.reduce((sum, photo) => sum + photo.width / photo.height, 0),
            "--lit": matches.length,
          } as CSSProperties}
          onKeyDown={move}
          onFocus={(event) => {
            const photo = photoOf(event.target);
            if (!photo) return;
            setInspected(photo.id);
            setCurrent(photo.id);
          }}
          onPointerOver={(event) => {
            if (event.pointerType === "mouse") setInspected(photoOf(event.target)?.id ?? null);
          }}
          onPointerLeave={() => setInspected(null)}
          onBlur={() => setInspected(null)}
          onClick={(event) => {
            const photo = photoOf(event.target);
            if (!photo || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            rememberArchiveVisit({ photoId: photo.id, locale, state, sectionHash, origin: "sheet" });
          }}
        >
          {photos.map((photo) => (
            <Frame
              key={photo.id}
              photo={photo}
              href={`/${locale}/photo/${photo.id}${search}`}
              label={describe(photo)}
              lit={lit.has(photo.id)}
              tabIndex={!hydrated || photo.id === stop ? 0 : -1}
            />
          ))}
        </ol>
      </div>
      <p className="rv-table__readout" aria-hidden="true">
        {shown ? (
          <>
            <span>{padPlace(shown)}</span>
            <span className="rv-table__title">{shown.title}</span>
            <span>{dictionary.categories[shown.category]}</span>
            <span>{shown.year}</span>
          </>
        ) : (
          <span>{dictionary.contactSheet}</span>
        )}
      </p>
    </div>
  );
}
