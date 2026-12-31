// Scroll choreography of the Cinematic Signature hero. A pure function of the
// scroll progress (0 → 1 across the pinned runway), so it can be tested without
// a browser and the component only has to write the result into CSS variables.

export const heroSignatureTuning = {
  /** Extra dolly on the photograph at the end of the runway (+10 %). */
  zoom: 0.1,
  /** How far the wordmark sinks behind the range, as a share of the photograph's height. */
  wordSink: 0.46,
  /** Veil to the page colour, as a [start, end] progress window. */
  veil: [0.55, 1],
  /** The caption fades out over this progress window. */
  copyFade: [0.08, 0.5],
  /** Upward drift of the caption, in px at progress 1. */
  copyDrift: 60,
  /** Horizontal pointer drift of the wordmark, in px. */
  pointerDrift: 9,
} as const;

export type HeroSignatureFrame = {
  zoom: number;
  wordShift: number;
  veil: number;
  copyOpacity: number;
  copyShift: number;
};

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

function smoothstep(value: number, from: number, to: number) {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

export function getHeroSignatureFrame(progress: number): HeroSignatureFrame {
  const p = clamp(progress);
  const eased = easeOutCubic(p);
  const { zoom, wordSink, veil, copyFade, copyDrift } = heroSignatureTuning;

  return {
    zoom: 1 + zoom * eased,
    wordShift: eased * wordSink,
    veil: smoothstep(p, veil[0], veil[1]),
    copyOpacity: 1 - smoothstep(p, copyFade[0], copyFade[1]),
    copyShift: -p * copyDrift,
  };
}
