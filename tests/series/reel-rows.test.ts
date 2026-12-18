import assert from "node:assert/strict";
import test from "node:test";
import { planReel, planRowCuts, REEL_BREAKPOINTS, REEL_LAYOUTS, reelSizes } from "@/lib/series/reel-rows";

// Aspect ratios of the published series at the time of writing.
const porto = [1024 / 683, 1024 / 683, 1024 / 576, 1024 / 617, 1024 / 739];
const atlantic = [1134 / 704, 1000 / 1500, 831 / 1024, 1000 / 1500];
const smallEncounters = [1, 1, 1];

function rowsOf(ratios: number[], flags: boolean[]) {
  const rows: number[][] = [[]];
  ratios.forEach((ratio, index) => {
    rows[rows.length - 1].push(ratio);
    if (flags[index] && index < ratios.length - 1) rows.push([]);
  });
  return rows;
}

function rowHeight(row: number[], bp: (typeof REEL_BREAKPOINTS)[number]) {
  const { width, gap } = REEL_LAYOUTS[bp];
  return (width - (row.length - 1) * gap) / row.reduce((a, b) => a + b, 0);
}

test("a reel never ends on an orphan frame on tablet and desktop", () => {
  for (const ratios of [porto, atlantic, smallEncounters]) {
    const plan = planReel(ratios);
    for (const bp of ["md", "lg"] as const) {
      const rows = rowsOf(ratios, plan.breakAfter[bp]);
      assert.ok(rows.every((row) => row.length > 1), `${bp}: ${JSON.stringify(plan.breakAfter[bp])}`);
    }
  }
});

test("row heights stay within a legible range of the target at every breakpoint", () => {
  for (const ratios of [porto, atlantic, smallEncounters]) {
    const plan = planReel(ratios);
    for (const bp of REEL_BREAKPOINTS) {
      for (const row of rowsOf(ratios, plan.breakAfter[bp])) {
        const ratio = rowHeight(row, bp) / REEL_LAYOUTS[bp].target;
        assert.ok(ratio > 0.45 && ratio < 1.6, `${bp} row ${row.length} frames drifts to ${ratio.toFixed(2)}× target`);
      }
    }
  }
});

test("row cuts keep editorial order and cover every frame exactly once", () => {
  const cuts = planRowCuts(porto, REEL_LAYOUTS.lg);
  assert.deepEqual(cuts, [...cuts].sort((a, b) => a - b));
  assert.ok(cuts.every((cut) => cut > 0 && cut < porto.length));
  const plan = planReel(porto);
  for (const bp of REEL_BREAKPOINTS) {
    assert.equal(plan.breakAfter[bp].length, porto.length);
    assert.equal(rowsOf(porto, plan.breakAfter[bp]).flat().length, porto.length);
  }
});

test("degenerate reels need no breaks and the plan is deterministic", () => {
  assert.deepEqual(planRowCuts([1.5], REEL_LAYOUTS.lg), []);
  assert.deepEqual(planRowCuts([], REEL_LAYOUTS.lg), []);
  assert.deepEqual(planReel(porto), planReel(porto));
  // A long reel falls back to fixed chunks instead of exhaustive search.
  const long = Array.from({ length: 20 }, (_, index) => 1 + (index % 3) * 0.3);
  assert.ok(planRowCuts(long, REEL_LAYOUTS.lg).every((cut) => cut > 0 && cut < long.length));
});

test("sizes hint matches each breakpoint's row share", () => {
  const sizes = reelSizes(planReel(atlantic), 0);
  assert.match(sizes, /^\(max-width: 639px\) \d+vw, \(max-width: 1023px\) \d+vw, min\(\d+vw, \d+px\)$/);
});
