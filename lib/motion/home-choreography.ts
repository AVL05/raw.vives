import { cinemaDepth, cinemaDuration, cinemaEase, cinemaStagger, isStillBelowFold } from "@/lib/motion/cinema";
import { gsap, ScrollTrigger } from "@/lib/motion/gsap";

// Choreography of acts II to VI. The markup is complete and final without it:
// this only attaches to `data-act`, `data-cine` and composition hooks, moves
// transforms, opacity and clip paths, and leaves no trace when reverted (GSAP
// context). Call inside gsap.matchMedia so reduced motion never gets here.

const all = (root: ParentNode, selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));
const one = (root: ParentNode, selector: string) => root.querySelector<HTMLElement>(selector);

/** One-shot entrance for content that has not been painted yet. */
function enter(
  trigger: Element | null,
  build: (timeline: gsap.core.Timeline) => void,
  start = "top 86%",
) {
  if (!trigger || !isStillBelowFold(trigger.getBoundingClientRect().top, window.innerHeight)) return;
  const timeline = gsap.timeline({
    defaults: { duration: cinemaDuration.arrival, ease: cinemaEase.enter },
    scrollTrigger: { trigger, start, once: true },
  });
  build(timeline);
}

/** Scroll-linked timeline; it follows the scroll in both directions. */
function scrub(trigger: Element, start: string, end: string) {
  return gsap.timeline({
    defaults: { ease: cinemaEase.scrub },
    scrollTrigger: { trigger, start, end, scrub: true, invalidateOnRefresh: true },
  });
}

const rise = (distance: number) => ({ opacity: 0, y: distance });
const settled = { opacity: 1, y: 0, clearProps: "opacity,transform" };

/** A line rising inside its mask: a transform, so nothing is repainted. */
function unmask(timeline: gsap.core.Timeline, heading: Element | null | undefined, at: number) {
  const line = heading?.querySelector(".rv-mask > span");
  if (line) timeline.fromTo(line, { yPercent: 112 }, { yPercent: 0, clearProps: "transform" }, at);
}

function actHead(head: HTMLElement, depth: number) {
  enter(head, (timeline) => {
    const rule = one(head, ".rv-slate__rule");
    const title = one(head, "h2");
    const aside = one(head, ".rv-act-head__aside");
    if (rule) timeline.fromTo(rule, { scaleX: 0, transformOrigin: "left center" }, { scaleX: 1, clearProps: "transform" }, 0);
    unmask(timeline, title, 0.05);
    if (aside) timeline.fromTo(aside, rise(22 * depth), settled, 0.25);
  });
}

/** Large type waiting for its light: dim, and still 3:1 over the page. */
const unlit = 0.4;

