"use client";

import { attachChapterChoreography } from "@/lib/motion/chapter-choreography";
import { cinemaMedia } from "@/lib/motion/cinema";
import { gsap, useGSAP } from "@/lib/motion/gsap";

// Renders nothing: attaches the movement of a series to the server-rendered
// page. Reduced motion and forced colours leave every photograph as published.
export function ChapterMotion() {
  useGSAP(() => {
    const root = document.getElementById("main-content");
    if (!root) return;
    const media = gsap.matchMedia();
    media.add(cinemaMedia, (context) => attachChapterChoreography(root, Boolean(context.conditions?.narrow)));
    return () => media.revert();
  });

  return null;
}
