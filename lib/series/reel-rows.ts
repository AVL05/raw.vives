/**
 * Balanced rows for the series reels.
 *
 * A reel keeps the editorial order of its frames and every frame keeps its
 * own aspect ratio. Rows are justified (all frames of a row share one height
 * and the row fills the width), so the only open question is where each row
 * ends. A plain wrapping flex strip decides that frame by frame and leaves
 * orphans and ragged last rows; here the cut points are chosen for the whole
 * reel at once, per breakpoint, by minimising how far each row height drifts
 * from a comfortable target height.
 *
 * Pure and deterministic, so it runs identically on the server and in tests.
 */

export type ReelBreakpoint = "sm" | "md" | "lg";

type ReelLayout = {
  /** Reference content width in CSS px for the breakpoint. */
  width: number;
  /** Row height the composition aims for, in CSS px. */
  target: number;
  /** Gap between frames in CSS px (mirrors --strip-gap). */
  gap: number;
};

/** Mirrors the breakpoints used by `.rv-strip__break` in globals.css. */
export const REEL_LAYOUTS: Record<ReelBreakpoint, ReelLayout> = {
  sm: { width: 335, target: 240, gap: 6 },
  md: { width: 700, target: 250, gap: 8 },
  lg: { width: 1296, target: 320, gap: 12 },
};

export const REEL_BREAKPOINTS = Object.keys(REEL_LAYOUTS) as ReelBreakpoint[];

/** A lone frame on its own row is only worth it when it is deliberate. */
const SINGLETON_PENALTY = 0.12;
/** Penalises neighbouring rows whose heights differ a lot. */
const STEP_PENALTY = 0.35;
/** Tie-break: open on the larger frames, let the reel settle afterwards. */
const GROWTH_PENALTY = 0.03;
const EXHAUSTIVE_LIMIT = 14;

function rowHeight(sum: number, count: number, { width, gap }: ReelLayout) {
  return (width - (count - 1) * gap) / sum;
}

function cost(ratios: number[], cuts: number[], layout: ReelLayout, total: number) {
  let score = 0;
  let previous: number | null = null;
  let start = 0;
  for (const end of [...cuts, ratios.length]) {
    const count = end - start;
    let sum = 0;
    for (let i = start; i < end; i += 1) sum += ratios[i];
    const height = Math.log(rowHeight(sum, count, layout) / layout.target);
    score += height * height;
    if (count === 1 && total > 2) score += SINGLETON_PENALTY;
    if (previous !== null) score += STEP_PENALTY * (height - previous) ** 2 + (height > previous ? GROWTH_PENALTY : 0);
    previous = height;
    start = end;
  }
  return score;
}

/** Indices after which a row ends (the last frame never appears). */
export function planRowCuts(ratios: readonly number[], layout: ReelLayout): number[] {
  const n = ratios.length;
  if (n < 2) return [];
  const values = [...ratios];

  if (n > EXHAUSTIVE_LIMIT) {
    // Large reels: fixed-size chunks keep the cost linear and predictable.
    const sum = values.reduce((a, b) => a + b, 0);
    const rows = Math.max(1, Math.round((sum * layout.target) / layout.width));
    const per = Math.ceil(n / Math.max(1, Math.min(rows, n)));
    const cuts: number[] = [];
    for (let i = per; i < n; i += per) cuts.push(i);
    return cuts;
  }

  let best: number[] = [];
  let bestScore = Number.POSITIVE_INFINITY;
  for (let mask = 0; mask < 1 << (n - 1); mask += 1) {
    const cuts: number[] = [];
    for (let i = 0; i < n - 1; i += 1) if (mask & (1 << i)) cuts.push(i + 1);
    const score = cost(values, cuts, layout, n);
    if (score < bestScore - 1e-9) {
      bestScore = score;
      best = cuts;
    }
  }
  return best;
}

export type ReelPlan = {
  /** `breakAfter[bp][i]` is true when a row ends after frame `i`. */
  breakAfter: Record<ReelBreakpoint, boolean[]>;
  /** Approximate rendered width of each frame, in vw, for `sizes`. */
  viewportShare: Record<ReelBreakpoint, number[]>;
};

export function planReel(ratios: readonly number[]): ReelPlan {
  const breakAfter = {} as ReelPlan["breakAfter"];
  const viewportShare = {} as ReelPlan["viewportShare"];

  for (const bp of REEL_BREAKPOINTS) {
    const layout = REEL_LAYOUTS[bp];
    const cuts = planRowCuts(ratios, layout);
    const flags = ratios.map((_, i) => cuts.includes(i + 1));
    breakAfter[bp] = flags;

    const shares: number[] = new Array(ratios.length).fill(100);
    let start = 0;
    for (const end of [...cuts, ratios.length]) {
      const sum = ratios.slice(start, end).reduce((a, b) => a + b, 0);
      for (let i = start; i < end; i += 1) shares[i] = Math.min(100, Math.ceil((ratios[i] / sum) * 100));
      start = end;
    }
    viewportShare[bp] = shares;
  }

  return { breakAfter, viewportShare };
}

export function reelSizes(plan: ReelPlan, index: number) {
  const { sm, md, lg } = plan.viewportShare;
  return `(max-width: 639px) ${sm[index]}vw, (max-width: 1023px) ${md[index]}vw, min(${lg[index]}vw, ${Math.ceil((lg[index] / 100) * REEL_LAYOUTS.lg.width)}px)`;
}
