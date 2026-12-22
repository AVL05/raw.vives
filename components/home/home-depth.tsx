"use client";

import { cinemaMedia } from "@/lib/motion/cinema";
import { gsap, useGSAP } from "@/lib/motion/gsap";

// The graphics layer (Fase 03B.4). It renders nothing and downloads nothing
// until the visitor approaches The Journey with motion allowed; the home is
// complete without it (no JavaScript, no WebGL 2, data saver, reduced motion).
export function HomeDepth() {
  useGSAP(() => {
    const root = document.getElementById("main-content");
    const journey = root?.querySelector("#selected-work");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (!root || !journey || connection?.saveData || typeof WebGL2RenderingContext === "undefined") return;

    const media = gsap.matchMedia();
    media.add(cinemaMedia, (context) => {
      let cancelled = false;
      let detach: (() => void) | undefined;
      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          observer.disconnect();
          void import("@/lib/graphics/depth/controller")
            .then(({ attachDepth }) => {
              if (!cancelled) detach = attachDepth(root, Boolean(context.conditions?.narrow));
            })
            // The chunk failing to load leaves the photographs, which is fine.
            .catch(() => undefined);
        },
        { rootMargin: "150% 0px" },
      );
      observer.observe(journey);
      return () => {
        cancelled = true;
        observer.disconnect();
        detach?.();
      };
    });
    return () => media.revert();
  });

  return null;
}
