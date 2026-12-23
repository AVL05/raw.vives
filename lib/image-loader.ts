// The files that exist, besides the published original. `next.config.mjs` offers
// the browser exactly these widths, so what it picks is what it downloads.
export const imageVariantWidths = [160, 240, 400, 640, 800, 1200, 1600] as const;

export default function imageLoader({ src, width }: { src: string; width: number }) {
  // If the src is already a full URL or doesn't start with / (except for public assets), return as is
  if (src.startsWith('http') || !src.startsWith('/')) return src;

  // Extract filename from path e.g. /14.webp -> 14.webp or /photos/optimized/original/14.webp -> 14.webp
  const segments = src.split('/');
  const fileName = segments[segments.length - 1];

  // If it's not a webp/jpg/png, return as is (e.g. svg)
  if (!/\.(jpe?g|png|webp|avif)$/i.test(fileName)) return src;

  // Map Next.js requested width to the smallest file that covers it
  const variant = imageVariantWidths.find((candidate) => width <= candidate) ?? "original";
  return `/photos/optimized/${variant}/${fileName}`;
}

export { imageLoader };
