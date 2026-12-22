import type { DepthRegion, DepthSceneSpec } from "./optics";

/** Wide enough for soft, clean edges at full screen; a few hundred KB in GPU. */
export const depthMapWidth = 512;

const grey = (value: number) => {
  const level = Math.round(value * 255);
  return `rgb(${level} ${level} ${level})`;
};

function fill(context: CanvasRenderingContext2D, ramp: Omit<DepthRegion, "points">, width: number, height: number) {
  const gradient = context.createLinearGradient(ramp.from[0] * width, ramp.from[1] * height, ramp.to[0] * width, ramp.to[1] * height);
  for (const [offset, value] of ramp.stops) gradient.addColorStop(offset, grey(value));
  context.fillStyle = gradient;
}

/** Draws the scene's disparity as a grey image, in the photograph's own ratio. */
export function drawDepthMap(spec: DepthSceneSpec, ratio: number): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = depthMapWidth;
  canvas.height = Math.round(depthMapWidth / ratio);
  const context = canvas.getContext("2d");
  if (!context) return null;
  const { width, height } = canvas;

  fill(context, spec.base, width, height);
  context.fillRect(0, 0, width, height);

  for (const region of spec.regions) {
    fill(context, region, width, height);
    context.beginPath();
    region.points.forEach(([x, y], index) => context[index === 0 ? "moveTo" : "lineTo"](x * width, y * height));
    context.closePath();
    context.fill();
  }

  return canvas;
}
