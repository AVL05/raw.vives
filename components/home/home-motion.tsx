"use client";

import { cinemaMedia } from "@/lib/motion/cinema";
import { gsap, useGSAP } from "@/lib/motion/gsap";
import { attachHomeChoreography } from "@/lib/motion/home-choreography";

// The only client code the choreography needs: it renders nothing and attaches
// to the server-rendered acts. gsap.matchMedia reads the media queries live, so
// reduced motion and forced colours are honoured from the first run, and a
// change of preference or layout reverts everything and starts again.
export function HomeMotion() {
  useGSAP(() => {
    const root = document.getElementById("main-content");
    if (!root) return;
    const media = gsap.matchMedia();
    media.add(cinemaMedia, (context) => attachHomeChoreography(root, Boolean(context.conditions?.narrow), context));
    return () => media.revert();
  });

  return null;
}
