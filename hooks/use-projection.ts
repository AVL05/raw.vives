"use client";

import { getViewerState, setViewerState } from "@/lib/photo-detail/viewer-state";
import { changeMode } from "@/lib/photo-detail/viewer-transition";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

type FullscreenDocument = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type FullscreenRoot = HTMLElement & { webkitRequestFullscreen?: () => void };

const IDLE = 2800;
let mounted = 0;

const fullscreenElement = () => document.fullscreenElement ?? (document as FullscreenDocument).webkitFullscreenElement ?? null;

function enterFullscreen() {
  // The root element, not the viewer: it survives the change of photograph.
  const root = document.documentElement as FullscreenRoot;
  try {
    if (root.requestFullscreen) void root.requestFullscreen({ navigationUI: "hide" }).catch(() => undefined);
    else root.webkitRequestFullscreen?.();
  } catch {
    // Without full screen the projection still covers the whole window.
  }
}

function leaveFullscreen() {
  if (!fullscreenElement()) return;
  const page = document as FullscreenDocument;
  if (page.exitFullscreen) void page.exitFullscreen().catch(() => undefined);
  else page.webkitExitFullscreen?.();
}

/** Everything outside the viewer is out of reach while it covers the window. */
function isolate(viewer: HTMLElement) {
  const changed: HTMLElement[] = [];
  for (let node: HTMLElement | null = viewer; node && node !== document.body; node = node.parentElement) {
    for (const sibling of node.parentElement?.children ?? []) {
      if (sibling === node || !(sibling instanceof HTMLElement) || sibling.inert) continue;
      if (/^(SCRIPT|STYLE|LINK|NEXT-ROUTE-ANNOUNCER)$/.test(sibling.tagName)) continue;
      sibling.inert = true;
      changed.push(sibling);
    }
  }
  return () => changed.forEach((element) => { element.inert = false; });
}

// Pure Projection: the photograph alone, in native full screen where there is
// one. The controls withdraw after a pause and come back with any sign of the
// visitor: pointer, touch, key or focus.
export function useProjection(viewerRef: RefObject<HTMLElement | null>, projecting: boolean, lockScroll: (source: string) => () => void) {
  const [controls, setControls] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Safari does not focus a button that is pressed; the keyboard needs a place to go on from.
  const focusToggle = useCallback(() => {
    viewerRef.current?.querySelector<HTMLElement>("[data-projection-toggle]")?.focus({ preventScroll: true });
  }, [viewerRef]);
  const enter = useCallback(() => {
    enterFullscreen();
    changeMode(() => setViewerState({ projecting: true, behind: false }), focusToggle);
  }, [focusToggle]);
  const exit = useCallback(() => {
    leaveFullscreen();
    if (getViewerState().projecting) changeMode(() => setViewerState({ projecting: false }), focusToggle);
  }, [focusToggle]);

  const wake = useCallback(() => {
    setControls(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const bar = viewerRef.current?.querySelector("[data-viewer-controls]");
      if (bar?.querySelector(":focus-visible") || bar?.matches(":hover")) return;
      setControls(false);
    }, IDLE);
  }, [viewerRef]);

  const toggleControls = useCallback(() => {
    clearTimeout(timer.current);
    setControls((shown) => {
      if (!shown) wake();
      return !shown;
    });
  }, [wake]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!projecting || !viewer) return;
    const restore = isolate(viewer);
    const unlock = lockScroll("photo-projection");
    wake();
    const onPointer = (event: PointerEvent) => { if (event.pointerType === "mouse") wake(); };
    // The browser closed full screen by itself (Escape, a system gesture).
    const onFullscreen = () => { if (!fullscreenElement()) exit(); };
    window.addEventListener("pointermove", onPointer);
    window.addEventListener("keydown", wake);
    viewer.addEventListener("focusin", wake);
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("webkitfullscreenchange", onFullscreen);
    return () => {
      restore();
      unlock();
      clearTimeout(timer.current);
      setControls(true);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("keydown", wake);
      viewer.removeEventListener("focusin", wake);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("webkitfullscreenchange", onFullscreen);
    };
  }, [exit, lockScroll, projecting, viewerRef, wake]);

  // Leaving for a page without a photograph ends the projection.
  useEffect(() => {
    mounted += 1;
    return () => {
      mounted -= 1;
      setTimeout(() => {
        if (mounted) return;
        leaveFullscreen();
        setViewerState({ projecting: false, behind: false });
      }, 500);
    };
  }, []);

  return { controls: !projecting || controls, enter, exit, toggleControls };
}
