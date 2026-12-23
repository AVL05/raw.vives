import { flushSync } from "react-dom";

// The browser holds the picture on screen until the next one is ready, so there
// is never a black frame between two photographs or two modes. Where view
// transitions are missing, or motion is not wanted, the change is immediate.

let running: ViewTransition | null = null;
let arrived: (() => void) | null = null;

/** The longest a change of photograph waits for the file before showing its preview. */
const PATIENCE = 450;

function start(kind: "photo" | "mode", update: () => void | Promise<void>) {
  const allowed = typeof document.startViewTransition === "function"
    && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!allowed) {
    void update();
    return;
  }
  // A new order never waits for the previous one to finish.
  running?.skipTransition();
  const root = document.documentElement;
  root.dataset.viewerTransition = kind;
  const transition = document.startViewTransition(update);
  running = transition;
  // Resizing into full screen may skip the animation: the change still happens.
  transition.ready.catch(() => undefined);
  transition.updateCallbackDone.catch(() => undefined);
  void transition.finished.catch(() => undefined).then(() => {
    if (running !== transition) return;
    running = null;
    delete root.dataset.viewerTransition;
  });
}

/** `settled` runs with the new mode already in the document: the place to move the focus. */
export function changeMode(update: () => void, settled?: () => void) {
  start("mode", () => {
    flushSync(update);
    settled?.();
  });
}

export function changePhotograph(navigate: () => void) {
  start("photo", () => {
    navigate();
    return new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, PATIENCE);
      arrived = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  });
}

/** Called by a photograph once it can be painted. */
export function announceArrival() {
  arrived?.();
  arrived = null;
}
