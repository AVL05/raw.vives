const RELEASE_EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/**
 * Keeps a restored scroll position against late programmatic scrolls.
 *
 * Next's router can commit a late patch after a client navigation and re-run
 * its `#hash` scroll (`scrollIntoView` on the archive section), which would
 * move the page away from the position the archive has just restored. Once
 * the page has reached `target`, any scroll away from it that is not caused by
 * the visitor is undone. The first wheel, touch, pointer or key input hands
 * control back, so the visitor is never held in place.
 *
 * Returns a function that releases the hold.
 */
export function holdScrollPosition(target: number, tolerance = 2) {
  let armed = Math.abs(window.scrollY - target) <= tolerance;

  const onScroll = () => {
    if (Math.abs(window.scrollY - target) <= tolerance) {
      armed = true;
      return;
    }
    if (armed) window.scrollTo({ top: target, behavior: "instant" });
  };

  const release = () => {
    window.removeEventListener("scroll", onScroll);
    RELEASE_EVENTS.forEach((type) => window.removeEventListener(type, release));
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  RELEASE_EVENTS.forEach((type) => window.addEventListener(type, release, { passive: true }));
  return release;
}
