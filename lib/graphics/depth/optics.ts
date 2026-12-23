// Cinematic Depth (Fase 03B.4): what the lens does, as pure data.
//
// Each scene that gets the graphics layer describes its own depth, hand drawn
// in the photograph's coordinates (0–1, origin top left), and how focus travels
// while the photograph arrives. Depth is *disparity*: 1 is the nearest plane,
// 0 is infinity, which is what a thin lens blurs proportionally to.
//
// The one rule: at `progress === 1`, the reading position, nothing is left of
// the effect and the approved <img> is what the visitor sees.

export type Point = readonly [x: number, y: number];

export type DepthRegion = {
  points: readonly Point[];
  /** Disparity ramp across the region, as [offset 0–1, disparity 0–1]. */
  from: Point;
  to: Point;
  stops: readonly (readonly [number, number])[];
};

export type DepthSceneSpec = {
  photoId: number;
  /** Whether the effect still reads in the narrow (stacked, cropped) layout. */
  narrow: boolean;
  /** Ground and sky: the whole frame, painted before the regions. */
  base: Omit<DepthRegion, "points">;
  regions: readonly DepthRegion[];
  /** The author's signature: its letters are never blurred. [x0, y0, x1, y1] */
  signature: readonly [number, number, number, number];
  /** Largest blur radius, as a fraction of the photograph's width. */
  blur: number;
  /** How much nearer planes grow while the view still has to withdraw. */
  dolly: number;
  /** Still point of the withdrawal, on the horizon. */
  centre: Point;
  focus: {
    near: number;
    far: number;
    /** The lens opening, travelling and closing again, as spans of progress. */
    open: readonly [number, number];
    pull: readonly [number, number];
    stop: readonly [number, number];
  };
};

export type Optics = {
  /** Disparity in focus. */
  focus: number;
  /** 1 wide open, 0 everything sharp. */
  aperture: number;
  /** 1 at the far end of the withdrawal, 0 at rest. */
  dolly: number;
};

const flat = (value: number): Pick<DepthRegion, "from" | "to" | "stops"> => ({
  from: [0, 0],
  to: [0, 1],
  stops: [[0, value], [1, value]],
});

export const depthScenes: readonly DepthSceneSpec[] = [
  {
    // The lake between two slopes. The ground is one receding plane from the
    // meadow to the horizon; the slopes recede towards the middle; sky is far.
    photoId: 56,
    // The tall mobile crop drops the rock and the caption covers the meadow:
    // without a near subject the focus pull only reads as a soft photograph.
    narrow: false,
    base: {
      from: [0, 0],
      to: [0, 1],
      // The near meadow stops short of 1: a landscape lens keeps it readable.
      stops: [[0, 0], [0.52, 0], [0.6, 0.04], [0.72, 0.22], [0.8, 0.36], [1, 0.62]],
    },
    regions: [
      {
        // Left slope.
        points: [[0, 0.04], [0.025, 0.1], [0.081, 0.322], [0.2, 0.45], [0.3, 0.535], [0.41, 0.57], [0.53, 0.61], [0.45, 0.628], [0.37, 0.662], [0.25, 0.71], [0, 0.722]],
        from: [0, 0],
        to: [0.52, 0],
        stops: [[0, 0.22], [1, 0.05]],
      },
      {
        // Right cliff and its scree.
        points: [[0.88, 0], [0.767, 0.2], [0.68, 0.33], [0.633, 0.47], [0.6, 0.555], [0.573, 0.59], [0.57, 0.61], [0.66, 0.628], [0.78, 0.66], [0.9, 0.68], [1, 0.69], [1, 0]],
        from: [0.57, 0],
        to: [1, 0],
        stops: [[0, 0.05], [1, 0.22]],
      },
      {
        // The split rock on the near shore.
        points: [[0.257, 0.775], [0.268, 0.74], [0.29, 0.72], [0.315, 0.722], [0.333, 0.778], [0.29, 0.79]],
        ...flat(0.4),
      },
    ],
    signature: [0.965, 0.36, 1, 0.645],
    // Small on purpose: much more and a landscape turns into a model.
    blur: 0.0065,
    dolly: 0.05,
    centre: [0.5, 0.6],
    // The frame arrives sharp. Once it is whole and held, focus sits on the
    // rock, travels to the far ridge and the lens closes down.
    focus: { near: 0.4, far: 0.02, open: [0.24, 0.5], pull: [0.58, 0.82], stop: [0.82, 0.97] },
  },
  {
    // Star trails over a balcony. Two planes: the rail an arm's length away and
    // everything else at infinity. A rack focus from one to the other.
    photoId: 59,
    narrow: true,
    base: flat(0),
    regions: [
      { points: [[0, 0.722], [1, 0.714], [1, 0.878], [0, 0.882]], ...flat(1) },
      { points: [[0.026, 0.876], [0.11, 0.876], [0.099, 1], [0.014, 1]], ...flat(1) },
      { points: [[0.302, 0.876], [0.382, 0.876], [0.378, 1], [0.299, 1]], ...flat(1) },
      { points: [[0.567, 0.876], [0.645, 0.876], [0.647, 1], [0.569, 1]], ...flat(1) },
      { points: [[0.795, 0.876], [0.905, 0.876], [0.913, 1], [0.806, 1]], ...flat(1) },
    ],
    signature: [0.965, 0.355, 1, 0.66],
    blur: 0.009,
    dolly: 0,
    centre: [0.5, 0.5],
    focus: { near: 1, far: 0, open: [-1, 0], pull: [0.22, 0.64], stop: [0.72, 0.96] },
  },
];

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export const smoothstep = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** The lens at a point of the arrival. Pure, so scrolling back retraces it. */
export function opticsAt(spec: DepthSceneSpec, progress: number): Optics {
  const p = clamp(progress);
  const { near, far, open, pull, stop } = spec.focus;
  return {
    focus: near + (far - near) * smoothstep(pull[0], pull[1], p),
    aperture: smoothstep(open[0], open[1], p) * (1 - smoothstep(stop[0], stop[1], p)),
    dolly: spec.dolly > 0 ? 1 - smoothstep(0, stop[1], p) : 0,
  };
}

/**
 * How visible the graphics layer is. It reaches exactly 0 before the effect
 * does, so the handover to the <img> has nothing left to show a difference.
 */
export const presenceAt = (optics: Optics) => smoothstep(0.015, 0.09, Math.max(optics.aperture, optics.dolly));

/** Scroll positions where the arrival starts and where the photograph is read. */
export function arrivalRange(
  composition: "monumental" | "nocturne",
  narrow: boolean,
  geometry: { sceneTop: number; sceneHeight: number; boxTop: number; boxHeight: number; viewport: number },
): [start: number, read: number] {
  const { sceneTop, sceneHeight, boxTop, boxHeight, viewport } = geometry;
  if (composition === "monumental") {
    // Same span as the frame breaking open (lib/motion/home-choreography.ts).
    return narrow
      ? [boxTop - viewport * 0.92, boxTop + boxHeight / 2 - viewport * 0.46]
      : [sceneTop - viewport * 0.75, sceneTop + sceneHeight - viewport];
  }
  // From the moment most of the photograph is on screen until it is centred.
  return [boxTop + boxHeight * 0.75 - viewport, boxTop + boxHeight / 2 - viewport / 2];
}

export const progressAt = (scroll: number, [start, read]: [number, number]) =>
  read > start ? clamp((scroll - start) / (read - start)) : 1;
