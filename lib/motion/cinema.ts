// The motion language of the home (Fase 03B.3). One set of curves, durations,
// depths and breakpoints, so the acts read as one film instead of a set of
// effects. Pure data: no DOM, no GSAP.

export const cinemaEase = {
  /** Arrivals: fast start, long settle. */
  enter: "expo.out",
  /** Light and exposure changes. */
  light: "power2.inOut",
  /** Scroll-linked moves follow the scroll exactly. */
  scrub: "none",
} as const;

export const cinemaDuration = {
  detail: 0.7,
  arrival: 1.15,
  sweep: 1.6,
} as const;

export const cinemaStagger = {
  lines: 0.09,
  prints: 0.14,
} as const;

// Range conditions so fractional widths (browser zoom) never fall in a gap.
const motionAllowed = "(prefers-reduced-motion: no-preference) and (forced-colors: none)";

// A phone held sideways can be wider than 900px; it still has no room for the
// held frame or the wide moves, so height decides too.
export const cinemaMedia = {
  wide: `(width >= 900px) and (height > 540px) and ${motionAllowed}`,
  narrow: `((width < 900px) or (height <= 540px)) and ${motionAllowed}`,
} as const;

/** Narrow and short screens travel half as far: less screen, shorter moves. */
export const cinemaDepth = (narrow: boolean) => (narrow ? 0.5 : 1);

/** Something already painted on screen is never pulled back to a start state. */
export function isStillBelowFold(top: number, viewportHeight: number) {
  return top >= viewportHeight * 0.92;
}
