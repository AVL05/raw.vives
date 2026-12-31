// Responsive `sizes` presets aligned with the custom image loader
// (imageVariantWidths). Values mirror current usage so
// fullscreen, editorial, grid and thumbnail views request no more than needed.
export const photoSizes = {
  fullBleed: "100vw",
  editorialFeature: "(width < 768px) 100vw, 58vw",
  seriesEditorial: "(width < 768px) 100vw, (width < 1440px) 84vw, 76rem",
  archiveFeature: "(width < 768px) 100vw, (width < 1024px) 92vw, 62vw",
  archiveStandard: "(width < 480px) 100vw, (width < 1024px) 50vw, 31vw",
  detailRelated: "(width < 640px) 100vw, (width < 1024px) 50vw, 25vw",
  processComparison: "(width < 768px) 100vw, (width < 1280px) 82vw, 68vw",
  workNarrow: "(width < 768px) 92vw, 448px",
  archivePreview: "(width < 768px) 50vw, (width < 1024px) 33vw, 25vw",
  essayDiptych: "(width < 768px) 100vw, 42vw",
} as const;

export type PhotoSizesPreset = keyof typeof photoSizes;

type Measured = { width: number; height: number };

const ratio = (photo: Measured) => photo.width / photo.height;
const round = (value: number) => Number(value.toFixed(1));
/** Width of the page column: it stops growing with the window at 1440px. */
const PAGE = { vw: 92, px: 1325 };

/*
 * The boxes below take their width from the photograph's own proportions, so
 * one value for every photograph would starve the panoramas and overfeed the
 * portraits. The figures are the row heights in CSS, plus what the rows grow.
 */

/** A frame of the archive's light table (`--frame-h` in archive.css). */
export function archiveTableSizes(photo: Measured) {
  const r = ratio(photo);
  return `(width < 768px) ${Math.ceil(66 * r)}px, clamp(${Math.ceil(72 * r)}px, ${round(6.5 * r)}vw, ${Math.ceil(113 * r)}px)`;
}

/** A frame of the home's light table (`--strip-h` in home-acts.css). */
export function homeTableSizes(photo: Measured) {
  const r = ratio(photo);
  return `(width < 768px) ${Math.ceil(110 * r)}px, clamp(${Math.ceil(83 * r)}px, ${round(9.4 * r)}vw, ${Math.ceil(148 * r)}px)`;
}

/**
 * The lake of the home (`monumental` in home-acts.css). On a narrow window the
 * box is 100vw wide and 125vw tall, so a 3:2 photograph covers it at 188vw. The
 * densest phones stop at 124vw, which picks the 1600px file: 2.5 pixels per CSS
 * pixel or more, for less than half the weight of the original.
 * On a wide window the graphics layer paints it at 1.5 pixels per CSS pixel.
 */
export const homeMonumentalSizes =
  "(width < 900px) and (min-resolution: 2.5dppx) 124vw, (width < 900px) 188vw, 150vw";

/** The closing photograph covers `min(92svh, 62rem)`, so its height decides on a phone. */
export function homeClosingSizes(photo: Measured) {
  const r = ratio(photo);
  return `max(100vw, min(${round(92 * r)}vh, ${Math.ceil(992 * r)}px))`;
}

/** A print of the archive: its share of the spread, never taller than the window. */
export function archivePrintSizes(
  photo: Measured,
  { variant, span, drop }: { variant: "lead" | "duo" | "strip" | "solo"; span: number; drop: boolean },
  spread: readonly Measured[],
) {
  const r = ratio(photo);
  const share = variant === "strip" ? r / spread.reduce((sum, item) => sum + ratio(item), 0) : span / 12;
  const wide = [`${round(PAGE.vw * share)}vw`, `${Math.ceil(PAGE.px * share)}px`, `${round(82 * r)}vh`];
  if (variant === "strip") wide.push(`${Math.ceil(384 * r)}px`);
  const paired = variant === "duo" && spread.every((item) => ratio(item) < 1.2);
  const phone =
    variant === "lead" ? "100vw"
    : variant === "strip" ? `min(92vw, ${Math.ceil(300 * r)}px)`
    : paired ? "46vw"
    : variant === "duo" && drop ? "74vw"
    : "92vw";
  return `(width < 768px) ${phone}, min(${wide.join(", ")})`;
}
