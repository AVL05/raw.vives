"use client";

import { useMotion } from "@/components/motion/motion-provider";
import { usePhotoMotionRuntime } from "@/hooks/use-photo-motion-runtime";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import {
  getArchiveMotionPlan,
  photoMotionTokens,
} from "@/lib/motion/photo-motion";
import type { RefObject } from "react";
import { useRef } from "react";

const seenArchiveIds = new Set<number>();

/** The archive is the page the browser loaded, so its prints were painted
    before this script ran. Arriving through a link inside the site is not. */
function isPaintedByDocument() {
  if (seenArchiveIds.size) return false;
  const [navigation] = performance.getEntriesByType("navigation");
  return Boolean(navigation) && new URL(navigation!.name).pathname === window.location.pathname;
}

function isInViewport(item: HTMLElement) {
  const { top, bottom } = item.getBoundingClientRect();
  return bottom > 0 && top < window.innerHeight;
}

export function useArchivePhotoMotion({
  scope,
  collectionKey,
  visibleIds,
}: {
  scope: RefObject<HTMLElement | null>;
  collectionKey: string;
  visibleIds: number[];
}) {
  const previousCollectionKeyRef = useRef<string | undefined>(undefined);
  const { prefersReducedMotion } = useMotion();
  const runtime = usePhotoMotionRuntime();
  const idsKey = visibleIds.join("-");

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const items = new Map(
        [...root.querySelectorAll<HTMLElement>("[data-archive-item]")].map((item) => [
          Number(item.dataset.photoId),
          item,
        ]),
      );
      const plan = getArchiveMotionPlan({
        previousCollectionKey: previousCollectionKeyRef.current,
        collectionKey,
        visibleIds,
        seenIds: seenArchiveIds,
      });
      previousCollectionKeyRef.current = collectionKey;

      const showImmediately = () => {
        visibleIds.forEach((id) => seenArchiveIds.add(id));
        gsap.set([...items.values()], { clearProps: "opacity,transform,willChange" });
      };

      if (!runtime.enabled || !runtime.gsap || prefersReducedMotion) {
        showImmediately();
        return;
      }

      if (plan.mode === "filter") {
        showImmediately();
        const tween = gsap.fromTo(
          root,
          { opacity: 0.82 },
          {
            opacity: 1,
            duration: photoMotionTokens.route.fallbackDuration,
            ease: "power2.out",
            clearProps: "opacity",
          },
        );
        return () => tween.kill();
      }

      const arriving = plan.animateIds
        .map((id) => items.get(id))
        .filter((item): item is HTMLElement => Boolean(item));
      // A print the visitor is already looking at is never taken away to arrive.
      const painted = new Set(
        plan.mode === "initial" && isPaintedByDocument() ? arriving.filter(isInViewport) : [],
      );
      painted.forEach((item) => seenArchiveIds.add(Number(item.dataset.photoId)));
      const targets = arriving.filter((item) => !painted.has(item));
      if (!targets.length) return;

      if (typeof IntersectionObserver === "undefined") {
        showImmediately();
        return;
      }

      gsap.set(targets, { opacity: 0, scale: photoMotionTokens.reveal.scale, y: 5 });
      const tweens = new Set<gsap.core.Tween>();
      const observer = new IntersectionObserver(
        (entries) => {
          const batch = entries
            .filter((entry) => entry.isIntersecting)
            .map((entry) => entry.target as HTMLElement);
          if (!batch.length) return;
          batch.forEach((item) => {
            seenArchiveIds.add(Number(item.dataset.photoId));
            observer.unobserve(item);
          });
          const tween = gsap.to(batch, {
            opacity: 1,
            scale: 1,
            y: 0,
            duration: photoMotionTokens.reveal.duration * 0.72,
            stagger: photoMotionTokens.reveal.stagger * 0.55,
            ease: photoMotionTokens.reveal.ease,
            clearProps: "opacity,transform,willChange",
            onComplete: () => tweens.delete(tween),
          });
          tweens.add(tween);
        },
        { rootMargin: "0px 0px 12% 0px", threshold: 0.01 },
      );

      // Every print is watched: a jump (keyboard, a restored position) can land
      // on one without going through those before it.
      targets.forEach((target) => observer.observe(target));

      return () => {
        observer.disconnect();
        tweens.forEach((tween) => tween.kill());
        gsap.set(targets, { clearProps: "opacity,transform,willChange" });
      };
    },
    {
      dependencies: [collectionKey, idsKey, prefersReducedMotion, runtime.enabled, runtime.gsap],
      scope,
      revertOnUpdate: true,
    },
  );
}

export function resetArchivePhotoMotionForTests() {
  seenArchiveIds.clear();
}
