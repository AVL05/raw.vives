import { cinemaDepth } from "@/lib/motion/cinema";
import { gsap } from "@/lib/motion/gsap";
import type { SceneComposition } from "@/lib/series/chapters";
import type { ChapterOpening } from "@/lib/series/types";

// The movement of a series page. Everything is tied to the scroll position, so
// a jump, a return or a restored position always finds the photographs in
// place: nothing waits for a trigger to become visible. Only the plane inside a
// frame moves, never the frame, which is what anchors and focus point at.

const all = (root: Element, selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));

/** The words under a print. They follow its lower edge, so it never covers them. */
const wordsOf = (media: HTMLElement) => {
  const frame = media.closest("[data-series-photo]");
  return frame ? all(frame, "figcaption, .rv-frame__note") : [];
};

function moveOpening(root: HTMLElement, depth: number) {
  const opening = root.querySelector<HTMLElement>("[data-opening]");
  if (!opening) return;
  const [media] = all(opening, "[data-chapter-media]");
  const lines = all(opening, "[data-chapter-line]");
  // Starts where the page starts, so the first paint is already the first frame.
  const film = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: { trigger: opening, start: 0, end: "bottom top", scrub: true, invalidateOnRefresh: true },
  });
  switch (opening.dataset.opening as ChapterOpening) {
    case "projection":
      // The two halves of the title leave at different speeds.
      film.to(lines[0], { x: -90 * depth, y: -70 * depth }, 0).to(lines.slice(1), { y: -30 * depth }, 0);
      break;
    case "monument":
      // The tide rises over the stone.
      film.to(media, { y: 110 * depth }, 0).to(lines, { y: -20 * depth }, 0);
      break;
    case "encounter":
      // Words step aside, the subject comes closer.
      film.to(media, { scale: 1 + 0.12 * depth }, 0)
        .to(wordsOf(media), { y: () => media.offsetHeight * 0.06 * depth }, 0)
        .to(lines[0], { x: -120 * depth }, 0)
        .to(lines.slice(1), { x: 120 * depth }, 0);
      break;
  }
}

function moveScene(scene: HTMLElement, depth: number) {
  const media = all(scene, "[data-chapter-media]");
  const arrive = (target: HTMLElement, from: gsap.TweenVars, to: gsap.TweenVars = {}) =>
    gsap.fromTo(target, from, {
      ...to,
      ease: "none",
      scrollTrigger: { trigger: target.closest("[data-series-photo]") ?? scene, start: "top bottom", end: "top 40%", scrub: true },
    });

  switch (scene.dataset.scene as SceneComposition | undefined) {
    case "take":
      // Shutters open from the centre of the shot.
      media.forEach((item) => arrive(item, { clipPath: `inset(0% ${26 * depth}%)` }, { clipPath: "inset(0% 0%)" }));
      break;
    case "panorama":
      // The two shots meet on one horizon.
      media.forEach((item, index) => arrive(item, { xPercent: (index % 2 ? 9 : -9) * depth }, { xPercent: 0 }));
      break;
    case "monolith":
    case "scale":
      media.forEach((item) => {
        const small = item.closest('[data-role="small"]');
        // The stone rises from its base; the small print drifts past it.
        if (small) [item, ...wordsOf(item)].forEach((part) => arrive(part, { y: 130 * depth }, { y: 0 }));
        else arrive(item, { clipPath: `inset(${55 * depth}% 0% 0%)` }, { clipPath: "inset(0% 0% 0%)" });
      });
      break;
    default:
      // Each print comes in from its own side, clear of its neighbour.
      media.forEach((item, index) => {
        arrive(item, { x: (index % 2 ? -70 : 70) * depth, y: 50 * depth }, { x: 0, y: 0 });
        wordsOf(item).forEach((part) => arrive(part, { y: 50 * depth }, { y: 0 }));
      });
  }
}

export function attachChapterChoreography(root: HTMLElement, narrow: boolean) {
  const depth = cinemaDepth(narrow);
  moveOpening(root, depth);
  all(root, "[data-scene]").forEach((scene) => moveScene(scene, depth));
}
