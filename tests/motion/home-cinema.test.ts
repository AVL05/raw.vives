import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { cinemaDepth, cinemaMedia, isStillBelowFold } from "@/lib/motion/cinema";

const read = (path: string) => readFileSync(path, "utf8");
const choreography = read("lib/motion/home-choreography.ts");
const css = read("app/home-motion.css");

test("the choreography never runs with reduced motion or forced colours", () => {
  for (const query of Object.values(cinemaMedia)) {
    assert.match(query, /prefers-reduced-motion: no-preference/);
    assert.match(query, /forced-colors: none/);
  }
  assert.match(read("components/home/home-motion.tsx"), /media\.add\(cinemaMedia/);
});

test("narrow and wide conditions leave no fractional gap", () => {
  assert.match(cinemaMedia.wide, /width >= 900px\) and \(height > 540px/);
  assert.match(cinemaMedia.narrow, /\(\(width < 900px\) or \(height <= 540px\)\)/);
  assert.equal(cinemaDepth(false), 1);
  assert.equal(cinemaDepth(true), 0.5);
});

test("short screens show each photograph whole and hold nothing", () => {
  const acts = read("app/home-acts.css");
  assert.match(acts, /@media \(height <= 540px\)/);
  assert.match(acts, /--short-height: calc\(100svh - var\(--layout-nav-height\)/);
});

test("content already on screen is never pulled back to a start state", () => {
  assert.equal(isStillBelowFold(100, 900), false);
  assert.equal(isStillBelowFold(-400, 900), false);
  assert.equal(isStillBelowFold(880, 900), true);
  assert.equal(isStillBelowFold(2000, 900), true);
});

test("motion surfaces stay invisible without the script", () => {
  assert.match(css, /\.rv-shade \{[^}]*opacity: 0;/);
  assert.match(css, /\.rv-matte \{[^}]*display: none;/);
  assert.match(css, /\[data-cine\] \.rv-matte \{\s*display: block;/);
  assert.match(css, /\.rv-arch__light \{[^}]*visibility: hidden;/);
});

test("the only held frame is reserved by CSS and gated by preference and scripting", () => {
  assert.match(
    css,
    /@media \(width >= 900px\) and \(height > 540px\) and \(prefers-reduced-motion: no-preference\) and \(forced-colors: none\) and \(scripting: enabled\)/,
  );
  assert.equal(css.match(/position: sticky/g)?.length, 1);
  assert.doesNotMatch(choreography, /pin:\s*true|preventDefault|scrollTo\(|wheel/);
});

test("one driver, no private loops and no per-frame React state", () => {
  assert.doesNotMatch(choreography, /requestAnimationFrame|addEventListener|setInterval|useState/);
  assert.match(choreography, /dataset\.cine/);
  assert.match(choreography, /delete root\.dataset\.cine/);
  assert.match(read("app/[locale]/page.tsx"), /<HomeMotion \/>/);
});
