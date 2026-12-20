import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { REEL_BREAKPOINTS, type ReelBreakpoint } from "@/lib/series/reel-rows";

/**
 * The `.rv-strip__break` media queries decide which row plan is active. Browser
 * zoom produces fractional CSS widths (200 % on a 959px window is 479.5px), so
 * any gap between two queries — `max-width: 479px` next to `min-width: 480px` —
 * leaves a width with no plan at all and the reel collapses into one row.
 */
const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

/** Viewport widths where each plan starts; the single source of the expectation. */
const EXPECTED_START: Record<ReelBreakpoint, number> = { sm: 0, md: 480, lg: 768, xl: 1024 };

type Query = { plan: ReelBreakpoint; condition: string };

function planQueries(): Query[] {
  const queries: Query[] = [];
  const pattern = /@media\s+([^{]+?)\s*\{\s*\.rv-strip__break\[data-break~="(\w+)"\]/g;
  for (const match of css.matchAll(pattern)) {
    queries.push({ plan: match[2] as ReelBreakpoint, condition: match[1].trim() });
  }
  return queries;
}

const px = (value: string) => Number.parseFloat(value);

/** Evaluates the width features this stylesheet uses (legacy and range syntax). */
function matches(condition: string, width: number): boolean {
  return condition.split(/\s+and\s+/).every((part) => {
    const feature = /^\((.+)\)$/.exec(part.trim());
    assert.ok(feature, `unsupported media condition: ${condition}`);
    const body = feature[1].trim();

    const legacy = /^(min|max)-width:\s*([\d.]+)px$/.exec(body);
    if (legacy) return legacy[1] === "min" ? width >= px(legacy[2]) : width <= px(legacy[2]);

    // Range syntax: `width < N`, `width >= N`, `N <= width < M` …
    const tokens = body.match(/[\d.]+px|<=|>=|<|>|=|width/g);
    assert.ok(tokens && tokens.includes("width"), `unsupported media condition: ${condition}`);
    const value = (token: string) => (token === "width" ? width : px(token));
    const compare = (left: number, operator: string, right: number) =>
      operator === "<" ? left < right : operator === "<=" ? left <= right : operator === ">" ? left > right : operator === ">=" ? left >= right : left === right;
    for (let index = 1; index < tokens.length; index += 2) {
      if (!compare(value(tokens[index - 1]), tokens[index], value(tokens[index + 1]))) return false;
    }
    return true;
  });
}

function activePlans(width: number) {
  return planQueries().filter((query) => matches(query.condition, width)).map((query) => query.plan);
}

test("every reel plan is activated by exactly one media query", () => {
  const queries = planQueries();
  assert.deepEqual(queries.map((query) => query.plan), REEL_BREAKPOINTS);
});

test("exactly one plan is active at every width, fractional ones included", () => {
  // 0.125px steps cover zoom levels (x.5, x.25 …) as well as the boundaries.
  for (let width = 280; width <= 1600; width += 0.125) {
    const active = activePlans(width);
    assert.equal(active.length, 1, `${width}px activates [${active.join(", ")}]`);
  }
});

test("the active plan follows the documented ranges", () => {
  const starts = REEL_BREAKPOINTS.map((plan) => [plan, EXPECTED_START[plan]] as const);
  for (const [index, [plan, start]] of starts.entries()) {
    const end = starts[index + 1]?.[1] ?? Number.POSITIVE_INFINITY;
    assert.deepEqual(activePlans(start), [plan], `${plan} starts at ${start}px`);
    if (Number.isFinite(end)) {
      assert.deepEqual(activePlans(end - 0.5), [plan], `${plan} still active at ${end - 0.5}px`);
      assert.deepEqual(activePlans(end - 0.001), [plan], `${plan} still active at ${end - 0.001}px`);
    }
  }
});

test("the 200 % zoom widths that used to drop every plan are covered", () => {
  assert.deepEqual(activePlans(479.5), ["sm"]);
  assert.deepEqual(activePlans(767.5), ["md"]);
  assert.deepEqual(activePlans(1023.5), ["lg"]);
});
