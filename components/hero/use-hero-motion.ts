"use client";

import { getHeroSignatureFrame, heroSignatureTuning } from "@/lib/hero/signature";
import { ScrollTrigger, useGSAP } from "@/lib/motion/gsap";
import type { RefObject } from "react";

// Scroll-linked part of the signature: the photograph dollies in, the wordmark
// sinks behind the range and the caption yields to the veil. Everything is
// written as CSS variables on the section, so the browser only animates
// transforms and opacity. The entry choreography itself lives in CSS.
export function useHeroMotion({
  scope,
  enabled,
}: {
  scope: RefObject<HTMLElement | null>;
  /** False for reduced motion: the hero then stays a still, complete frame. */
  enabled: boolean;
}) {
  useGSAP(
    () => {
      const root = scope.current;
      if (!root || !enabled) return;

      const apply = (progress: number) => {
        const frame = getHeroSignatureFrame(progress);
        root.style.setProperty("--rv-sig-zoom", frame.zoom.toFixed(4));
        root.style.setProperty("--rv-sig-wy", `${frame.wordShift.toFixed(2)}svh`);
        root.style.setProperty("--rv-sig-veil", frame.veil.toFixed(3));
        root.style.setProperty("--rv-sig-copy-o", frame.copyOpacity.toFixed(3));
        root.style.setProperty("--rv-sig-copy-y", `${frame.copyShift.toFixed(1)}px`);
        // A caption that has faded out must not stay reachable by keyboard.
        root.dataset.copy = frame.copyOpacity <= 0.02 ? "hidden" : "visible";
      };

      const trigger = ScrollTrigger.create({
        trigger: root,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => apply(self.progress),
        onRefresh: (self) => apply(self.progress),
      });
      apply(trigger.progress);

      // Pointer drift of the wordmark (mouse only): it separates the layers by a
      // few pixels without becoming a custom cursor.
      let target = 0;
      let current = 0;
      let frameId = 0;
      const drift = () => {
        current += (target - current) * 0.07;
        root.style.setProperty("--rv-sig-wx", `${(current * heroSignatureTuning.pointerDrift).toFixed(2)}px`);
        frameId = Math.abs(target - current) > 0.002 ? window.requestAnimationFrame(drift) : 0;
      };
      const handlePointerMove = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return;
        target = (event.clientX / window.innerWidth - 0.5) * 2;
        if (!frameId) frameId = window.requestAnimationFrame(drift);
      };
      const finePointer = window.matchMedia("(pointer: fine)");
      if (finePointer.matches) window.addEventListener("pointermove", handlePointerMove, { passive: true });

      return () => {
        trigger.kill();
        window.removeEventListener("pointermove", handlePointerMove);
        if (frameId) window.cancelAnimationFrame(frameId);
        root.removeAttribute("data-copy");
        for (const name of ["zoom", "wy", "wx", "veil", "copy-o", "copy-y"]) root.style.removeProperty(`--rv-sig-${name}`);
      };
    },
    { scope, dependencies: [enabled], revertOnUpdate: true },
  );

}
