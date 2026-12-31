"use client";

import { AnimatedDivider } from "@/components/motion/animated-divider";
import { MotionImage } from "@/components/motion/motion-image";
import { useMotion } from "@/components/motion/motion-provider";
import { MaskReveal, Reveal, StaggerGroup } from "@/components/motion/reveal";
import { MotionText } from "@/components/motion/motion-text";
import { PhotoMotionGroup } from "@/components/motion/photo-reveal";
import { usePhotoMotionRuntime } from "@/hooks/use-photo-motion-runtime";
import { photoMotionConfig } from "@/lib/motion/photo-motion";
import {
  HERO_STATE_EVENT,
  requestHeroPreview,
  type HeroStateDetail,
} from "@/lib/hero/development";
import { useEffect, useState } from "react";
import {
  INTERACTION_STATE_EVENT,
  requestInteractionControl,
} from "@/lib/interactions/development";
import type { CursorDebugSnapshot } from "@/types/cursor";

export function MotionDebugPanel() {
  const motion = useMotion();
  const photoRuntime = usePhotoMotionRuntime();
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [triggerCount, setTriggerCount] = useState(0);
  const [heroState, setHeroState] = useState<HeroStateDetail | null>(null);
  const [interactionState, setInteractionState] = useState<CursorDebugSnapshot | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    setVisible(new URLSearchParams(window.location.search).get("motion-debug") === "1");
  }, []);

  useEffect(() => {
    if (!visible) return;
    const update = () => setTriggerCount(motion.getActiveTriggerCount());
    update();
    const interval = window.setInterval(update, 750);
    return () => window.clearInterval(interval);
  }, [motion, visible]);

  useEffect(() => {
    if (!visible) return;
    const handleInteractionState = (event: Event) => {
      setInteractionState((event as CustomEvent<CursorDebugSnapshot>).detail);
    };
    window.addEventListener(INTERACTION_STATE_EVENT, handleInteractionState);
    return () => window.removeEventListener(INTERACTION_STATE_EVENT, handleInteractionState);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const handleHeroState = (event: Event) => {
      setHeroState((event as CustomEvent<HeroStateDetail>).detail);
    };
    window.addEventListener(HERO_STATE_EVENT, handleHeroState);
    return () => window.removeEventListener(HERO_STATE_EVENT, handleHeroState);
  }, [visible]);

  const previewLocale = (locale: "en" | "es") => {
    window.location.assign(`/${locale}?motion-debug=1`);
  };

  const setPhotoDebugParam = (key: string, value: string | null) => {
    const url = new URL(window.location.href);
    if (value === null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
    window.location.assign(url.toString());
  };

  if (process.env.NODE_ENV !== "development" || !visible) return null;

  return (
    <aside className="fixed bottom-4 right-4 z-[999] w-[min(24rem,calc(100vw-2rem))] border border-border bg-[var(--color-surface-elevated)] p-4 text-foreground">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="rv-kicker">Motion debug</p>
          <p className="mt-1 font-mono text-[10px] text-[var(--color-text-muted)]">
            triggers {triggerCount} / lenis {motion.isSmoothScrollEnabled ? "on" : "off"}
          </p>
        </div>
        <button
          type="button"
          className="min-h-11 border border-border px-3 text-[10px] uppercase tracking-wider"
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Close" : "Reference"}
        </button>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 font-mono text-[10px] text-[var(--color-text-muted)]">
        <div><dt>reduced</dt><dd>{String(motion.prefersReducedMotion)}</dd></div>
        <div><dt>touch</dt><dd>{String(motion.isTouchDevice)}</dd></div>
        <div><dt>hover</dt><dd>{String(motion.hasHover)}</dd></div>
        <div><dt>locked</dt><dd>{String(motion.isScrollLocked)}</dd></div>
      </dl>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="min-h-11 border border-border px-3 text-xs" onClick={motion.refreshScrollTriggers}>Refresh</button>
        <button type="button" className="min-h-11 border border-border px-3 text-xs" onClick={() => motion.pauseScroll("debug")}>Pause</button>
        <button type="button" className="min-h-11 border border-border px-3 text-xs" onClick={() => motion.resumeScroll("debug")}>Resume</button>
      </div>

      {expanded && (
        <div className="mt-4 max-h-[55vh] space-y-5 overflow-y-auto border-t border-border pt-4">
          <section className="border border-border p-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="rv-meta">Interaction system</p>
                <p className="mt-1 font-mono text-[10px] text-[var(--color-text-muted)]">
                  {interactionState?.state ?? "default"} / {interactionState?.label || "no label"}
                </p>
              </div>
              <span className="font-mono text-[10px] text-accent">
                {interactionState?.modality?.toUpperCase() ?? "UNKNOWN"}
              </span>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 font-mono text-[9px] text-[var(--color-text-muted)]">
              <div><dt>pointer fine</dt><dd>{String(motion.hasFinePointer)}</dd></div>
              <div><dt>hover</dt><dd>{String(motion.hasHover)}</dd></div>
              <div><dt>touch</dt><dd>{String(motion.isTouchDevice)}</dd></div>
              <div><dt>reduced</dt><dd>{String(motion.prefersReducedMotion)}</dd></div>
              <div><dt>eligible</dt><dd>{String(interactionState?.eligible ?? false)}</dd></div>
              <div><dt>enabled</dt><dd>{String(interactionState?.enabled ?? false)}</dd></div>
              <div><dt>contrast</dt><dd>{interactionState?.contrast ?? "default"}</dd></div>
              <div><dt>preview</dt><dd>{interactionState?.preview ?? "off"}</dd></div>
              <div><dt>listeners</dt><dd>{interactionState?.globalPointerListeners ?? 0}</dd></div>
              <div><dt>magnetic</dt><dd>{String(interactionState?.magneticEnabled ?? false)}</dd></div>
              <div><dt>sim touch</dt><dd>{String(interactionState?.simulatedTouch ?? false)}</dd></div>
              <div><dt>sim reduced</dt><dd>{String(interactionState?.simulatedReducedMotion ?? false)}</dd></div>
              <div><dt>position</dt><dd>{Math.round(interactionState?.position.x ?? 0)},{Math.round(interactionState?.position.y ?? 0)}</dd></div>
              <div><dt>overlay</dt><dd>{String(interactionState?.overlayOpen ?? false)}</dd></div>
            </dl>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(["view", "drag", "next"] as const).map((state) => (
                <button key={state} type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => requestInteractionControl({ state })}>{state.toUpperCase()}</button>
              ))}
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => requestInteractionControl({ state: "default" })}>DEFAULT</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => requestInteractionControl({ state: interactionState?.state || "view", contrast: interactionState?.contrast === "light" ? "dark" : "light" })}>Contrast</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => requestInteractionControl({ disabled: interactionState?.enabled ?? true })}>{interactionState?.enabled ? "Disable" : "Enable"}</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => requestInteractionControl({ simulateTouch: !(interactionState?.simulatedTouch ?? false) })}>Touch</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => requestInteractionControl({ simulateReducedMotion: !(interactionState?.simulatedReducedMotion ?? false) })}>Reduced</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => requestInteractionControl({ state: "view", edge: "top-left" })}>Top left</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => requestInteractionControl({ state: "view", edge: "bottom-right" })}>Bottom right</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => previewLocale("es")}>Cursor ES</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => previewLocale("en")}>Cursor EN</button>
            </div>
            <p className="mt-3 font-mono text-[9px] text-[var(--color-text-muted)]">
              route {interactionState?.route ?? "--"} / layer {interactionState?.mounted ? "mounted" : "idle"}
            </p>
          </section>
          <section className="border border-border p-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="rv-meta">Hero system</p>
                <p className="mt-1 font-mono text-[10px] text-[var(--color-text-muted)]">
                  {heroState?.phase ?? "idle"} / {heroState?.duration.toFixed(2) ?? "0.00"}s / image {heroState?.imageState ?? "--"}
                </p>
              </div>
              <span className="font-mono text-[10px] text-accent">
                {motion.isTouchDevice ? "TOUCH" : "DESKTOP"}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => requestHeroPreview({ source: "manual" })}>Replay</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => requestHeroPreview({ finalState: true, source: "manual" })}>Final state</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => requestHeroPreview({ reducedMotion: true, source: "manual" })}>Reduced</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => requestHeroPreview({ slowImage: true, source: "manual" })}>Slow image</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => requestHeroPreview({ failImage: true, source: "manual" })}>Image fail</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => previewLocale("en")}>Hero EN</button>
            </div>
            <p className="mt-3 font-mono text-[9px] text-[var(--color-text-muted)]">
              source {heroState?.source ?? "initial"} / triggers {triggerCount} / scroll {motion.isScrollLocked ? "locked" : "open"}
            </p>
          </section>
          <section className="border border-border p-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="rv-meta">Photo motion 13.2</p>
                <p className="mt-1 font-mono text-[10px] text-[var(--color-text-muted)]">
                  {photoRuntime.enabled ? "on" : "off"} / GSAP {photoRuntime.gsap ? "on" : "off"} / ST {photoRuntime.scrollTrigger ? "on" : "off"}
                </p>
              </div>
              <span className="font-mono text-[10px] text-accent">VT {photoRuntime.viewTransitions ? "ON" : "OFF"}</span>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 font-mono text-[9px] text-[var(--color-text-muted)]">
              <div><dt>mobile intensity</dt><dd>{photoRuntime.mobileIntensity.toFixed(2)}</dd></div>
              <div><dt>reveal once</dt><dd>{String(photoRuntime.revealOnce)}</dd></div>
              <div><dt>API</dt><dd>{String(typeof document.startViewTransition === "function")}</dd></div>
            </dl>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => setPhotoDebugParam("photo-motion", photoRuntime.enabled ? "off" : null)}>Motion</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => setPhotoDebugParam("photo-gsap", photoRuntime.gsap ? "off" : null)}>GSAP</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => setPhotoDebugParam("photo-scrolltrigger", photoRuntime.scrollTrigger ? "off" : null)}>ScrollTrigger</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => setPhotoDebugParam("photo-vt", photoRuntime.viewTransitions ? "off" : null)}>View transitions</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => setPhotoDebugParam("photo-reveal-once", photoRuntime.revealOnce ? "0" : null)}>Reveal once</button>
              <button type="button" className="min-h-11 border border-border px-2 text-[10px]" onClick={() => setPhotoDebugParam("photo-mobile-intensity", photoRuntime.mobileIntensity === 0.35 ? null : "0.35")}>Mobile intensity</button>
            </div>
            <PhotoMotionGroup mode="mount" groupKey="debug-photo-variants" className="mt-3 grid grid-cols-3 gap-2">
              <div data-photo-reveal="mask-up" className="aspect-[3/4] overflow-hidden bg-[var(--color-surface)] p-2"><span className="rv-meta">mask-up</span></div>
              <div data-photo-reveal="mask-side" className="aspect-[3/4] overflow-hidden bg-[var(--color-surface)] p-2"><span className="rv-meta">mask-side</span></div>
              <div data-photo-reveal="soft-scale" className="aspect-[3/4] overflow-hidden bg-[var(--color-surface)] p-2"><span className="rv-meta">soft-scale</span></div>
            </PhotoMotionGroup>
          </section>
          <Reveal><p className="rv-card-title">Reveal simple</p></Reveal>
          <MotionText text="Reveal by word" className="rv-body" />
          <MotionText text={'Reveal by\nline'} mode="line" className="rv-body" />
          <StaggerGroup className="flex gap-2">
            <span data-motion-item className="rv-meta">01</span>
            <span data-motion-item className="rv-meta">02</span>
            <span data-motion-item className="rv-meta">03</span>
          </StaggerGroup>
          <MaskReveal><p className="rv-card-title">Mask reveal</p></MaskReveal>
          <MotionImage
            src="/photos/optimized/400/46.webp"
            alt="Motion image reference"
            width={400}
            height={500}
            unoptimized
            className="h-full w-full object-cover"
            frameClassName="aspect-[4/3]"
          />
          <AnimatedDivider />
          <div className="border border-border p-3">
            <p className="rv-meta">Reduced-motion fallback</p>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">Visible immediately, without displacement.</p>
          </div>
        </div>
      )}
    </aside>
  );
}
