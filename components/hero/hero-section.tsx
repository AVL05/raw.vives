"use client";

import { HeroCaption, HeroWordmark } from "@/components/hero/hero-content";
import { HeroPhotograph, HeroSilhouetteFilter } from "@/components/hero/hero-media";
import { useHeroMotion } from "@/components/hero/use-hero-motion";
import { useHeroStage } from "@/components/hero/use-hero-stage";
import { useMotion } from "@/components/motion/motion-provider";
import { getHeroImageSizes } from "@/lib/hero/sizes";
import { HERO_PREVIEW_EVENT, reportHeroState } from "@/lib/hero/development";
import type { HeroDictionary, Locale } from "@/types/dictionary";
import type { HeroPhoto } from "@/lib/hero/config";
import { useEffect, useRef } from "react";

// Cinematic Signature. A tall runway holds one pinned, full-bleed photograph;
// "raw.vives" stands between the sky and the ridge, and the range occludes
// its lower half. The photograph is server-rendered and visible from the first
// paint; the entry choreography only adds the wordmark and the caption on top
// of it, never in front of or instead of it.
export function HeroSection({
  dictionary,
  photo,
  entryReady,
  locale,
}: {
  dictionary: HeroDictionary;
  photo: HeroPhoto;
  entryReady: boolean;
  locale: Locale;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const { image } = photo;
  const { prefersReducedMotion } = useMotion();
  const { baseRef, occluderRef, stage, occlusion } = useHeroStage();

  useHeroMotion({ scope: rootRef, enabled: entryReady && !prefersReducedMotion });

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    reportHeroState({
      phase: stage === "loading" ? "waiting" : "settled",
      imageState: stage === "ready" ? "loaded" : stage === "failed" ? "failed" : "loading",
      duration: 0,
    });
  }, [stage]);

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const replay = () => window.location.reload();
    window.addEventListener(HERO_PREVIEW_EVENT, replay);
    return () => window.removeEventListener(HERO_PREVIEW_EVENT, replay);
  }, []);

  return (
    <section
      id="hero"
      ref={rootRef}
      aria-labelledby="hero-title"
      className="rv-sig text-foreground"
      style={{ "--rv-sig-ratio": image.width / image.height } as React.CSSProperties}
      data-hero
      data-act="arrival"
      data-act-index="1"
      data-entry-ready={entryReady}
      data-stage={stage}
      data-occlusion={occlusion}
      // An inline script may settle these two attributes before hydration.
      suppressHydrationWarning
    >
      <div className="rv-sig__pin">
        <HeroSilhouetteFilter />
        <div className="rv-sig__pan">
          <HeroWordmark dictionary={dictionary} />
          <HeroPhotograph
            image={image}
            alt={photo.alt}
            sizes={getHeroImageSizes(image)}
            baseRef={baseRef}
            occluderRef={occluderRef}
            errorLabel={dictionary.imageError}
            failed={stage === "failed"}
          />
        </div>
        <div className="rv-sig__scrim" aria-hidden="true" />
        <div className="rv-sig__veil" aria-hidden="true" />
        <HeroCaption
          dictionary={dictionary}
          locale={locale}
          photoId={photo.id}
          photoTitle={photo.title}
          photoYear={photo.year}
        />
      </div>
    </section>
  );
}
