import { getCoverTransform } from "@/lib/graphics/cover";
import { gsap, ScrollTrigger } from "@/lib/motion/gsap";
import { journeySceneId } from "@/lib/motion/home-choreography";
import { drawDepthMap } from "./depth-map";
import { arrivalRange, depthScenes, opticsAt, presenceAt, progressAt, type DepthSceneSpec } from "./optics";
import { createDepthRenderer, type DepthRenderer, type SceneTextures } from "./renderer";

// Puts one canvas over the approved <img> of a scene while its photograph
// arrives, and takes it away where it is read. The DOM photograph never leaves:
// every failure below simply leaves it showing.

const maxPixelRatio = 1.5;
const maxPixels = 2_400_000;
/** Scenes within this distance keep their textures. */
const nearMargin = "150% 0px";

type Scene = {
  spec: DepthSceneSpec;
  element: HTMLElement;
  box: HTMLElement;
  image: HTMLImageElement;
  composition: "monumental" | "nocturne";
  near: boolean;
  loading: boolean;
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
    return [{ spec, element, box, image, composition, near: false, loading: false, textures: null, armed: false }];
  });
}

const position = (value: string | undefined) => {
  const percent = Number.parseFloat(value ?? "");
  return value?.endsWith("%") && Number.isFinite(percent) ? percent / 100 : 0.5;
};

