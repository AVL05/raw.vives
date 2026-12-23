"use client";

import { PhotoTransitionLink } from "@/components/motion/photo-transition-link";
import { savePhotoReturn } from "@/lib/archive/context";
import { getCursorTargetAttributes } from "@/lib/interactions/cursor-target";
import { getPhotoHref } from "@/lib/photos/href";
import type { Locale } from "@/types/dictionary";
import type { ReactNode } from "react";

// A link from the home to a photograph. It remembers where the visitor came
// from (the home anchor), so the photograph's back link and the browser's back
// button return to the same act. Server-rendered acts cannot hand a callback to
// the transition link, so the callback lives here.
export function HomePhotoLink({
  locale,
  photoId,
  returnAnchor,
  label,
  className,
  children,
}: {
  locale: Locale;
  photoId: number;
  /** Section id on the home the visitor returns to. */
  returnAnchor: string;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <PhotoTransitionLink
      photoId={photoId}
      href={getPhotoHref(locale, photoId)}
      prefetch={false}
      onBeforeNavigate={() => savePhotoReturn({
        locale,
        photoId,
        returnHref: `/${locale}#${returnAnchor}`,
        scrollY: window.scrollY,
        savedAt: Date.now(),
      })}
      className={className}
      data-press-feedback
      {...getCursorTargetAttributes({ type: "view", contrast: "dark" })}
      aria-label={label}
    >
      {children}
    </PhotoTransitionLink>
  );
}
