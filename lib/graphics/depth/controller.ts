import { getCoverTransform } from "@/lib/graphics/cover";
import { gsap, ScrollTrigger } from "@/lib/motion/gsap";
import { journeySceneId } from "@/lib/motion/home-choreography";
import { drawDepthMap } from "./depth-map";
import { arrivalRange, depthScenes, opticsAt, presenceAt, progressAt, type DepthSceneSpec } from "./optics";
import { createDepthRenderer, type DepthRenderer, type SceneTextures } from "./renderer";

// Puts a canvas over the approved <img> of a scene while its photograph
// arrives, and makes it transparent where the photograph is read. The DOM
// photograph never leaves: every failure below simply leaves it showing.
//
// One canvas and context per scene (two at most), created where they stay:
// WebKit stops compositing a WebGL canvas that is moved to another box. Only
// one scene is ever arriving, so only one of them draws.

/**
 * The canvas follows the density of the screen, never below 1.5 and never above
 * 3. A canvas at 1:1 comes out visibly softer than the <img> under it, because
 * the camera transform resamples it; and at a fixed 1.5 a phone of density 2.6
 * to 3 kept only a quarter to a third of the fine detail of the star trails.
 */
const minRatio = 1.5;
const maxRatio = 3;
const maxPixels = 2_400_000;
/** Scenes within this distance keep their textures. */
const nearMargin = "150% 0px";

type Layer = {
  canvas: HTMLCanvasElement;
  renderer: DepthRenderer | null;
  lost: boolean;
  losses: number;
  /** What the canvas currently holds, to draw only when something changes. */
  drawn: string;
  detach: () => void;
};

type Scene = {
  spec: DepthSceneSpec;
  element: HTMLElement;
  box: HTMLElement;
  image: HTMLImageElement;
  composition: "monumental" | "nocturne";
  near: boolean;
  loading: boolean;
  /** Asked to load while it was already loading. */
  again: boolean;
  layer: Layer | null;
  textures: SceneTextures | null;
  /** A canvas never takes over a photograph the visitor is already looking at. */
  armed: boolean;
};

function findScenes(root: HTMLElement, narrow: boolean): Scene[] {
  return depthScenes.filter((spec) => spec.narrow || !narrow).flatMap((spec) => {
    const box = root.querySelector<HTMLElement>(`.rv-scene [data-photo-plane="${spec.photoId}"]`);
    const element = box?.closest<HTMLElement>(".rv-scene");
    const image = box?.querySelector("img");
    const composition = element?.dataset.composition;
    if (!box || !element || !image || (composition !== "monumental" && composition !== "nocturne")) return [];
    return [{ spec, element, box, image, composition, near: false, loading: false, again: false, layer: null, textures: null, armed: false }];
  });
}

/** Canvas size for a box of this CSS size. */
function canvasSize(width: number, height: number) {
  // Device density, so a phone does not get a canvas softer than its <img>.
  const density = Math.min(maxRatio, Math.max(minRatio, window.devicePixelRatio || 1));
  const ratio = Math.min(density, Math.sqrt(maxPixels / (width * height)));
  return [Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio))] as const;
}

/** Hands the context back at once instead of waiting for garbage collection. */
function free(canvas: HTMLCanvasElement, renderer: DepthRenderer) {
  renderer.dispose();
  canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
}

const position = (value: string | undefined) => {
  const percent = Number.parseFloat(value ?? "");
  return value?.endsWith("%") && Number.isFinite(percent) ? percent / 100 : 0.5;
};