export function attachDepth(root: HTMLElement, narrow: boolean) {
  const scenes = findScenes(root, narrow);
  if (scenes.length === 0) return () => undefined;

  const canvas = document.createElement("canvas");
  canvas.className = "rv-depth";
  canvas.setAttribute("aria-hidden", "true");
  let renderer: DepthRenderer | null = null;
  let disposed = false;
  let ticking = false;
  let lost = false;
  let losses = 0;
  let drawn = "";

  const mark = (scene: Scene, state: "ready" | "off") => {
    scene.element.dataset.depth = state;
  };

  const hide = () => {
    if (canvas.style.opacity !== "0") canvas.style.opacity = "0";
    drawn = "";
  };

  const giveUp = () => {
    for (const scene of scenes) {
      mark(scene, "off");
      scene.textures = null;
    }
    stop();
    canvas.remove();
    renderer = null;
  };

  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    losses += 1;
    hide();
    // The handles belong to the dead context.
    for (const scene of scenes) {
      scene.textures = null;
      scene.armed = false;
      delete scene.element.dataset.depth;
    }
    renderer = null;
  };

  const onRestored = () => {
    lost = false;
    // A device that keeps losing the context is left with the photographs.
    if (losses > 2 || disposed) return giveUp();
    for (const scene of scenes) if (scene.near) void load(scene);
  };

  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  hide();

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
    drawn = "";
  };

  function frame() {
    if (!renderer || lost) return;
    for (const scene of scenes) {
      if (!scene.textures || !scene.near) continue;
      let size = measures.get(scene);
      if (!size) {
        const next = measure(scene);
        if (!next) continue;
        measures.set(scene, next);
        size = next;
      }
      const scroll = size.trigger.scroll();
      const progress = progressAt(scroll, size.range);
      const optics = opticsAt(scene.spec, progress);
      const presence = presenceAt(optics);
      const { boxTop, boxHeight, viewport } = size.geometry;
      const visible = scroll + viewport > boxTop && scroll < boxTop + boxHeight + (scene.composition === "monumental" && !narrow ? size.geometry.sceneHeight : 0);

      if (!scene.armed) {
        if (visible && presence > 0) continue;
        scene.armed = true;
      }
      // At most one scene is ever arriving: the first that is takes the canvas.
      if (presence === 0 || !visible) continue;
      show(scene, size, optics, presence);
      return;
    }
    hide();
  }

  function show(scene: Scene, size: Measure, optics: ReturnType<typeof opticsAt>, presence: number) {
    const ratio = Math.min(window.devicePixelRatio || 1, maxPixelRatio, Math.sqrt(maxPixels / (size.width * size.height)));
    const width = Math.max(1, Math.round(size.width * ratio));
    const height = Math.max(1, Math.round(size.height * ratio));
    // The choreography moves the <img>; the canvas over it moves the same way.
    const { transform, transformOrigin } = scene.image.style;
    const key = `${scene.spec.photoId}|${width}x${height}|${optics.focus.toFixed(3)}|${optics.aperture.toFixed(3)}|${optics.dolly.toFixed(3)}|${transform}`;
    if (canvas.previousElementSibling !== scene.image) {
      scene.image.after(canvas);
      drawn = "";
    }
    if (key === drawn) return;

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    canvas.style.transform = transform;
    canvas.style.transformOrigin = transformOrigin;

    const imageRatio = Number(scene.box.dataset.photoWidth) / Number(scene.box.dataset.photoHeight);
    const cover = getCoverTransform(width, height, imageRatio, 1);
    const [x, y] = scene.image.style.objectPosition.split(" ");
    renderer!.draw(scene.textures!, {
      coverScale: [cover.scaleX, cover.scaleY],
      coverOffset: [(1 - cover.scaleX) * position(x), (1 - cover.scaleY) * position(y)],
      centre: scene.spec.centre,
      signature: scene.spec.signature,
      focus: optics.focus,
      aperture: optics.aperture,
      dolly: optics.dolly * scene.spec.dolly,
      radius: scene.spec.blur * (width / cover.scaleX),
    });
    drawn = key;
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
    if (scene.textures || scene.loading || lost || scene.element.dataset.depth === "off") return;
    scene.loading = true;
    try {
      // The photograph the page already shows: no second download.
      if (!scene.image.complete) await new Promise<void>((resolve, reject) => {
        scene.image.addEventListener("load", () => resolve(), { once: true });
        scene.image.addEventListener("error", () => reject(new Error("photograph")), { once: true });
      });
      const photoWidth = Number(scene.box.dataset.photoWidth);
      const photoHeight = Number(scene.box.dataset.photoHeight);
      const shown = Math.max(scene.box.clientWidth, scene.box.clientHeight * (photoWidth / photoHeight));
      const width = Math.round(Math.min(photoWidth, shown * Math.min(window.devicePixelRatio || 1, maxPixelRatio)));
      // Decoded and sized off the main thread.
      const bitmap = await createImageBitmap(scene.image, {
        resizeWidth: width,
        resizeHeight: Math.round((width * photoHeight) / photoWidth),
        resizeQuality: "high",
      });
      const map = drawDepthMap(scene.spec, photoWidth / photoHeight);
      if (disposed || lost || !scene.near || !map) return bitmap.close();
      renderer ??= createDepthRenderer(canvas);
      if (!renderer) {
        bitmap.close();
        return giveUp();
      }
      scene.textures = renderer.upload(bitmap, map);
      bitmap.close();
      if (scene.textures) {
        scene.armed = false;
        mark(scene, "ready");
        start();
      } else {
        mark(scene, "off");
      }
    } catch {
      mark(scene, "off");
    } finally {
      scene.loading = false;
    }
  }

  const unload = (scene: Scene) => {
    if (!scene.textures) return;
    if (canvas.previousElementSibling === scene.image) {
      hide();
      canvas.remove();
    }
    renderer?.release(scene.textures);
    scene.textures = null;
    delete scene.element.dataset.depth;
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const scene = scenes.find((candidate) => candidate.element === entry.target);
        if (!scene) continue;
        scene.near = entry.isIntersecting;
        if (scene.near) {
          void load(scene);
        } else {
          unload(scene);
        }
      }
      if (!scenes.some((scene) => scene.near)) stop();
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
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
    for (const scene of scenes) {
      unload(scene);
      delete scene.element.dataset.depth;
    }
    if (renderer) {
      renderer.dispose();
      // Hand the context back at once instead of waiting for garbage collection.
      canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
    }
    canvas.remove();
    renderer = null;
  };
}
