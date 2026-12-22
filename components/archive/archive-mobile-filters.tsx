"use client";

import { ArchiveFilters } from "@/components/archive/archive-filters";
import type { ArchiveSeriesOption } from "@/components/archive/archive-filters";
import { useMotion } from "@/components/motion/motion-provider";
import type { ArchiveSort, ArchiveState } from "@/lib/archive/types";
import type { GalleryDictionary } from "@/types/dictionary";
import type { GalleryFilter } from "@/types/photo";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { getCursorTargetAttributes } from "@/lib/interactions/cursor-target";

export function ArchiveMobileFilters({
  open,
  dictionary,
  state,
  categories,
  categoryCounts,
  years,
  yearCounts,
  seriesOptions,
  seriesCounts,
  resultCount,
  onClose,
  onClear,
  onCategoryChange,
  onYearChange,
  onSeriesChange,
  onSortChange,
}: {
  open: boolean;
  dictionary: GalleryDictionary;
  state: ArchiveState;
  categories: readonly GalleryFilter[];
  categoryCounts: Record<GalleryFilter, number>;
  years: readonly string[];
  yearCounts: Record<string, number>;
  seriesOptions: readonly ArchiveSeriesOption[];
  seriesCounts: Record<string, number>;
  resultCount: number;
  onClose: () => void;
  onClear: () => void;
  onCategoryChange: (category: GalleryFilter) => void;
  onYearChange: (year: string) => void;
  onSeriesChange: (series: string) => void;
  onSortChange: (sort: ArchiveSort) => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const { lockScroll } = useMotion();

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const releaseScroll = lockScroll("archive-mobile-filters");
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) onClose(); };
    desktop.addEventListener("change", closeOnDesktop);
    const panel = panelRef.current;
    const focusable = panel
      ? Array.from(
          panel.querySelectorAll<HTMLElement>(
            'button:not([disabled]), select, input, [href], [tabindex]:not([tabindex="-1"])',
          ),
        )
      : [];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const frame = window.requestAnimationFrame(() => first?.focus());

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab" || focusable.length === 0) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("keydown", handleKeyDown);
      desktop.removeEventListener("change", closeOnDesktop);
      releaseScroll();
      previousFocusRef.current?.focus();
    };
  }, [lockScroll, onClose, open]);

  if (!open) return null;

  return (
    <div className="rv-drawer">
      <div aria-hidden="true" className="rv-drawer__scrim" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="archive-mobile-filter-title"
        className="rv-drawer__panel"
        data-lenis-prevent
      >
        <header className="rv-drawer__head">
          <h2 id="archive-mobile-filter-title" className="font-serif text-2xl">
            {dictionary.filtersLabel}
          </h2>
          <button
            type="button"
            onClick={onClose}
            data-press-feedback
            {...getCursorTargetAttributes({ type: "close", contrast: "dark" })}
            className="flex size-11 items-center justify-center"
            aria-label={dictionary.closeFilters}
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </header>

        <div className="rv-drawer__body">
          <ArchiveFilters
            dictionary={dictionary}
            state={state}
            categories={categories}
            categoryCounts={categoryCounts}
            years={years}
            yearCounts={yearCounts}
            seriesOptions={seriesOptions}
            seriesCounts={seriesCounts}
            onCategoryChange={onCategoryChange}
            onYearChange={onYearChange}
            onSeriesChange={onSeriesChange}
          />
          <div className="mt-8">
            <label htmlFor="archive-mobile-sort" className="rv-label mb-3 block">
              {dictionary.sortLabel}
            </label>
            <select
              id="archive-mobile-sort"
              value={state.sort}
              onChange={(event) => onSortChange(event.target.value as ArchiveSort)}
              className="rv-field"
            >
              <option value="curated">{dictionary.sort.curated}</option>
              <option value="newest">{dictionary.sort.newest}</option>
              <option value="oldest">{dictionary.sort.oldest}</option>
              <option value="title-asc">{dictionary.sort.titleAsc}</option>
              <option value="title-desc">{dictionary.sort.titleDesc}</option>
            </select>
          </div>
        </div>

        <footer className="rv-drawer__foot">
          <button type="button" onClick={onClear} data-press-feedback className="min-h-12 border border-border px-3 text-sm font-semibold">
            {dictionary.clearFilters}
          </button>
          <button type="button" onClick={onClose} data-press-feedback className="min-h-12 bg-accent px-3 text-sm font-semibold text-accent-foreground">
            {dictionary.showResults.replace("{count}", String(resultCount))}
          </button>
        </footer>
      </div>
    </div>
  );
}
