"use client";

import { useMotion } from "@/components/motion/motion-provider";
import { usePhotoDetailContext } from "@/components/photo-detail/photo-detail-context";
import { usePhotoZoom } from "@/hooks/use-photo-zoom";
import { useProjection } from "@/hooks/use-projection";
import { savePhotoReturn } from "@/lib/archive/context";
import type { ArchivePhoto } from "@/lib/archive/types";
import { getCursorTargetAttributes } from "@/lib/interactions/cursor-target";
import { consumePhotoTransition, getPhotoViewTransitionName } from "@/lib/motion/photo-motion";
import { shouldIgnorePhotoArrowKey } from "@/lib/photo-detail/interaction";
import { setViewerState, useViewerState } from "@/lib/photo-detail/viewer-state";
import { announceArrival, changeMode, changePhotograph } from "@/lib/photo-detail/viewer-transition";
import type { GalleryDictionary, PhotoDetailDictionary } from "@/types/dictionary";
import { ArrowLeft, ArrowRight, Info, Maximize, Minimize, Minus, Plus } from "lucide-react";
import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

const pad = (value: number) => String(value).padStart(2, "0");

/** Whole in the window and no larger than its file: the browser picks the variant. */
const stageSizes = (photo: ArchivePhoto) =>
  `min(${photo.width}px, 100vw, ${Math.round((photo.width / photo.height) * 100)}vh)`;

/** Photographs either side, once this one is on screen and the line can take it. */
function preloadNeighbours(photos: readonly (ArchivePhoto | null)[]) {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (connection?.saveData || /(^|-)[23]g$/.test(connection?.effectiveType ?? "")) return;
  for (const photo of photos) {
    if (!photo) continue;
    const { props } = getImageProps({ src: photo.src, alt: "", width: photo.width, height: photo.height, sizes: stageSizes(photo) });
    const image = new window.Image();
    image.fetchPriority = "low";
    if (props.sizes) image.sizes = props.sizes;
    if (props.srcSet) image.srcset = props.srcSet;
  }
}

