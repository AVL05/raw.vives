"use client";

import { useDeviceCapabilities } from "@/hooks/use-device-capabilities";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { lenisOptions } from "@/lib/motion/config";
import { gsap, registerMotionPlugins, ScrollTrigger } from "@/lib/motion/gsap";
import { ScrollLockManager } from "@/lib/motion/scroll-lock";
import Lenis from "lenis";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type MotionContextValue = {
  prefersReducedMotion: boolean;
  isTouchDevice: boolean;
  hasFinePointer: boolean;
  hasHover: boolean;
  forcedColors: boolean;
  isSmoothScrollEnabled: boolean;
  isScrollLocked: boolean;
  lockScroll: (source: string) => () => void;
  pauseScroll: (source?: string) => void;
  resumeScroll: (source?: string) => void;
  refreshScrollTriggers: () => void;
  /**
   * Elements and selectors are anchor targets and keep the fixed-header
   * offset. A number is an absolute document coordinate and is never offset.
   */
  scrollTo: (target: HTMLElement | string | number, options?: { immediate?: boolean }) => void;
  getActiveTriggerCount: () => number;
};

const MotionContext = createContext<MotionContextValue | null>(null);

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();
  const { isTouchDevice, hasFinePointer, hasHover, forcedColors } = useDeviceCapabilities();
  const [isSmoothScrollEnabled, setIsSmoothScrollEnabled] = useState(false);
  const [isScrollLocked, setIsScrollLocked] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);
  const refreshFrameRef = useRef<number | null>(null);
  const lockManagerRef = useRef(new ScrollLockManager());

  const syncScrollLockAttribute = useCallback(() => {
    const locked = lockManagerRef.current.isLocked;
    setIsScrollLocked(locked);
    if (typeof document === "undefined") return;

    if (locked) document.documentElement.dataset.scrollLocked = "true";
    else delete document.documentElement.dataset.scrollLocked;
  }, []);

  const lockScroll = useCallback(
    (source: string) => {
      const release = lockManagerRef.current.lock(source);
      syncScrollLockAttribute();
      return () => {
        release();
        syncScrollLockAttribute();
      };
    },
    [syncScrollLockAttribute],
  );

  const pauseScroll = useCallback(
    (source = "manual") => {
      lockManagerRef.current.lock(source);
      syncScrollLockAttribute();
    },
    [syncScrollLockAttribute],
  );

  const resumeScroll = useCallback(
    (source = "manual") => {
      lockManagerRef.current.unlock(source);
      syncScrollLockAttribute();
    },
    [syncScrollLockAttribute],
  );

  const refreshScrollTriggers = useCallback(() => {
    if (typeof window === "undefined") return;
    if (refreshFrameRef.current !== null) {
      window.cancelAnimationFrame(refreshFrameRef.current);
    }
    refreshFrameRef.current = window.requestAnimationFrame(() => {
      lenisRef.current?.resize();
      // Native anchor jumps can precede ScrollTrigger's cached scroll update.
      ScrollTrigger.getScrollFunc(window)(window.scrollY);
      ScrollTrigger.refresh();
      refreshFrameRef.current = null;
    });
  }, []);

  const scrollTo = useCallback(
    (target: HTMLElement | string | number, options?: { immediate?: boolean }) => {
      if (prefersReducedMotion || !lenisRef.current) {
        if (typeof target === "number") {
          // Keep ScrollTrigger's scroll cache in sync before a queued refresh.
          ScrollTrigger.getScrollFunc(window)(target);
        } else {
          const element =
            typeof target === "string" ? document.querySelector(target) : target;
          element?.scrollIntoView({ behavior: "auto" });
        }
        return;
      }

      // Right after a navigation Lenis still holds the height of the page before,
      // and would cut any position deeper than that.
      lenisRef.current.resize();
      lenisRef.current.scrollTo(
        target,
        typeof target === "number" ? { immediate: options?.immediate } : { offset: -80, immediate: options?.immediate },
      );
    },
    [prefersReducedMotion],
  );

  useEffect(() => {
    registerMotionPlugins();
  }, []);

  useEffect(() => {
    const shouldEnable =
      !prefersReducedMotion && !forcedColors && !isTouchDevice && hasFinePointer && hasHover;

    if (!shouldEnable) {
      setIsSmoothScrollEnabled(false);
      lockManagerRef.current.setController(null);
      return;
    }

    const lenis = new Lenis(lenisOptions);
    lenisRef.current = lenis;
    lockManagerRef.current.setController({
      pause: () => lenis.stop(),
      resume: () => lenis.start(),
    });
    const unsubscribe = lenis.on("scroll", ScrollTrigger.update);
    const updateLenis = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(updateLenis);
    setIsSmoothScrollEnabled(true);

    return () => {
      unsubscribe();
      gsap.ticker.remove(updateLenis);
      lockManagerRef.current.setController(null);
      lenis.destroy();
      lenisRef.current = null;
      setIsSmoothScrollEnabled(false);
    };
  }, [forcedColors, hasFinePointer, hasHover, isTouchDevice, prefersReducedMotion]);

  useEffect(() => {
    refreshScrollTriggers();
  }, [pathname, prefersReducedMotion, refreshScrollTriggers]);

  useEffect(() => {
    let active = true;
    const handleLayoutChange = () => refreshScrollTriggers();
    window.addEventListener("orientationchange", handleLayoutChange);
    document.fonts?.ready
      .then(() => {
        if (active) handleLayoutChange();
      })
      .catch(() => undefined);

    return () => {
      active = false;
      window.removeEventListener("orientationchange", handleLayoutChange);
      if (refreshFrameRef.current !== null) {
        window.cancelAnimationFrame(refreshFrameRef.current);
      }
    };
  }, [refreshScrollTriggers]);

  useEffect(
    () => () => {
      lockManagerRef.current.clear();
      delete document.documentElement.dataset.scrollLocked;
    },
    [],
  );

  const value = useMemo<MotionContextValue>(
    () => ({
      prefersReducedMotion,
      isTouchDevice,
      hasFinePointer,
      hasHover,
      forcedColors,
      isSmoothScrollEnabled,
      isScrollLocked,
      lockScroll,
      pauseScroll,
      resumeScroll,
      refreshScrollTriggers,
      scrollTo,
      getActiveTriggerCount: () => ScrollTrigger.getAll().length,
    }),
    [
      hasFinePointer,
      hasHover,
      forcedColors,
      isScrollLocked,
      isSmoothScrollEnabled,
      isTouchDevice,
      lockScroll,
      pauseScroll,
      prefersReducedMotion,
      refreshScrollTriggers,
      resumeScroll,
      scrollTo,
    ],
  );

  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}

export function useMotion() {
  const context = useContext(MotionContext);
  if (!context) throw new Error("useMotion must be used inside MotionProvider");
  return context;
}
