"use client";

import { useEffect, useRef } from "react";

// Follows the reading of a series: one mark per photograph under the header,
// and the ground of the page takes the light of the scene in the middle of the
// window. Both are decorative; captions already carry each number.
export function SeriesProgress({ total }: { total: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const strip = ref.current;
    const page = strip?.closest<HTMLElement>("[data-chapter]");
    if (!strip || !page) return;

    const reached = new Set<number>();
    const photographs = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        const position = Number((target as HTMLElement).dataset.seriesIndex);
        if (isIntersecting) reached.add(position);
        else reached.delete(position);
      }
      if (reached.size) strip.style.setProperty("--reached", String(Math.max(...reached)));
    }, { rootMargin: "-45% 0px -45%" });
    page.querySelectorAll("[data-series-photo]").forEach((item) => photographs.observe(item));

    const lights = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) page.style.setProperty("--light", (target as HTMLElement).dataset.light!);
      }
    }, { rootMargin: "-62% 0px -37%" });
    page.querySelectorAll("[data-light]").forEach((item) => lights.observe(item));

    return () => {
      photographs.disconnect();
      lights.disconnect();
    };
  }, []);

  return (
    <div ref={ref} className="rv-progress" aria-hidden="true">
      {Array.from({ length: total }, (_, index) => <span key={index} style={{ "--n": index + 1 } as React.CSSProperties} />)}
    </div>
  );
}
