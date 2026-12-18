import { getCursorTargetAttributes } from "@/lib/interactions/cursor-target";
import { planReel, REEL_BREAKPOINTS, reelSizes } from "@/lib/series/reel-rows";
import { getSeriesHref } from "@/lib/series/selectors";
import type { LocalizedPhotoSeries } from "@/lib/series/types";
import type { Locale } from "@/types/dictionary";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Fragment, type CSSProperties, type ElementType } from "react";

export type ReelFrame = {
  id: number;
  src: string;
  width: number;
  height: number;
  blurDataURL?: string;
};

export const seriesNumerals = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

// A series presented as a reel: title card plus every frame in editorial
// order as justified rows. Frames are never cropped; row cut points come from
// `planReel` so no row is left with an orphan or a ragged end (see
// lib/series/reel-rows.ts). The strip is decorative inside one labelled link.
export function SeriesReel({
  series,
  frames,
  index,
  locale,
  photographsLabel,
  openLabel,
  prefetch = false,
  headingAs: Heading = "h3",
  headingId,
  priority = false,
}: {
  series: LocalizedPhotoSeries;
  frames: readonly ReelFrame[];
  index: number;
  locale: Locale;
  photographsLabel: string;
  openLabel: string;
  prefetch?: boolean;
  headingAs?: ElementType;
  headingId?: string;
  priority?: boolean;
}) {
  const count = String(series.photoIds.length).padStart(2, "0");
  const plan = planReel(frames.map((frame) => frame.width / frame.height));

  return (
    <Link
      href={getSeriesHref(locale, series.slug)}
      // `true` asks Next for a full RSC prefetch, which a static export cannot
      // serve: the click on that link then does nothing. Use the default
      // ("auto") when prefetch is wanted, never `true`.
      prefetch={prefetch ? undefined : false}
      className="rv-reel group"
      data-press-feedback
      {...getCursorTargetAttributes({ type: "explore", contrast: "dark" })}
      aria-label={`${series.title}, ${series.photoIds.length} ${photographsLabel}`}
    >
      <div className="rv-reel__card">
        <span aria-hidden="true" className="rv-reel__numeral">{seriesNumerals[index] ?? index + 1}</span>
        <div className="min-w-0">
          <Heading id={headingId} className="rv-reel__title">{series.title}</Heading>
          <p className="rv-slate mt-3">
            {series.location ? <><span>{series.location}</span><span aria-hidden="true" className="rv-slate__rule" /></> : null}
            {series.period ? <><span>{series.period}</span><span aria-hidden="true" className="rv-slate__rule" /></> : null}
            <span>{count} {photographsLabel}</span>
          </p>
        </div>
        <p className="rv-reel__description">{series.description}</p>
        <span aria-hidden="true" className="rv-reel__cue">{openLabel}<ArrowRight className="size-4" /></span>
      </div>

      <div className="rv-strip rv-strip--reel rv-strip--rows" aria-hidden="true">
        {frames.map((frame, frameIndex) => {
          const breaks = REEL_BREAKPOINTS.filter((bp) => plan.breakAfter[bp][frameIndex] && frameIndex < frames.length - 1);
          return (
            <Fragment key={frame.id}>
              <div className="rv-strip__item" style={{ "--r": frame.width / frame.height } as CSSProperties}>
                <div className="relative overflow-hidden bg-[var(--color-surface)]" style={{ aspectRatio: `${frame.width}/${frame.height}` }}>
                  <Image
                    src={frame.src}
                    alt=""
                    fill
                    priority={priority && frameIndex < 2}
                    loading={priority && frameIndex < 2 ? "eager" : "lazy"}
                    sizes={reelSizes(plan, frameIndex)}
                    placeholder={frame.blurDataURL ? "blur" : "empty"}
                    blurDataURL={frame.blurDataURL}
                    className="object-cover transition-[transform,filter] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.02] group-hover:brightness-[1.04] group-focus-visible:scale-[1.02]"
                  />
                </div>
              </div>
              {breaks.length > 0 ? <span className="rv-strip__break" data-break={breaks.join(" ")} /> : null}
            </Fragment>
          );
        })}
      </div>
    </Link>
  );
}
