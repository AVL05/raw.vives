import type { GalleryDictionary } from "@/types/dictionary";

// Opening of the archive: what it is, how much there is and since when. Short
// on purpose, so the light table is on the first screen.
export function ArchiveHeader({
  dictionary,
  startYear,
  endYear,
  total,
  as: Tag = "h2",
}: {
  dictionary: GalleryDictionary;
  startYear: string;
  endYear: string;
  total: number;
  as?: "h1" | "h2";
}) {
  return (
    <header className="rv-archive__head">
      <div>
        <p className="rv-slate">
          <span className="max-sm:hidden">{dictionary.eyebrow}</span>
          <span aria-hidden="true" className="rv-slate__rule max-sm:hidden" />
          <span>{total} {dictionary.photoPlural}</span>
          <span aria-hidden="true" className="rv-slate__rule" />
          <span>{startYear}–{endYear}</span>
        </p>
        <Tag id="archive-title" className="rv-archive__title">{dictionary.archive_label}</Tag>
      </div>
      <p className="rv-archive__lead">{dictionary.description}</p>
    </header>
  );
}
