import type { ArchiveSeriesOption } from "@/components/archive/archive-filters";
import type { ArchiveSort, ArchiveState } from "@/lib/archive/types";
import type { GalleryDictionary } from "@/types/dictionary";
import { Search, X } from "lucide-react";
import type { ReactNode } from "react";

function Choice({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="rv-tools__choice">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </div>
  );
}

// Search at every width; year, series and order from 1024 px. Below that they
// live in the drawer the dock opens.
export function ArchiveToolbar({
  dictionary,
  state,
  query,
  years,
  yearCounts,
  seriesOptions,
  seriesCounts,
  onQueryChange,
  onYearChange,
  onSeriesChange,
  onSortChange,
}: {
  dictionary: GalleryDictionary;
  state: ArchiveState;
  query: string;
  years: readonly string[];
  yearCounts: Record<string, number>;
  seriesOptions: readonly ArchiveSeriesOption[];
  seriesCounts: Record<string, number>;
  onQueryChange: (value: string) => void;
  onYearChange: (year: string) => void;
  onSeriesChange: (series: string) => void;
  onSortChange: (value: ArchiveSort) => void;
}) {
  return (
    <div className="rv-tools">
      <div className="rv-tools__search">
        <label htmlFor="archive-search" className="sr-only">{dictionary.searchLabel}</label>
        <Search aria-hidden="true" className="size-4" />
        <input
          id="archive-search"
          type="search"
          value={query}
          maxLength={120}
          autoComplete="off"
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={dictionary.searchPlaceholder}
        />
        {query && (
          <button type="button" onClick={() => onQueryChange("")} data-press-feedback aria-label={dictionary.clearSearch}>
            <X aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>

      <div className="rv-tools__choices">
        <Choice id="archive-year" label={dictionary.yearLabel} value={state.year} onChange={onYearChange}>
          <option value="all">{dictionary.allYears}</option>
          {years.map((year) => (
            <option key={year} value={year} disabled={!yearCounts[year] && state.year !== year}>
              {year} ({yearCounts[year] || 0})
            </option>
          ))}
        </Choice>
        <Choice id="archive-series" label={dictionary.seriesLabel} value={state.series} onChange={onSeriesChange}>
          {seriesOptions.map(({ value, label }) => (
            <option key={value} value={value} disabled={!seriesCounts[value] && state.series !== value}>
              {value === "all" ? label : `${label} (${seriesCounts[value] || 0})`}
            </option>
          ))}
        </Choice>
        <Choice
          id="archive-sort"
          label={dictionary.sortLabel}
          value={state.sort}
          onChange={(value) => onSortChange(value as ArchiveSort)}
        >
          <option value="curated">{dictionary.sort.curated}</option>
          <option value="newest">{dictionary.sort.newest}</option>
          <option value="oldest">{dictionary.sort.oldest}</option>
          <option value="title-asc">{dictionary.sort.titleAsc}</option>
          <option value="title-desc">{dictionary.sort.titleDesc}</option>
        </Choice>
      </div>
    </div>
  );
}
