"use client";

import { ArchiveEmptyState } from "@/components/archive/archive-empty-state";
import { ArchiveCategoryBar } from "@/components/archive/archive-category-bar";
import { ArchiveDock } from "@/components/archive/archive-dock";
import { ArchiveGrid } from "@/components/archive/archive-grid";
import { ArchiveHeader } from "@/components/archive/archive-header";
import { ArchiveMobileFilters } from "@/components/archive/archive-mobile-filters";
import { ArchivePagination } from "@/components/archive/archive-pagination";
import { ArchiveSheet } from "@/components/archive/archive-sheet";
import { ArchiveToolbar } from "@/components/archive/archive-toolbar";
import { useMotion } from "@/components/motion/motion-provider";
import { Container } from "@/components/ui/layout";
import { useArchiveState } from "@/hooks/use-archive-state";
import {
  buildArchivePhotos,
  getArchiveCategoryCounts,
  getArchiveSeriesCounts,
  getArchiveYearCounts,
  getVisibleArchiveCount,
  selectArchivePhotos,
} from "@/lib/archive/selectors";
import { archiveSeriesFilters } from "@/lib/archive/series";
import { ARCHIVE_DEFAULT_PAGE_SIZE, ARCHIVE_PAGE_SIZE } from "@/lib/archive/types";
import { readArchiveContext, saveArchiveContext } from "@/lib/archive/context";
import { guardHashScroll } from "@/lib/archive/hash-scroll-guard";
import { categories } from "@/lib/gallery-data";
import { getLocalizedSeries, getPublishedSeries } from "@/lib/series/selectors";
import type { GalleryDictionary, Locale } from "@/types/dictionary";
import type { ImagesData } from "@/types/photo";
import { ArrowUp } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export function ArchivePage({
  dictionary,
  locale,
  imagesData,
  sectionId = "gallery",
  topHref = "#hero",
  titleAs = "h2",
}: {
  dictionary: GalleryDictionary;
  locale: Locale;
  imagesData: ImagesData;
  sectionId?: string;
  topHref?: string;
  titleAs?: "h1" | "h2";
}) {
  const rootRef = useRef<HTMLElement>(null);
  const restoredRef = useRef(false);
  const releaseHashGuardRef = useRef<(() => void) | null>(null);
  const photos = useMemo(() => buildArchivePhotos(imagesData, locale), [imagesData, locale]);
  const years = useMemo(
    () => [...new Set(photos.map((photo) => photo.year))].sort((a, b) => Number(b) - Number(a)),
    [photos],
  );
  const {
    state,
    hydrated,
    setCategory,
    setYear,
    setSeries,
    setSort,
    setQuery,
    setPage,
    clear,
  } = useArchiveState(years, `#${sectionId}`);
  const [searchValue, setSearchValue] = useState(state.query);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const { refreshScrollTriggers, scrollTo } = useMotion();
  const seriesOptions = useMemo(() => [
    { value: "all", label: dictionary.allSeries },
    ...getPublishedSeries().map((series) => ({
      value: series.slug,
      label: getLocalizedSeries(series, locale).title,
    })),
    { value: "unassigned", label: dictionary.unassignedSeries },
  ], [dictionary.allSeries, dictionary.unassignedSeries, locale]);

  const filteredPhotos = useMemo(
    () => selectArchivePhotos(photos, state),
    [photos, state],
  );
  const categoryCounts = useMemo(
    () => getArchiveCategoryCounts(photos, state, categories),
    [photos, state],
  );
  const yearCounts = useMemo(
    () => getArchiveYearCounts(photos, state, years),
    [photos, state, years],
  );
  const seriesCounts = useMemo(
    () => getArchiveSeriesCounts(photos, state, archiveSeriesFilters),
    [photos, state],
  );
  const visibleCount = getVisibleArchiveCount(state.page, filteredPhotos.length);
  const visiblePhotos = useMemo(
    () => filteredPhotos.slice(0, visibleCount),
    [filteredPhotos, visibleCount],
  );
  const maxPage = 1 + Math.ceil(Math.max(0, filteredPhotos.length - ARCHIVE_DEFAULT_PAGE_SIZE) / ARCHIVE_PAGE_SIZE);
  const collectionKey = `${state.category}|${state.year}|${state.series}|${state.query}|${state.sort}`;
  const activeFilterCount =
    Number(state.category !== "Todo") +
    Number(state.year !== "all") +
    Number(state.series !== "all") +
    Number(state.sort !== "curated");
  const startYear = [...years].sort()[0] || "—";
  const endYear = [...years].sort().at(-1) || "—";
  const hasFilters = activeFilterCount > 0 || Boolean(state.query);
  const closeMobileFilters = useCallback(() => setMobileFiltersOpen(false), []);

  // Choosing a filter far down the page would leave the visitor in the middle
  // of another selection: go back up to where the new one starts.
  const tableRef = useRef<HTMLDivElement>(null);
  const settleRef = useRef(false);
  const settling = <Args extends unknown[]>(change: (...args: Args) => void) => (...args: Args) => {
    settleRef.current = true;
    change(...args);
  };

  useEffect(() => {
    if (mobileFiltersOpen || !settleRef.current || !tableRef.current) return;
    settleRef.current = false;
    const top = Math.round(tableRef.current.getBoundingClientRect().top + window.scrollY - 80);
    if (window.scrollY > top) scrollTo(top, { immediate: true });
  }, [collectionKey, mobileFiltersOpen, scrollTo]);

  // The button that loaded the batch may be gone: carry on from its first print.
  const loadedFromRef = useRef<number | null>(null);
  const loadMore = () => {
    loadedFromRef.current = filteredPhotos[visibleCount]?.id ?? null;
    setPage(Math.min(maxPage, state.page + 1));
  };

  useEffect(() => {
    if (loadedFromRef.current === null) return;
    document
      .getElementById(`archive-photo-${loadedFromRef.current}`)
      ?.querySelector<HTMLElement>("a")
      ?.focus({ preventScroll: true });
    loadedFromRef.current = null;
  }, [visiblePhotos]);

  useEffect(() => setSearchValue(state.query), [state.query]);

  useEffect(() => {
    if (!hydrated || searchValue === state.query) return;
    const timeout = window.setTimeout(() => setQuery(searchValue), 220);
    return () => window.clearTimeout(timeout);
  }, [hydrated, searchValue, setQuery, state.query]);

  useEffect(() => {
    if (!hydrated || state.page <= maxPage) return;
    setPage(maxPage, "replace");
  }, [hydrated, maxPage, setPage, state.page]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(refreshScrollTriggers);
    return () => window.cancelAnimationFrame(frame);
  }, [refreshScrollTriggers, visiblePhotos.length]);

  useEffect(() => {
    if (!hydrated || restoredRef.current) return;
    const context = readArchiveContext(locale);
    if (!context || context.spent) return;
    const currentHref = `${window.location.pathname}${window.location.search}#${sectionId}`;
    if (context.archiveHref !== currentHref) return;
    const fromSheet = context.origin === "sheet";
    // The photograph last seen or, if its print is not loaded, the one that was opened.
    const present = fromSheet ? filteredPhotos : visiblePhotos;
    const photoId = [context.photoId, context.openedId].find((id) => present.some((photo) => photo.id === id));
    if (photoId === undefined) return;

    restoredRef.current = true;
    // Next's router can still run a late `scrollIntoView()` on this section
    // (the #hash target) after a client navigation; swallow that one call.
    if (rootRef.current) {
      releaseHashGuardRef.current?.();
      releaseHashGuardRef.current = guardHashScroll(rootRef.current);
    }
    const frame = window.requestAnimationFrame(() => {
      scrollTo(context.scrollY, { immediate: true });
      const link = document.querySelector<HTMLElement>(
        fromSheet ? `[data-sheet-photo="${photoId}"]` : `#archive-photo-${photoId} a`,
      );
      // Having moved on in the viewer, its print can be far from where the page was left.
      if (link && context.openedId !== undefined) {
        const { top, bottom, height } = link.getBoundingClientRect();
        if (bottom < 0 || top > window.innerHeight) {
          scrollTo(window.scrollY + top - (window.innerHeight - height) / 2, { immediate: true });
        }
      }
      link?.focus({ preventScroll: true });
      saveArchiveContext({ ...context, spent: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [filteredPhotos, hydrated, locale, scrollTo, sectionId, visiblePhotos]);

  useEffect(() => () => releaseHashGuardRef.current?.(), []);

  const resultLabel = `${filteredPhotos.length} ${filteredPhotos.length === 1 ? dictionary.photoSingular : dictionary.photoPlural}`;

  return (
    <section
      ref={rootRef}
      id={sectionId}
      aria-labelledby="archive-title"
      className="rv-archive"
    >
      <Container>
        <a
          href="#archive-results"
          className="sr-only fixed left-4 top-4 z-[var(--z-modal)] bg-accent px-4 py-3 text-accent-foreground focus:not-sr-only"
        >
          {dictionary.skipToResults}
        </a>
        <ArchiveHeader
          dictionary={dictionary}
          startYear={startYear}
          endYear={endYear}
          total={photos.length}
          as={titleAs}
        />
        <ArchiveToolbar
          dictionary={dictionary}
          state={state}
          query={searchValue}
          years={years}
          yearCounts={yearCounts}
          seriesOptions={seriesOptions}
          seriesCounts={seriesCounts}
          onQueryChange={setSearchValue}
          onYearChange={settling(setYear)}
          onSeriesChange={settling(setSeries)}
          onSortChange={settling(setSort)}
        />
        <p className="sr-only" aria-live="polite" aria-atomic="true">{resultLabel}</p>
        <div ref={tableRef} />
        <ArchiveCategoryBar
          dictionary={dictionary}
          active={state.category}
          categories={categories}
          counts={categoryCounts}
          resultLabel={resultLabel}
          hasFilters={hasFilters}
          onChange={settling(setCategory)}
          onClear={settling(clear)}
        />
        <ArchiveSheet
          photos={photos}
          matches={filteredPhotos}
          state={state}
          locale={locale}
          dictionary={dictionary}
          hydrated={hydrated}
          sectionHash={`#${sectionId}`}
        />

        <h2 className="sr-only">{dictionary.resultsHeading}</h2>
        {filteredPhotos.length === 0 ? (
          <ArchiveEmptyState dictionary={dictionary} onClear={settling(clear)} />
        ) : (
          <>
            <ArchiveGrid
              photos={visiblePhotos}
              locale={locale}
              state={state}
              dictionary={dictionary}
              collectionKey={collectionKey}
              sectionHash={`#${sectionId}`}
            />
            <ArchivePagination
              dictionary={dictionary}
              visible={visiblePhotos.length}
              total={filteredPhotos.length}
              onLoadMore={loadMore}
            />
          </>
        )}
        <ArchiveDock
          dictionary={dictionary}
          resultLabel={resultLabel}
          activeFilterCount={activeFilterCount}
          hasFilters={hasFilters}
          onOpenFilters={() => setMobileFiltersOpen(true)}
          onClear={settling(clear)}
        />

        <footer className="mt-20 grid gap-8 border-t border-border pt-8 md:grid-cols-12 md:items-end lg:mt-28">
          <div className="md:col-span-8">
            <p className="rv-kicker">{dictionary.endLabel}</p>
            <h2 className="mt-4 max-w-[15ch] font-serif text-[clamp(2rem,4vw,4.5rem)] leading-tight tracking-[-0.035em]">
              {dictionary.endTitle}
            </h2>
            <p className="mt-5 max-w-xl text-[var(--color-text-secondary)]">
              {dictionary.endDescription}
            </p>
          </div>
          <Link href={topHref} className="rv-editorial-link md:col-span-4 md:justify-self-end">
            {dictionary.backToTop} <ArrowUp aria-hidden="true" className="size-4" />
          </Link>
        </footer>
      </Container>

      <ArchiveMobileFilters
        open={mobileFiltersOpen}
        dictionary={dictionary}
        state={state}
        categories={categories}
        categoryCounts={categoryCounts}
        years={years}
        yearCounts={yearCounts}
        seriesOptions={seriesOptions}
        seriesCounts={seriesCounts}
        resultCount={filteredPhotos.length}
        onClose={closeMobileFilters}
        onClear={settling(clear)}
        onCategoryChange={settling(setCategory)}
        onYearChange={settling(setYear)}
        onSeriesChange={settling(setSeries)}
        onSortChange={settling(setSort)}
      />
    </section>
  );
}
