"use client";

import { clampView, FITTED, maxScale, swipeDirection, zoomAround, type Point, type View } from "@/lib/photo-detail/zoom";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

const STEP = 1.6;
const DOUBLE_TAP = 300;

// Enlarging, panning and swiping one photograph. The position is written
// straight to the element; React only hears about the scale.
export function usePhotoZoom({ stageRef, frameRef, naturalWidth, onSwipe, onTap }: {
  stageRef: RefObject<HTMLDivElement | null>;
  frameRef: RefObject<HTMLDivElement | null>;
  naturalWidth: number;
  onSwipe: (direction: "previous" | "next") => void;
  onTap: () => void;
}) {
  const view = useRef<View>(FITTED);
  const [scale, setScale] = useState(1);
  const [max, setMax] = useState(1);
  const [percent, setPercent] = useState(100);
  const handlers = useRef({ onSwipe, onTap });
  useEffect(() => { handlers.current = { onSwipe, onTap }; });

  const apply = useCallback((next: View, eased = false) => {
    const stage = stageRef.current;
    const frame = frameRef.current;
    if (!stage || !frame) return;
    const shown = { width: frame.offsetWidth, height: frame.offsetHeight };
    const limit = maxScale(naturalWidth, shown.width);
    const settled = clampView(next, shown, { width: stage.clientWidth, height: stage.clientHeight }, limit);
    view.current = settled;
    frame.dataset.eased = String(eased);
    frame.style.transform = settled.scale === 1 ? "" : `translate(${settled.x}px, ${settled.y}px) scale(${settled.scale})`;
    setScale(settled.scale);
    setMax(limit);
    setPercent(Math.round((shown.width * settled.scale * 100) / naturalWidth));
  }, [frameRef, naturalWidth, stageRef]);

  const zoomTo = useCallback((target: number, point: Point = { x: 0, y: 0 }) => {
    const frame = frameRef.current;
    if (!frame) return;
    const limit = maxScale(naturalWidth, frame.offsetWidth);
    apply(zoomAround(view.current, Math.min(Math.max(target, 1), limit), point), true);
  }, [apply, frameRef, naturalWidth]);

  const reset = useCallback(() => apply(FITTED, true), [apply]);
  const zoomIn = useCallback(() => zoomTo(view.current.scale * STEP), [zoomTo]);
  const zoomOut = useCallback(() => {
    const target = view.current.scale / STEP;
    if (target < 1.1) reset();
    else zoomTo(target);
  }, [reset, zoomTo]);
  const pan = useCallback((x: number, y: number) => {
    apply({ ...view.current, x: view.current.x + x, y: view.current.y + y }, true);
  }, [apply]);

  useEffect(() => {
    const stage = stageRef.current;
    const frame = frameRef.current;
    if (!stage || !frame) return;

    // Another mode, a rotation or the browser's bars: the same detail stays in
    // reach, inside the limits of the new size.
    const resize = new ResizeObserver(() => apply(view.current));
    resize.observe(stage);

    const pointers = new Map<number, Point>();
    let origin: { at: Point; time: number; view: View; touch: boolean } | null = null;
    let pinch: { distance: number; middle: Point; view: View } | null = null;
    let lastTap: { time: number; at: Point } | null = null;
    let moved = false;

    const locate = (event: PointerEvent | MouseEvent): Point => {
      const box = stage.getBoundingClientRect();
      return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
    };
    const toggle = (at: Point) => (view.current.scale > 1 ? reset() : zoomTo(2.5, at));
    const measure = () => {
      const [a, b] = [...pointers.values()];
      return { distance: Math.hypot(a.x - b.x, a.y - b.y), middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    };
    const hold = (at: Point, touch: boolean) => { origin = { at, time: performance.now(), view: view.current, touch }; };
    const release = () => {
      stage.dataset.dragging = "false";
      frame.style.translate = "";
    };
    // The visitor is using the browser's own zoom: its gestures come first.
    const browserZoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;
    const markBrowserZoom = () => { stage.dataset.browserZoom = String(browserZoomed()); };

    const down = (event: PointerEvent) => {
      if ((event.pointerType === "mouse" && event.button !== 0) || browserZoomed()) return;
      const at = locate(event);
      pointers.set(event.pointerId, at);
      stage.setPointerCapture(event.pointerId);
      if (pointers.size === 1) {
        moved = false;
        hold(at, event.pointerType !== "mouse");
      } else if (pointers.size === 2) {
        moved = true;
        release();
        pinch = { ...measure(), view: view.current };
      }
    };

    const move = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      const at = locate(event);
      pointers.set(event.pointerId, at);
      if (pinch && pointers.size >= 2) {
        const now = measure();
        const limit = maxScale(naturalWidth, frame.offsetWidth);
        const target = Math.min(Math.max((pinch.view.scale * now.distance) / pinch.distance, 1), limit);
        const next = zoomAround(pinch.view, target, pinch.middle);
        apply({ ...next, x: next.x + now.middle.x - pinch.middle.x, y: next.y + now.middle.y - pinch.middle.y });
        return;
      }
      if (!origin) return;
      const dx = at.x - origin.at.x;
      const dy = at.y - origin.at.y;
      if (!moved && Math.hypot(dx, dy) < 8) return;
      moved = true;
      stage.dataset.dragging = "true";
      if (view.current.scale > 1) apply({ ...origin.view, x: origin.view.x + dx, y: origin.view.y + dy });
      // Fitted: the photograph follows the finger a little, as an answer.
      else if (origin.touch && Math.abs(dx) > Math.abs(dy)) frame.style.translate = `${dx * 0.4}px`;
    };

    const up = (event: PointerEvent) => {
      if (!pointers.delete(event.pointerId)) return;
      const at = locate(event);
      if (pinch) {
        // The finger left on the glass goes on panning from where it is.
        if (pointers.size < 2) pinch = null;
        const [rest] = pointers.values();
        if (rest) hold(rest, true);
        else origin = null;
        if (view.current.scale < 1.05) reset();
        return;
      }
      const start = origin;
      origin = null;
      if (!start) return;
      release();
      if (event.type === "pointercancel") return;
      if (moved) {
        lastTap = null;
        if (start.touch && start.view.scale === 1) {
          const direction = swipeDirection(at.x - start.at.x, at.y - start.at.y, performance.now() - start.time);
          if (direction) handlers.current.onSwipe(direction);
        }
        return;
      }
      if (!start.touch) return;
      const now = performance.now();
      if (lastTap && now - lastTap.time < DOUBLE_TAP && Math.hypot(at.x - lastTap.at.x, at.y - lastTap.at.y) < 32) {
        lastTap = null;
        toggle(at);
      } else lastTap = { time: now, at };
      handlers.current.onTap();
    };

    // Only the mouse: touch has its own double tap above.
    let lastPointer = "mouse";
    const remember = (event: PointerEvent) => { lastPointer = event.pointerType; };
    const doubleClick = (event: MouseEvent) => { if (lastPointer === "mouse") toggle(locate(event)); };

    stage.addEventListener("pointerdown", remember, true);
    stage.addEventListener("pointerdown", down);
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerup", up);
    stage.addEventListener("pointercancel", up);
    stage.addEventListener("dblclick", doubleClick);
    window.visualViewport?.addEventListener("resize", markBrowserZoom);
    return () => {
      resize.disconnect();
      stage.removeEventListener("pointerdown", remember, true);
      stage.removeEventListener("pointerdown", down);
      stage.removeEventListener("pointermove", move);
      stage.removeEventListener("pointerup", up);
      stage.removeEventListener("pointercancel", up);
      stage.removeEventListener("dblclick", doubleClick);
      window.visualViewport?.removeEventListener("resize", markBrowserZoom);
    };
  }, [apply, frameRef, naturalWidth, reset, stageRef, zoomTo]);

  return { scale, percent, zoomed: scale > 1, canZoom: max > 1, atMax: scale >= max - 0.001, zoomIn, zoomOut, reset, pan };
}
