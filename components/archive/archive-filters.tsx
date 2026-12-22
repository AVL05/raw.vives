import type { ArchiveState } from "@/lib/archive/types";
import type { GalleryDictionary } from "@/types/dictionary";
import type { GalleryFilter } from "@/types/photo";

export type ArchiveSeriesOption = {
  value: string;
  label: string;
};

export function ArchiveFilters({
  dictionary,
  state,
  categories,
  categoryCounts,
  years,
  yearCounts,
  seriesOptions,
  seriesCounts,
  onCategoryChange,
  onYearChange,
  onSeriesChange,
}: {
  dictionary: GalleryDictionary;
  state: ArchiveState;
  categories: readonly GalleryFilter[];
  categoryCounts: Record<GalleryFilter, number>;
  years: readonly string[];
  yearCounts: Record<string, number>;
  seriesOptions: readonly ArchiveSeriesOption[];
  seriesCounts: Record<string, number>;
  onCategoryChange: (category: GalleryFilter) => void;
  onYearChange: (year: string) => void;
  onSeriesChange: (series: string) => void;
}) {
  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="rv-label mb-4">{dictionary.categoriesLabel}</legend>
        <div className="grid grid-cols-2 gap-x-6 border-t border-border">
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={state.category === category}
              data-press-feedback
              onClick={() => onCategoryChange(category)}
              className="group flex min-h-12 w-full items-center justify-between gap-4 border-b border-border px-1 text-left text-sm transition-colors hover:bg-[var(--color-hover)] focus-visible:bg-[var(--color-hover)]"
            >
              <span
                className={
                  state.category === category
                    ? "text-accent"
                    : "text-[var(--color-text-secondary)] group-hover:text-foreground"
                }
              >
                {dictionary.categories[category] || category}
              </span>
              <span className="rv-index tabular-nums">
                {String(categoryCounts[category] || 0).padStart(2, "0")}
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="rv-label mb-4">{dictionary.seriesLabel}</legend>
        <div className="border-t border-border">
          {seriesOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={state.series === option.value}
              disabled={!seriesCounts[option.value] && state.series !== option.value}
              data-press-feedback
              onClick={() => onSeriesChange(option.value)}
              className="group flex min-h-12 w-full items-center justify-between gap-4 border-b border-border px-1 text-left text-sm transition-colors hover:bg-[var(--color-hover)] focus-visible:bg-[var(--color-hover)] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <span className={state.series === option.value ? "text-accent" : "text-[var(--color-text-secondary)] group-hover:text-foreground"}>
                {option.label}
              </span>
              <span className="rv-index tabular-nums">
                {String(seriesCounts[option.value] || 0).padStart(2, "0")}
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="rv-label mb-4">{dictionary.yearLabel}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <button
            type="button"
            aria-pressed={state.year === "all"}
            data-press-feedback
            onClick={() => onYearChange("all")}
            className={`min-h-11 border-b px-1 text-xs uppercase tracking-[0.14em] transition-colors ${
              state.year === "all"
                ? "border-accent text-accent"
                : "border-transparent text-[var(--color-text-muted)] hover:text-foreground"
            }`}
          >
            {dictionary.allYears}
          </button>
          {years.map((year) => (
            <button
              key={year}
              type="button"
              aria-pressed={state.year === year}
              disabled={!yearCounts[year]}
              data-press-feedback
              onClick={() => onYearChange(year)}
              className={`min-h-11 border-b px-1 font-mono text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
                state.year === year
                  ? "border-accent text-accent"
                  : "border-transparent text-[var(--color-text-muted)] hover:text-foreground"
              }`}
            >
              {year} <span aria-hidden="true">· {yearCounts[year] || 0}</span>
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
