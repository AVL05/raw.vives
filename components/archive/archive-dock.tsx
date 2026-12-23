import { getCursorTargetAttributes } from "@/lib/interactions/cursor-target";
import type { GalleryDictionary } from "@/types/dictionary";
import { SlidersHorizontal, X } from "lucide-react";

// Below 1024 px: the filters within reach of the thumb while the archive is on
// screen. It is the last thing of the table, so it leaves with it.
export function ArchiveDock({
  dictionary,
  resultLabel,
  activeFilterCount,
  hasFilters,
  onOpenFilters,
  onClear,
}: {
  dictionary: GalleryDictionary;
  resultLabel: string;
  activeFilterCount: number;
  hasFilters: boolean;
  onOpenFilters: () => void;
  onClear: () => void;
}) {
  return (
    <div className="rv-dock">
      <span aria-hidden="true" className="rv-dock__count">{resultLabel}</span>
      {hasFilters && (
        <button type="button" onClick={onClear} data-press-feedback className="rv-dock__clear" aria-label={dictionary.clearFilters}>
          <X aria-hidden="true" className="size-4" />
        </button>
      )}
      <button
        type="button"
        onClick={(event) => {
          // Safari does not focus a button when it is pressed, and the drawer
          // returns the focus to where it was.
          event.currentTarget.focus();
          onOpenFilters();
        }}
        aria-haspopup="dialog"
        data-press-feedback
        {...getCursorTargetAttributes({ type: "open" })}
        className="rv-dock__open"
      >
        <SlidersHorizontal aria-hidden="true" className="size-4" />
        {dictionary.filtersLabel}
        {activeFilterCount > 0 && <span>{activeFilterCount}</span>}
      </button>
    </div>
  );
}
