import assert from "node:assert/strict";
import test from "node:test";
import imagesDataJson from "@/lib/images-data.json";
import { getPublishedSeries } from "@/lib/series/selectors";
import {
  planReel,
  planRowCuts,
  REEL_BREAKPOINTS,
  REEL_LAYOUTS,
  REEL_MAX_HEIGHT,
  reelSizes,
  type ReelBreakpoint,
} from "@/lib/series/reel-rows";

const images = new Map(
  (imagesDataJson as { images: { id: string; width: number; height: number }[] }).images.map((image) => [Number(image.id), image]),
);

/** Aspect ratios of every published series, in editorial order. */
const reels = getPublishedSeries().map((series) => ({
  slug: series.slug,
  ratios: series.photoIds.map((id) => {
    const image = images.get(id);
    assert.ok(image, `image ${id} of ${series.slug} exists`);
    return image.width / image.height;
  }),
}));

function rowsOf(ratios: number[], flags: boolean[]) {
  const rows: number[][] = [[]];
  ratios.forEach((ratio, index) => {
    rows[rows.length - 1].push(ratio);
    if (flags[index] && index < ratios.length - 1) rows.push([]);
  });
  return rows;
}

function rowHeightAt(row: number[], width: number, gap: number) {
  return (width - (row.length - 1) * gap) / row.reduce((a, b) => a + b, 0);
}

test("there are published series to protect", () => {
  assert.ok(reels.length >= 3);
});

test("a reel never ends on an orphan frame from tablet up", () => {
  for (const { slug, ratios } of reels) {
    const plan = planReel(ratios);
    for (const bp of ["lg", "xl"] as const) {
      const rows = rowsOf(ratios, plan.breakAfter[bp]);
      if (ratios.length > 2) assert.ok(rows.at(-1)!.length > 1, `${slug} ${bp} ends on a lone frame`);
    }
  }
});

test("the height cap never shortens a row inside any breakpoint range", () => {
  // A row that would exceed the cap at the widest point of its range would
  // stop short of the container (the 639px gap that motivated this check).
  for (const { slug, ratios } of reels) {
    const plan = planReel(ratios);
    for (const bp of REEL_BREAKPOINTS) {
      const { range, gap } = REEL_LAYOUTS[bp];
      for (const row of rowsOf(ratios, plan.breakAfter[bp])) {
        const tallest = rowHeightAt(row, range[1], gap);
        assert.ok(tallest <= REEL_MAX_HEIGHT, `${slug} ${bp}: ${row.length}-frame row reaches ${Math.round(tallest)}px at ${range[1]}px`);
      }
    }
  }
});

test("rows keep a legible height across the whole range", () => {
  for (const { slug, ratios } of reels) {
    const plan = planReel(ratios);
    for (const bp of REEL_BREAKPOINTS) {
      const { range, gap, target } = REEL_LAYOUTS[bp];
      for (const row of rowsOf(ratios, plan.breakAfter[bp])) {
        const shortest = rowHeightAt(row, range[0], gap);
        assert.ok(shortest >= 90, `${slug} ${bp}: ${row.length}-frame row falls to ${Math.round(shortest)}px at ${range[0]}px`);
        const atReference = rowHeightAt(row, REEL_LAYOUTS[bp].width, gap) / target;
        assert.ok(atReference > 0.45 && atReference < 2, `${slug} ${bp}: row drifts to ${atReference.toFixed(2)}× target`);
      }
    }
  }
});

test("ranges are contiguous so no width falls between two plans", () => {
  const order: ReelBreakpoint[] = ["sm", "md", "lg", "xl"];
  assert.deepEqual(REEL_BREAKPOINTS, order);
  order.slice(1).forEach((bp, index) => {
    assert.equal(REEL_LAYOUTS[order[index]].range[1], REEL_LAYOUTS[bp].range[0]);
  });
});

test("row cuts keep editorial order and cover every frame exactly once", () => {
  for (const { ratios } of reels) {
    const plan = planReel(ratios);
    for (const bp of REEL_BREAKPOINTS) {
      const cuts = planRowCuts(ratios, REEL_LAYOUTS[bp]);
      assert.deepEqual(cuts, [...cuts].sort((a, b) => a - b));
      assert.ok(cuts.every((cut) => cut > 0 && cut < ratios.length));
      assert.equal(plan.breakAfter[bp].length, ratios.length);
      assert.equal(rowsOf(ratios, plan.breakAfter[bp]).flat().length, ratios.length);
    }
  }
});

test("degenerate reels need no breaks and the plan is deterministic", () => {
  assert.deepEqual(planRowCuts([1.5], REEL_LAYOUTS.xl), []);
  assert.deepEqual(planRowCuts([], REEL_LAYOUTS.xl), []);
  assert.deepEqual(planReel(reels[0].ratios), planReel(reels[0].ratios));
  const long = Array.from({ length: 20 }, (_, index) => 1 + (index % 3) * 0.3);
  assert.ok(planRowCuts(long, REEL_LAYOUTS.xl).every((cut) => cut > 0 && cut < long.length));
});

test("sizes hint covers every breakpoint", () => {
  const sizes = reelSizes(planReel(reels[1].ratios), 0);
  assert.match(sizes, /^\(max-width: 479px\) \d+vw, \(max-width: 767px\) \d+vw, \(max-width: 1023px\) \d+vw, min\(\d+vw, \d+px\)$/);
});
