import { ChapterFrame, type ChapterContext } from "@/components/series/chapter-frame";
import type { ArchivePhoto } from "@/lib/archive/types";
import { composeScene, tallestIndex, type SceneComposition } from "@/lib/series/chapters";
import type { ReactNode } from "react";

const sceneSizes: Record<SceneComposition, string> = {
  take: "(max-width: 899px) 100vw, 72vw",
  monolith: "(max-width: 899px) 100vw, 40vw",
  print: "(max-width: 899px) 80vw, 45vw",
  panorama: "(max-width: 899px) 100vw, 52vw",
  scale: "(max-width: 899px) 100vw, 40vw",
  flight: "(max-width: 899px) 86vw, 45vw",
};

// Act III, one scene. `children` is the closing text when the scene is the last.
export function ChapterScene({ photos, index, light, context, children }: {
  photos: readonly ArchivePhoto[];
  index: number;
  light: string;
  context: ChapterContext;
  children?: ReactNode;
}) {
  if (!photos.length) return null;
  const composition = composeScene(photos);
  const tallest = composition === "scale" ? tallestIndex(photos) : -1;
  return (
    <section
      className="rv-scene"
      data-scene={composition}
      data-side={index % 2 ? "end" : "start"}
      data-last={children ? "" : undefined}
      data-light={light}
    >
      <div className="rv-scene__frames">
        {photos.map((photo, photoIndex) => (
          <ChapterFrame
            key={photo.id}
            photo={photo}
            context={context}
            sizes={sceneSizes[composition]}
            role={tallest < 0 ? undefined : photoIndex === tallest ? "tall" : "small"}
          />
        ))}
      </div>
      {children}
    </section>
  );
}
