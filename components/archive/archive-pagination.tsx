import type { GalleryDictionary } from "@/types/dictionary";
import type { CSSProperties } from "react";

export function ArchivePagination({
  dictionary,
  visible,
  total,
  onLoadMore,
}: {
  dictionary: GalleryDictionary;
  visible: number;
  total: number;
  onLoadMore: () => void;
}) {
  const remaining = Math.max(0, total - visible);
  if (remaining === 0) return null;

  return (
    <div className="rv-more">
      <p className="rv-meta">
        {visible} / {total} · {remaining} {dictionary.remaining}
      </p>
      <div aria-hidden="true" className="rv-more__track" style={{ "--shown": visible / total } as CSSProperties}><span /></div>
      <button
        type="button"
        onClick={onLoadMore}
        data-press-feedback
        className="min-h-12 border border-[var(--color-border-strong)] px-7 text-sm font-semibold transition-colors hover:border-accent hover:bg-[var(--color-hover)]"
      >
        {dictionary.loadMore}
      </button>
    </div>
  );
}
