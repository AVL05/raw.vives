import type { GalleryDictionary } from "@/types/dictionary";
import type { GalleryFilter } from "@/types/photo";

// Stays under the header while the prints go by (from 1024 px).
export function ArchiveCategoryBar({
  dictionary,
  active,
  categories,
  counts,
  resultLabel,
  hasFilters,
  onChange,
  onClear,
}: {
  dictionary: GalleryDictionary;
  active: GalleryFilter;
  categories: readonly GalleryFilter[];
  counts: Record<GalleryFilter, number>;
  resultLabel: string;
  hasFilters: boolean;
  onChange: (category: GalleryFilter) => void;
  onClear: () => void;
}) {
  return (
    <div className="rv-catbar">
      <div role="group" aria-label={dictionary.categoriesLabel} className="rv-catbar__list">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            aria-pressed={active === category}
            data-press-feedback
            onClick={() => onChange(category)}
            className="rv-catbar__item"
          >
            {dictionary.categories[category]}
            <span>{String(counts[category] || 0).padStart(2, "0")}</span>
          </button>
        ))}
      </div>
      <div className="rv-catbar__state">
        {hasFilters && (
          <button type="button" onClick={onClear} className="rv-editorial-link" data-press-feedback>
            {dictionary.clearFilters}
          </button>
        )}
        <span aria-hidden="true">{resultLabel}</span>
      </div>
    </div>
  );
}
