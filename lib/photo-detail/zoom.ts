// Geometry of the enlarged photograph. Pure: no DOM. Coordinates are CSS pixels
// from the centre of the stage, where the photograph rests when it is fitted.

export type Size = { width: number; height: number };
export type Point = { x: number; y: number };
export type View = Point & { scale: number };

export const FITTED: View = { scale: 1, x: 0, y: 0 };

/** Under this gain, enlarging would not show anything the fitted photograph does not. */
const WORTH_ENLARGING = 1.08;

/** Up to one pixel of the file per CSS pixel: past that there is no detail left. */
export function maxScale(naturalWidth: number, shownWidth: number) {
  if (!(shownWidth > 0)) return 1;
  const gain = naturalWidth / shownWidth;
  return gain >= WORTH_ENLARGING ? gain : 1;
}

/** The photograph never leaves a gap at an edge it could cover. */
export function clampView(view: View, frame: Size, stage: Size, max: number): View {
  const scale = Math.min(Math.max(view.scale, 1), max);
  const limit = (shown: number, room: number) => Math.max(0, (shown * scale - room) / 2);
  const hold = (value: number, edge: number) => (edge ? Math.min(Math.max(value, -edge), edge) : 0);
  return {
    scale,
    x: hold(view.x, limit(frame.width, stage.width)),
    y: hold(view.y, limit(frame.height, stage.height)),
  };
}

/** Changes the scale while the detail under `point` stays under it. */
export function zoomAround(view: View, scale: number, point: Point): View {
  const change = scale / view.scale;
  return { scale, x: point.x - (point.x - view.x) * change, y: point.y - (point.y - view.y) * change };
}

/** A sideways flick changes photograph; a vertical or timid one does not. */
export function swipeDirection(dx: number, dy: number, elapsed: number): "previous" | "next" | null {
  const distance = Math.abs(dx);
  if (distance < Math.abs(dy) * 1.5) return null;
  if (distance < 72 && !(distance > 28 && distance / Math.max(elapsed, 1) > 0.45)) return null;
  return dx < 0 ? "next" : "previous";
}
