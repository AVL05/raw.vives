"use client";

import { useEffect, useRef, useState } from "react";

export type HeroStage = "loading" | "ready" | "failed";
export type HeroOcclusion = "pending" | "on" | "off";

// The photograph is part of the server-rendered HTML and paints on its own.
// The signature (wordmark + caption) joins once the photograph has decoded, so
// the wordmark never rises over an empty or half-loaded frame. If the image
// never settles, a failsafe lets the page continue instead of staying silent.
const FAILSAFE_MS = 4000;
const OCCLUDER_GRACE_MS = 1500;

function whenLoaded(image: HTMLImageElement): Promise<boolean> {
  if (image.complete) return Promise.resolve(image.naturalWidth > 0);
  return new Promise((resolve) => {
    const finish = (ok: boolean) => {
      image.removeEventListener("load", onLoad);
      image.removeEventListener("error", onError);
      resolve(ok);
    };
    const onLoad = () => finish(image.naturalWidth > 0);
    const onError = () => finish(false);
    image.addEventListener("load", onLoad);
    image.addEventListener("error", onError);
  });
}

// The occluding copy of the photograph relies on an SVG filter applied to an
// HTML element. If the engine ignores it the copy would cover the wordmark
// with an opaque photograph, so it is only revealed when the filter is live.
export function supportsSvgImageFilter(element: Element) {
  if (typeof CSS !== "undefined" && typeof CSS.supports === "function" && !CSS.supports("filter", "url(#rv-sig-silhouette)")) {
    return false;
  }
  const filter = window.getComputedStyle(element).filter;
  return filter !== "none" && filter !== "";
}

export function useHeroStage() {
  const baseRef = useRef<HTMLImageElement>(null);
  const occluderRef = useRef<HTMLImageElement>(null);
  const [stage, setStage] = useState<HeroStage>("loading");
  const [occlusion, setOcclusion] = useState<HeroOcclusion>("pending");

  useEffect(() => {
    const base = baseRef.current;
    const occluder = occluderRef.current;
    if (!base) return;

    let cancelled = false;
    let failsafe = 0;
    let grace = 0;

    const settle = (baseOk: boolean, occluderOk: boolean) => {
      if (cancelled) return;
      window.clearTimeout(failsafe);
      window.clearTimeout(grace);
      setOcclusion(baseOk && occluderOk && occluder && supportsSvgImageFilter(occluder) ? "on" : "off");
      setStage(baseOk ? "ready" : "failed");
    };

    const occluderReady = new Promise<boolean>((resolve) => {
      if (!occluder) return resolve(false);
      grace = window.setTimeout(() => resolve(false), OCCLUDER_GRACE_MS);
      whenLoaded(occluder).then(resolve);
    });

    void whenLoaded(base).then(async (baseOk) => {
      if (cancelled) return;
      settle(baseOk, baseOk ? await occluderReady : false);
    });

    failsafe = window.setTimeout(
      () => settle(base.complete && base.naturalWidth > 0, !!occluder && occluder.complete && occluder.naturalWidth > 0),
      FAILSAFE_MS,
    );

    return () => {
      cancelled = true;
      window.clearTimeout(failsafe);
      window.clearTimeout(grace);
    };
  }, []);

  return { baseRef, occluderRef, stage, occlusion };
}