// The Projection. One stage, three ways of being in front of a photograph:
//   gallery     the photograph, its label and a few controls
//   projection  the photograph alone, over the whole screen
//   behind      the label opens beside it (under it on a phone)
export function PhotoViewer({ dictionary, galleryDictionary, trail, behind }: {
  dictionary: PhotoDetailDictionary;
  galleryDictionary: GalleryDictionary;
  trail: ReactNode;
  behind: ReactNode;
}) {
  const { locale, current, previous, next, index, total, contextType, hrefFor, preserveContext, returnHref } = usePhotoDetailContext();
  const { lockScroll } = useMotion();
  const { projecting, behind: open } = useViewerState();
  const router = useRouter();
  const viewerRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const infoRef = useRef<HTMLButtonElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [detail, setDetail] = useState(false);
  const { controls, enter, exit, toggleControls } = useProjection(viewerRef, projecting, lockScroll);

  const go = useCallback((photo: ArchivePhoto) => {
    preserveContext(photo.id);
    savePhotoReturn({ locale, photoId: photo.id, returnHref, scrollY: window.scrollY, savedAt: Date.now() });
    changePhotograph(() => router.push(hrefFor(photo.id)));
  }, [hrefFor, locale, preserveContext, returnHref, router]);

  const zoom = usePhotoZoom({
    stageRef,
    frameRef,
    naturalWidth: current.width,
    onSwipe: (direction) => {
      const photo = direction === "next" ? next : previous;
      if (photo) go(photo);
    },
    onTap: () => { if (projecting) toggleControls(); },
  });
  const { zoomed, reset, pan, zoomIn, zoomOut } = zoom;

  const toggleBehind = useCallback((show: boolean) => {
    changeMode(() => setViewerState({ behind: show }), () => {
      const destination = show ? document.getElementById("behind-title") : infoRef.current;
      destination?.focus({ preventScroll: true });
    });
  }, []);

  useEffect(() => setReady(true), []);

  // This photograph first; then the page that was waiting for it, and later the
  // two either side.
  useEffect(() => {
    consumePhotoTransition(current.id);
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void Promise.resolve(imageRef.current?.decode()).catch(() => undefined).then(() => {
      announceArrival();
      if (active) timer = setTimeout(() => preloadNeighbours([next, previous]), 250);
    });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [current.id, next, previous]);

  // The full file, only for someone looking closer and only if it is not the
  // one already on screen.
  useEffect(() => {
    if (zoomed && imageRef.current && !imageRef.current.currentSrc.endsWith(current.src)) setDetail(true);
  }, [current.src, zoomed]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.defaultPrevented || shouldIgnorePhotoArrowKey({
        tagName: target?.tagName,
        isContentEditable: target?.isContentEditable,
        hasModifier: event.altKey || event.ctrlKey || event.metaKey,
        overlayOpen: Boolean(document.querySelector("dialog[open], [aria-modal='true']")),
      })) return;
      const run = (action: () => void) => {
        event.preventDefault();
        action();
      };
      if (event.key === "Escape") {
        if (zoomed) run(reset);
        else if (projecting) run(exit);
        else if (open) run(() => toggleBehind(false));
        return;
      }
      // Plain characters only answer with the focus on the photograph, so they
      // never surprise someone dictating or reading (WCAG 2.1.4).
      if (target === stageRef.current) {
        if (event.key === "+" || event.key === "=") return run(zoomIn);
        if (event.key === "-") return run(zoomOut);
        if (event.key === "0") return run(reset);
      }
      if (event.shiftKey) return;
      if (zoomed) {
        const step = ({ ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 90], ArrowDown: [0, -90] } as Record<string, [number, number]>)[event.key];
        if (step) run(() => pan(...step));
        return;
      }
      const destination = event.key === "ArrowLeft" ? previous : event.key === "ArrowRight" ? next : null;
      if (destination) run(() => go(destination));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [exit, go, next, open, pan, previous, projecting, reset, toggleBehind, zoomIn, zoomOut, zoomed]);

  const position = dictionary.photoIndex.replace("{current}", pad(index + 1)).replace("{total}", pad(total));
  const contextLabel = contextType === "series" ? dictionary.seriesContext : contextType === "archive" ? dictionary.archiveContext : null;

  const step = (photo: ArchivePhoto | null, direction: "previous" | "next") => {
    const Icon = direction === "previous" ? ArrowLeft : ArrowRight;
    if (!photo) {
      return <span className="rv-room__key" data-key={direction} data-end role="img" aria-label={direction === "previous" ? dictionary.noPrevious : dictionary.noNext}><Icon aria-hidden="true" /></span>;
    }
    return (
      <Link
        href={hrefFor(photo.id)}
        rel={direction === "previous" ? "prev" : "next"}
        className="rv-room__key"
        data-key={direction}
        aria-label={`${dictionary[direction]}: ${photo.title}`}
        onNavigate={(event) => {
          event.preventDefault();
          go(photo);
        }}
        data-press-feedback
      >
        <Icon aria-hidden="true" />
      </Link>
    );
  };

  return (
    <section
      ref={viewerRef}
      className="rv-room"
      data-mode={projecting ? "projection" : "gallery"}
      data-behind={open}
      data-controls={controls ? "shown" : "hidden"}
      data-ready={ready}
      aria-label={current.title}
    >
      <div className="rv-room__trail">{trail}</div>

      <div
        ref={stageRef}
        className="rv-room__stage"
        role="group"
        tabIndex={0}
        aria-label={zoom.canZoom ? dictionary.stageHelp : dictionary.stageLabel}
        data-zoomed={zoomed}
        data-can-zoom={zoom.canZoom}
        data-native-cursor
      >
        <div
          ref={frameRef}
          data-photo-detail-id={current.id}
          className="rv-room__frame"
          style={{
            "--r": current.width / current.height,
            "--w": `${current.width}px`,
            aspectRatio: `${current.width}/${current.height}`,
            viewTransitionName: getPhotoViewTransitionName(current.id),
          } as CSSProperties}
        >
          {failed ? <p className="rv-meta p-8">{dictionary.imageError}</p> : (
            <Image
              ref={imageRef}
              src={current.src}
              alt={current.alt || current.description}
              fill
              priority
              draggable={false}
              sizes={stageSizes(current)}
              placeholder={current.blurDataURL ? "blur" : undefined}
              blurDataURL={current.blurDataURL}
              onError={() => setFailed(true)}
            />
          )}
          {/* eslint-disable-next-line @next/next/no-img-element -- the published file itself, over the variant already painted */}
          {detail && !failed ? <img src={current.src} alt="" aria-hidden="true" draggable={false} decoding="async" className="rv-room__detail" /> : null}
        </div>
      </div>

      <div className="rv-room__label">
        <p className="rv-room__index" aria-label={position}>{pad(index + 1)} / {pad(total)}{contextLabel ? <span> · {contextLabel}</span> : null}</p>
        <h1 className="rv-room__title">{current.title}</h1>
        <p className="rv-room__meta">{galleryDictionary.categories[current.category]}, {current.year}</p>
        <span className="sr-only">{dictionary.creator}</span>
      </div>

      <div className="rv-room__controls" data-viewer-controls>
        <nav aria-label={dictionary.navigationLabel} className="rv-room__steps">
          {step(previous, "previous")}
          {step(next, "next")}
        </nav>
        <div className="rv-room__tools">
          {zoom.canZoom ? (
            <div className="rv-room__zoom" role="group" aria-label={dictionary.zoomGroup}>
              {zoomed ? (
                <>
                  <button type="button" className="rv-room__key" onClick={zoomOut} aria-label={dictionary.zoomOut} data-press-feedback><Minus aria-hidden="true" /></button>
                  <button type="button" className="rv-room__key rv-room__percent" onClick={reset} aria-label={`${dictionary.zoomReset} (${zoom.percent} %)`} data-press-feedback>{zoom.percent} %</button>
                </>
              ) : null}
              <button type="button" className="rv-room__key" onClick={zoomIn} aria-disabled={zoom.atMax} aria-label={dictionary.zoomIn} data-press-feedback><Plus aria-hidden="true" /></button>
            </div>
          ) : null}
          <button
            ref={infoRef}
            type="button"
            className="rv-room__key rv-room__info"
            aria-expanded={open}
            aria-controls="behind-the-frame"
            onClick={() => toggleBehind(!open)}
            data-press-feedback
          >
            <Info aria-hidden="true" /><span>{dictionary.behind}</span>
          </button>
          <button
            type="button"
            className="rv-room__key"
            data-projection-toggle
            onClick={projecting ? exit : enter}
            aria-label={projecting ? dictionary.closeFullscreen : dictionary.fullscreen}
            data-press-feedback
            {...getCursorTargetAttributes({ type: projecting ? "close" : "fullscreen", contrast: "dark" })}
          >
            {projecting ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
          </button>
        </div>
      </div>

      <aside id="behind-the-frame" className="rv-room__behind" aria-labelledby="behind-title">
        {behind}
      </aside>
      <p className="sr-only" role="status">{projecting ? dictionary.projectionHelp : ""}</p>
    </section>
  );
}
