const VISITOR_INPUT = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

type HashTarget = { scrollIntoView: (arg?: boolean | ScrollIntoViewOptions) => void };

/**
 * Neutralises the router's late hash scroll while the archive restores a
 * returned-to position.
 *
 * After a client navigation to `/archive?…#archive`, Next can commit a late
 * router patch that runs `scrollIntoView()` on the `#archive` element (the
 * hash target), which would drag the page away from the coordinate the
 * archive has just restored. Next offers no per-navigation switch for that
 * late commit (`scroll={false}` only covers the first one), so the guard is
 * limited to that single call: it shadows `scrollIntoView` on the hash target
 * itself. Scrolling is never locked, so visitor scrolls, programmatic
 * `scrollTo` and focus-driven scrolling behave as usual.
 *
 * The guard ends, restoring the element's own method, on whichever happens
 * first: the router's call has been swallowed (the hash intent is consumed
 * once per navigation), the visitor gives input, or the caller releases it
 * (the archive unmounts or the restoration is abandoned).
 */
export function guardHashScroll(
  target: HashTarget,
  input: Pick<EventTarget, "addEventListener" | "removeEventListener"> = window,
) {
  const original = Object.getOwnPropertyDescriptor(target, "scrollIntoView");
  let active = true;

  const release = () => {
    if (!active) return;
    active = false;
    VISITOR_INPUT.forEach((type) => input.removeEventListener(type, release));
    if (original) Object.defineProperty(target, "scrollIntoView", original);
    else delete (target as Partial<HashTarget>).scrollIntoView;
  };

  Object.defineProperty(target, "scrollIntoView", {
    configurable: true,
    writable: true,
    value: release,
  });
  VISITOR_INPUT.forEach((type) => input.addEventListener(type, release, { passive: true }));

  return release;
}
