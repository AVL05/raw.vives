import {
  ARCHIVE_DEFAULT_PAGE_SIZE,
  ARCHIVE_PAGE_SIZE,
  type ArchiveItemVariant,
} from "@/lib/archive/types";

/**
 * Editorial composition of the archive: consecutive photographs are grouped in
 * spreads whose scale comes from the photographs themselves (proportion and
 * real resolution), never from hand-picked ids. The order is not touched, and
 * nothing is cropped or shown larger than its source.
 *
 * - lead   one landscape with enough resolution to take the whole table;
 * - duo    two photographs at different scales, one hanging lower;
 * - strip  three or four small sources at one shared height;
 * - solo   one photograph with empty space and its caption beside it.
 *
 * Any number of photographs works. Each loaded batch is composed on its own,
 * so loading more never rearranges what is already on screen.
 */
type Measured = { width: number; height: number };

/** One place on the twelve-column table. Strips share the row instead. */
export type ArchivePlacement = {
  variant: ArchiveItemVariant;
  start: number;
  span: number;
  /** Hangs lower than its neighbour. */
  drop: boolean;
};

export type ArchiveSpread<T extends Measured> = {
  variant: ArchiveItemVariant;
  items: Array<{ photo: T; index: number; placement: ArchivePlacement }>;
};

const LEAD_MIN_WIDTH = 1800;
const SMALL_MAX_WIDTH = 1100;

const ratio = (photo: Measured) => photo.width / photo.height;
const isLead = (photo: Measured) => ratio(photo) >= 1.3 && photo.width >= LEAD_MIN_WIDTH;
const isPortrait = (photo: Measured) => ratio(photo) < 0.9;
const isSmall = (photo: Measured) => photo.width < SMALL_MAX_WIDTH;

function nextVariant(rest: readonly Measured[], previous: ArchiveItemVariant | null): [ArchiveItemVariant, number] {
  const [first, second, third, fourth] = rest;
  if (!first) return ["solo", 0];
  if (isLead(first) && previous !== "lead") return ["lead", 1];
  if (!second) return ["solo", 1];
  if (third && previous !== "strip" && [first, second, third].every(isSmall)) {
    // Four when they stay legible in one row and nobody is left alone behind.
    const four = fourth && isSmall(fourth) && [first, second, third, fourth].reduce((sum, photo) => sum + ratio(photo), 0) < 4.6;
    return ["strip", four ? 4 : 3];
  }
  if (isPortrait(first) && previous !== "solo" && previous !== null) return ["solo", 1];
  return ["duo", 2];
}

/** Columns for the dominant and the secondary photograph of a duo. */
const dominantSpan = (photo: Measured) => (isPortrait(photo) ? 5 : ratio(photo) < 1.2 ? 6 : 7);
const secondarySpan = (photo: Measured) => (ratio(photo) < 1.2 ? 4 : 5);

function place(variant: ArchiveItemVariant, photos: readonly Measured[], turn: number): ArchivePlacement[] {
  const even = turn % 2 === 0;
  if (variant === "duo") {
    const [a, b] = photos as [Measured, Measured];
    const firstDominates = a.width === b.width ? even : a.width > b.width;
    const first = firstDominates ? dominantSpan(a) : Math.min(4, secondarySpan(a));
    const second = Math.min(firstDominates ? secondarySpan(b) : dominantSpan(b), 12 - first);
    return [
      { variant, start: 1, span: first, drop: !firstDominates },
      { variant, start: 13 - second, span: second, drop: firstDominates },
    ];
  }
  if (variant === "solo") {
    const [photo] = photos as [Measured];
    const span = isPortrait(photo) ? 5 : ratio(photo) < 1.2 ? 6 : 8;
    return [{ variant, start: even ? 2 : 12 - span, span, drop: false }];
  }
  return photos.map(() => ({ variant, start: 1, span: 12, drop: !even }));
}

export function composeArchive<T extends Measured>(photos: readonly T[]): ArchiveSpread<T>[] {
  const spreads: ArchiveSpread<T>[] = [];
  let batchEnd = ARCHIVE_DEFAULT_PAGE_SIZE;
  let index = 0;
  let previous: ArchiveItemVariant | null = null;
  const turns: Record<ArchiveItemVariant, number> = { lead: 0, duo: 0, strip: 0, solo: 0 };

  while (index < photos.length) {
    if (index >= batchEnd) batchEnd += ARCHIVE_PAGE_SIZE;
    const [variant, count] = nextVariant(photos.slice(index, batchEnd), previous);
    const group = photos.slice(index, index + count);
    const placements = place(variant, group, turns[variant]);
    const start = index;
    spreads.push({
      variant,
      items: group.map((photo, offset) => ({ photo, index: start + offset, placement: placements[offset]! })),
    });
    turns[variant] += 1;
    previous = variant;
    index += count;
  }
  return spreads;
}