// II · The Identity: the sentence is read by light (first half, the detail that
// opens inside it, second half) while the plate travels on a nearer plane.
function identity(act: HTMLElement, depth: number) {
  const title = one(act, "h2");
  const [first, second] = all(act, "[data-cine='phrase']");
  const inset = one(act, ".rv-id__inset");
  if (title && first && second && inset) {
    scrub(title, "top 94%", "top 34%")
      .fromTo(first, { opacity: unlit }, { opacity: 1, duration: 0.45 }, 0)
      .fromTo(inset, { clipPath: "inset(0% 50% 0% 50%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.35 }, 0.3)
      .fromTo(second, { opacity: unlit }, { opacity: 1, duration: 0.45 }, 0.55);
  }

  enter(one(act, ".rv-id__text"), (timeline) => {
    timeline.fromTo(all(act, ".rv-id__text > *"), rise(26 * depth), { ...settled, stagger: cinemaStagger.lines });
  });

  // Every camera rests at scale 1 where the photograph is read, so it is seen
  // whole there; scale only crops while it arrives or leaves.
  const plate = one(act, ".rv-id__plate");
  const image = plate && one(plate, "img");
  if (plate && image) {
    scrub(plate, "top bottom", "bottom top")
      .fromTo(plate, { y: 110 * depth }, { y: -70 * depth, duration: 1 }, 0)
      .fromTo(image, { scale: 1.16 }, { scale: 1, duration: 0.45 }, 0);
  }
}

export const journeySceneId = (scene: number) => `journey-scene-${scene}`;

// III · The Journey. Each scene has one camera move that belongs to its frame.
function journeyScene(scene: HTMLElement, narrow: boolean) {
  const depth = cinemaDepth(narrow);
  const composition = scene.dataset.composition;
  const box = one(scene, ".rv-act-photo");
  const image = box && one(box, "img");
  const caption = one(scene, ".rv-scene__cap");
  if (!box || !image || !caption) return;
  const shade = one(box, ".rv-shade");
  const matte = (side: string) => one(box, `.rv-matte--${side}`);
  const open = (timeline: gsap.core.Timeline, sides: string[], duration: number, at = 0) => {
    for (const side of sides) {
      const element = matte(side);
      if (!element) continue;
      const axis = side === "top" || side === "bottom" ? "scaleY" : "scaleX";
      timeline.fromTo(element, { [axis]: 1 }, { [axis]: 0, duration }, at);
    }
  };

  // Scene position, the hook the focus and depth layer (03B.4) reads with
  // ScrollTrigger.getById(journeySceneId(n)).progress: nothing is written to
  // the DOM per frame.
  ScrollTrigger.create({
    id: journeySceneId(Number(scene.dataset.journeyScene)),
    trigger: scene,
    start: "top bottom",
    end: "bottom top",
    onToggle: (self) => {
      image.style.willChange = self.isActive ? "transform" : "";
      scene.dataset.sceneState = self.isActive ? "active" : "idle";
    },
  });

  if (composition !== "monumental") {
    enter(caption, (timeline) => {
      const [slate, title, ...notes] = Array.from(caption.children);
      timeline.fromTo(slate, rise(14), settled, 0);
      unmask(timeline, title, 0.08);
      timeline.fromTo(notes, rise(18), { ...settled, stagger: cinemaStagger.lines }, 0.25);
    }, "top 90%");
  }

  // A plane that leaves the screen falls back into shadow, so the next one
  // reads as nearer. The intimate print also arrives out of the dark.
  // Counter-parallax of the caption: a wide screen only. On a narrow one the
  // caption sits under its photograph and the drift is work nobody sees.
  const drift = (from: number, to: number) => {
    if (!narrow) scrub(scene, "top bottom", "bottom top").fromTo(caption, { y: from }, { y: to });
  };

  const leave = () => {
    if (shade) scrub(box, "center 30%", "bottom top").fromTo(shade, { opacity: 0 }, { opacity: 0.62 });
  };

  if (composition === "framed") {
    const push = scrub(box, "top 96%", "center 52%");
    open(push, ["top", "bottom", "left", "right"], 1);
    push.fromTo(image, { scale: 1.2 }, { scale: 1, duration: 1 }, 0);
    drift(70, -40);
    leave();
  }

  if (composition === "vertical") {
    const curtain = scrub(box, "top 94%", "top 34%");
    open(curtain, ["top", "bottom"], 1);
    // A walk forward along the boardwalk, towards its vanishing point, once the
    // whole frame has been seen.
    scrub(box, "top bottom", "bottom top").fromTo(
      image,
      { scale: 1, transformOrigin: "46% 62%" },
      { scale: narrow ? 1.12 : 1.2, transformOrigin: "46% 62%", duration: 0.44 },
      0.56,
    );
    drift(130, -110);
    leave();
  }

  if (composition === "intimate" && shade) {
    // Contemplation: nothing travels, only the light comes and goes. Never
    // above scale 1, the print is already at its true size.
    scrub(scene, "top bottom", "bottom top")
      .fromTo(shade, { opacity: 0.9 }, { opacity: 0, duration: 0.3, ease: cinemaEase.light }, 0.18)
      .to(shade, { opacity: 0.78, duration: 0.28, ease: cinemaEase.light }, 0.66)
      .set({}, {}, 1);
    scrub(box, "top bottom", "center center").fromTo(image, { scale: 0.93 }, { scale: 1 });
  }

  if (composition === "monumental") {
    // The photograph breaks its frame: it arrives as a framed print and opens
    // to the whole screen while the view pulls back to it.
    const wide = !narrow;
    const breakOut = wide
      ? scrub(scene, "top 75%", "bottom bottom")
      : scrub(box, "top 92%", "center 46%");
    open(breakOut, ["top", "bottom", "left", "right"], 0.72);
    breakOut.fromTo(image, { scale: wide ? 1.28 : 1.2 }, { scale: 1, duration: 1 }, 0);
    if (wide) {
      breakOut.fromTo(caption, { opacity: 0, y: 48 }, { opacity: 1, y: 0, duration: 0.22 }, 0.66);
    } else {
      enter(caption, (timeline) => timeline.fromTo(caption, rise(24), settled), "top 92%");
    }
    if (shade) scrub(scene, "bottom bottom", "bottom top").fromTo(shade, { opacity: 0 }, { opacity: 0.55 });
  }

  if (composition === "nocturne") {
    // The sky turns, stands level and whole in the middle of the screen, and
    // turns on. The scale always covers the corners of the rotation. It grows
    // from near the right edge, where the signature is printed, so the
    // signature stays inside the frame all the way through.
    const transformOrigin = "94% 50%";
    scrub(box, "top bottom", "bottom top")
      .fromTo(
        image,
        { rotation: 1.8 * depth, scale: 1.18, transformOrigin },
        { rotation: 0, scale: 1, transformOrigin, duration: 0.48 },
        0,
      )
      .to(image, { rotation: -1 * depth, scale: 1.08, duration: 0.42 }, 0.58);
    if (shade) scrub(box, "top bottom", "center 55%").fromTo(shade, { opacity: 0.82 }, { opacity: 0 });
  }
}

// IV · The Chapters: one way of arriving per series.
function chapter(chapter: HTMLElement, depth: number) {
  const composition = chapter.dataset.composition;
  const numeral = one(chapter, ".rv-chap__numeral");
  const text = one(chapter, ".rv-chap__text");

  enter(text, (timeline) => {
    if (!text) return;
    const lines = Array.from(text.children).filter((child) => child !== numeral);
    unmask(timeline, numeral, 0);
    lines.forEach((line, index) => {
      const at = 0.12 + index * cinemaStagger.lines;
      // The title holds the link stretched over the chapter, so only the words
      // inside it move: a transform or opacity on an ancestor of the link would
      // shrink it or sink it under the photographs while it arrives.
      if (line.querySelector("a")) unmask(timeline, line, at);
      else timeline.fromTo(line, rise(24 * depth), settled, at);
    });
  });

  if (composition === "strip") {
    // A night on film: the cover is wiped in and the contact strip runs past.
    const cover = one(chapter, ".rv-chap__frame--cover");
    const coverImage = cover && one(cover, "img");
    const wipe = cover && one(cover, ".rv-matte--wipe");
    const row = one(chapter, ".rv-chap__stage .rv-chap__row");
    if (cover && coverImage && wipe) {
      scrub(cover, "top 92%", "top 30%")
        .fromTo(wipe, { scaleX: 1 }, { scaleX: 0 }, 0)
        .fromTo(coverImage, { scale: 1.18 }, { scale: 1 }, 0);
    }
    if (row) scrub(chapter, "top bottom", "bottom top").fromTo(row, { x: 150 * depth }, { x: -60 * depth });
  }

  if (composition === "mosaic" && depth < 1) {
    // Narrow: the frames arrive once, one after another.
    enter(one(chapter, ".rv-chap__frame--cover"), (timeline) => {
      timeline.fromTo(all(chapter, ".rv-chap__frame"), rise(40), { ...settled, stagger: cinemaStagger.prints });
    });
  }

  if (composition === "mosaic" && depth === 1) {
    // Rocks at different distances: each frame drifts at its own speed. Wide
    // screens only; stacked on a narrow one they would just cover the text.
    const travel: Array<[string, number]> = [["cover", 24], ["a", 84], ["b", 52], ["c", 128]];
    for (const [slot, distance] of travel) {
      const frame = one(chapter, `.rv-chap__frame--${slot}`);
      if (frame) scrub(chapter, "top bottom", "bottom top").fromTo(frame, { y: distance }, { y: -distance * 0.6 });
    }
  }

  if (composition === "intimate") {
    // Small prints set down on the table, one after another.
    const frames = all(chapter, ".rv-chap__frame");
    const tilt = [-3.2, 2.4, -1.8];
    enter(one(chapter, ".rv-chap__row"), (timeline) => {
      timeline.fromTo(
        frames,
        { opacity: 0, scale: 0.86, y: 56 * depth, rotation: (index: number) => tilt[index % tilt.length] },
        { opacity: 1, scale: 1, y: 0, rotation: 0, stagger: cinemaStagger.prints, clearProps: "opacity,transform" },
      );
    }, "top 80%");
  }
}

// V · The Archive: the light table switches on once. One surface moves, not
// twenty photographs.
function archive(act: HTMLElement) {
  const stage = one(act, ".rv-arch__stage");
  const light = stage && one(stage, ".rv-arch__light");
  if (!stage || !light || !isStillBelowFold(stage.getBoundingClientRect().top, window.innerHeight)) return;
  gsap.set(light, { autoAlpha: 1, xPercent: 0 });
  gsap.to(light, {
    xPercent: 101,
    duration: cinemaDuration.sweep,
    ease: cinemaEase.light,
    scrollTrigger: { trigger: stage, start: "top 78%", once: true },
    onComplete: () => gsap.set(light, { autoAlpha: 0 }),
  });
}

// VI · The Author: the two halves of the name meet, the credits roll, and the
// last photograph lights up while the view withdraws.
function author(act: HTMLElement, depth: number) {
  const name = one(act, ".rv-author__name");
  const [given, family] = all(act, "[data-cine='name']");
  if (name && given && family) {
    scrub(name, "top 96%", "top 36%")
      .fromTo(given, { x: -30 * depth, opacity: unlit }, { x: 0, opacity: 1 }, 0)
      .fromTo(family, { x: 96 * depth, opacity: unlit }, { x: 0, opacity: 1 }, 0);
  }
  enter(one(act, ".rv-author__bio"), (timeline) => {
    timeline.fromTo(one(act, ".rv-author__bio"), rise(28 * depth), settled);
  });
  const credits = one(act, ".rv-author__credits");
  enter(credits, (timeline) => {
    timeline.fromTo(all(act, ".rv-credits__roll > div"), rise(20), { ...settled, stagger: cinemaStagger.prints });
  }, "top 90%");
}

function closing(act: HTMLElement) {
  const image = one(act, ".rv-closing__photo img");
  const shade = one(act, ".rv-shade");
  if (image) scrub(act, "top bottom", "bottom bottom").fromTo(image, { scale: 1.22 }, { scale: 1 });
  // One single exposure, like the sky lit by the bolt: no flicker.
  enter(act, (timeline) => {
    if (shade) timeline.fromTo(shade, { opacity: 0.78 }, { opacity: 0, duration: 0.9, ease: "power4.out" }, 0);
    const title = one(act, ".rv-closing__title");
    unmask(timeline, title, 0.2);
    timeline.fromTo([one(act, ".rv-closing__lead"), one(act, ".rv-closing__body a")], rise(18), { ...settled, stagger: cinemaStagger.lines }, 0.45);
  }, "top 58%");
}

/** How far ahead a piece is wired up: more than a screen before it shows. */
const attachMargin = "120% 0px";

export function attachHomeChoreography(root: HTMLElement, narrow: boolean, context: gsap.Context) {
  const depth = cinemaDepth(narrow);
  // One entry per piece that can be wired on its own: small units, so that no
  // wiring is a long task on a slow phone.
  const pieces: Array<[string, (element: HTMLElement) => void]> = [
    [".rv-act-head", (element) => actHead(element, depth)],
    ["[data-act='identity']", (element) => identity(element, depth)],
    [".rv-scene", (element) => journeyScene(element, narrow)],
    [".rv-chap", (element) => chapter(element, depth)],
    ["[data-act='archive']", archive],
    ["[data-act='author']", (element) => author(element, depth)],
    ["[data-act='closing']", closing],
  ];

  // Each piece is wired when the visitor gets near it, not all at hydration: the
  // start-up work stays small and nothing far away is being scrubbed. The
  // tweens join the matchMedia context, so reverting it removes them too.
  const builders = new Map<Element, () => void>();
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const build = builders.get(entry.target);
        if (build) context.add(build);
      }
    },
    { rootMargin: attachMargin },
  );

  root.dataset.cine = narrow ? "narrow" : "wide";
  for (const [selector, build] of pieces) {
    for (const element of all(root, selector)) {
      builders.set(element, () => build(element));
      observer.observe(element);
    }
  }

  return () => {
    observer.disconnect();
    delete root.dataset.cine;
    for (const scene of all(root, ".rv-scene")) {
      delete scene.dataset.sceneState;
      const image = one(scene, "img");
      if (image) image.style.willChange = "";
    }
  };
}