export function attachDepth(root: HTMLElement, narrow: boolean) {
  const scenes = findScenes(root, narrow);
  if (scenes.length === 0) return () => undefined;

  let disposed = false;
  let ticking = false;

  const mark = (scene: Scene, state: "ready" | "off") => {
    scene.element.dataset.depth = state;
  };

  const hide = (layer: Layer) => {
    if (layer.canvas.style.opacity !== "0") layer.canvas.style.opacity = "0";
    layer.drawn = "";
  };

  /** Releases a scene's graphics for good: textures, programs and context. */
  const destroy = (scene: Scene) => {
    const layer = scene.layer;
    if (!layer) return;
    layer.detach();
    if (layer.renderer) {
      if (scene.textures) layer.renderer.release(scene.textures);
      free(layer.canvas, layer.renderer);
    }
    layer.canvas.remove();
    scene.layer = null;
    scene.textures = null;
  };

  const giveUp = (scene: Scene) => {
    destroy(scene);
    mark(scene, "off");
    if (!scenes.some((candidate) => candidate.textures)) stop();
  };

  /**
   * The graphics could not produce a valid frame. The canvas goes invisible in
   * the same task, so that frame is never painted, and the scene stays with its
   * photograph. A lost context is not such a failure: it may be restored.
   */
  const fail = (scene: Scene) => {
    const layer = scene.layer;
    if (!layer) return;
    hide(layer);
    if (!layer.canvas.getContext("webgl2")?.isContextLost()) giveUp(scene);
  };

  function createLayer(scene: Scene): Layer {
    const canvas = document.createElement("canvas");
    canvas.className = "rv-depth";
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.opacity = "0";

    const onLost = (event: Event) => {
      event.preventDefault();
      layer.lost = true;
      layer.losses += 1;
      // The handles belong to the dead context.
      layer.renderer = null;
      scene.textures = null;
      scene.armed = false;
      delete scene.element.dataset.depth;
      hide(layer);
    };
    const onRestored = () => {
      layer.lost = false;
      // A device that keeps losing the context is left with the photographs.
      if (layer.losses > 2) return giveUp(scene);
      if (scene.near) void load(scene);
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);

    const layer: Layer = {
      canvas,
      renderer: null,
      lost: false,
      losses: 0,
      drawn: "",
      detach: () => {
        canvas.removeEventListener("webglcontextlost", onLost);
        canvas.removeEventListener("webglcontextrestored", onRestored);
      },
    };
    scene.image.after(canvas);
    return layer;
  }

  const measure = (scene: Scene) => {
    const trigger = ScrollTrigger.getById(journeySceneId(Number(scene.element.dataset.journeyScene)));
    if (!trigger) return null;
    const viewport = window.innerHeight;
    const sceneTop = trigger.start + viewport;
    const sceneRect = scene.element.getBoundingClientRect();
    const boxRect = scene.box.getBoundingClientRect();
    const geometry = {
      sceneTop,
      sceneHeight: sceneRect.height,
      // Only read where the box is not sticky (arrivalRange ignores it there).
      boxTop: sceneTop + (boxRect.top - sceneRect.top),
      boxHeight: boxRect.height,
      viewport,
    };
    return { trigger, range: arrivalRange(scene.composition, narrow, geometry), geometry, width: scene.box.clientWidth, height: scene.box.clientHeight };
  };

  type Measure = NonNullable<ReturnType<typeof measure>>;
  const measures = new Map<Scene, Measure>();
  const remeasure = () => {
    measures.clear();
    for (const scene of scenes) if (scene.layer) scene.layer.drawn = "";
  };

  function frame() {
    for (const scene of scenes) {
      const { layer, textures } = scene;
      if (!layer?.renderer || !textures || !scene.near) continue;
      let size = measures.get(scene);
      if (!size) {
        const next = measure(scene);
        if (!next) continue;
        measures.set(scene, next);
        size = next;
      }
      const scroll = size.trigger.scroll();
      const optics = opticsAt(scene.spec, progressAt(scroll, size.range));
      const presence = presenceAt(optics);
      const { boxTop, boxHeight, viewport } = size.geometry;
      const held = scene.composition === "monumental" && !narrow ? size.geometry.sceneHeight : 0;
      const visible = scroll + viewport > boxTop && scroll < boxTop + boxHeight + held;

      if (!scene.armed) {
        if (visible && presence > 0) continue;
        scene.armed = true;
      }
      if (presence === 0 || !visible) hide(layer);
      else show(scene, layer, size, optics, presence);
    }
  }

  function show(scene: Scene, layer: Layer, size: Measure, optics: ReturnType<typeof opticsAt>, presence: number) {
    const { canvas } = layer;
    const renderer = layer.renderer!;
    const [width, height] = canvasSize(size.width, size.height);
    // The choreography moves the <img>; the canvas over it moves the same way.
    const { transform, transformOrigin } = scene.image.style;
    const key = `${width}x${height}|${optics.focus.toFixed(3)}|${optics.aperture.toFixed(3)}|${optics.dolly.toFixed(3)}|${transform}`;
    if (key === layer.drawn) return;

    canvas.style.transform = transform;
    canvas.style.transformOrigin = transformOrigin;

    const imageRatio = Number(scene.box.dataset.photoWidth) / Number(scene.box.dataset.photoHeight);
    const cover = getCoverTransform(width, height, imageRatio, 1);
    const [x, y] = scene.image.style.objectPosition.split(" ");
    let drawn = false;
    try {
      drawn = renderer.resize(width, height) && renderer.draw(scene.textures!, {
        coverScale: [cover.scaleX, cover.scaleY],
        coverOffset: [(1 - cover.scaleX) * position(x), (1 - cover.scaleY) * position(y)],
        centre: scene.spec.centre,
        signature: scene.spec.signature,
        focus: optics.focus,
        aperture: optics.aperture,
        dolly: optics.dolly * scene.spec.dolly,
        radius: scene.spec.blur * (width / cover.scaleX),
      });
    } catch {
      // A call that throws is a frame that was not drawn. Left to escape, it
      // would skip the line below and be tried again on every tick.
    }
    if (!drawn) return fail(scene);
    layer.drawn = key;
    canvas.style.opacity = String(presence);
  }

  function start() {
    if (ticking || disposed) return;
    ticking = true;
    // The shared GSAP ticker: it pauses with the page and is removed with the
    // last nearby scene, so nothing graphic runs off screen.
    gsap.ticker.add(frame);
  }

  function stop() {
    if (!ticking) return;
    ticking = false;
    gsap.ticker.remove(frame);
  }

  async function load(scene: Scene) {
    if (scene.loading) {
      scene.again = true;
      return;
    }
    if (scene.textures || scene.layer?.lost || scene.element.dataset.depth === "off") return;
    scene.loading = true;
    try {
      // Once loaded, the page knows which variant it chose. Turning the phone can
      // make it choose another one, which rejects the decoding under way: ask
      // once more, for the new one. A broken photograph is rejected again.
      await scene.image.decode().catch(() => scene.image.decode());
      // The same file from the HTTP cache, as a blob: decoded off the main
      // thread. Taken from the <img> it is decoded again on that thread, and
      // asking for a resize here does the same in Chromium (tasks of 55–85 ms
      // either way). The mipmaps scale it on the GPU instead.
      const file = await fetch(scene.image.currentSrc, { cache: "force-cache" });
      const bitmap = await createImageBitmap(await file.blob());
      try {
        const map = drawDepthMap(scene.spec, Number(scene.box.dataset.photoWidth) / Number(scene.box.dataset.photoHeight));
        if (disposed || !scene.near || scene.layer?.lost || !map) return;
        const layer = (scene.layer ??= createLayer(scene));
        const { losses } = layer;
        /** The page moved on, or the context died, while the GPU was working. */
        const stale = () => scene.layer !== layer || layer.losses !== losses;
        const renderer = layer.renderer ?? (await createDepthRenderer(layer.canvas));
        if (stale()) {
          // Nobody else knows about this renderer yet: free it here.
          if (renderer && scene.layer !== layer) free(layer.canvas, renderer);
          return;
        }
        if (!renderer) return giveUp(scene);
        layer.renderer = renderer;
        const textures = await renderer.upload(bitmap, map);
        if (stale()) return;
        if (!textures) return fail(scene);
        if (!scene.near) return renderer.release(textures);
        scene.textures = textures;
        // Built and checked while the canvas is still invisible: "ready" means
        // there is somewhere valid to draw.
        if (!renderer.resize(...canvasSize(scene.box.clientWidth, scene.box.clientHeight))) return fail(scene);
        scene.armed = false;
        mark(scene, "ready");
        start();
      } finally {
        bitmap.close();
      }
    } catch {
      giveUp(scene);
    } finally {
      scene.loading = false;
      if (scene.again) {
        scene.again = false;
        if (scene.near && !disposed) void load(scene);
      }
    }
  }

  /** Far away: drop the textures, keep the context for the way back. */
  const unload = (scene: Scene) => {
    if (!scene.textures || !scene.layer) return;
    hide(scene.layer);
    scene.layer.renderer?.release(scene.textures);
    scene.textures = null;
    delete scene.element.dataset.depth;
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const scene = scenes.find((candidate) => candidate.element === entry.target);
        if (!scene) continue;
        scene.near = entry.isIntersecting;
        if (scene.near) void load(scene);
        else unload(scene);
      }
      if (!scenes.some((scene) => scene.near)) stop();
      else if (scenes.some((scene) => scene.textures)) start();
    },
    { rootMargin: nearMargin },
  );
  for (const scene of scenes) observer.observe(scene.element);

  ScrollTrigger.addEventListener("refresh", remeasure);
  const resize = new ResizeObserver(remeasure);
  resize.observe(root);

  return () => {
    disposed = true;
    stop();
    observer.disconnect();
    resize.disconnect();
    ScrollTrigger.removeEventListener("refresh", remeasure);
    for (const scene of scenes) {
      destroy(scene);
      delete scene.element.dataset.depth;
    }
  };
}
