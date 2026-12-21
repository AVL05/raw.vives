import type { OptimizedImageData } from "@/types/photo";
import Image from "next/image";
import type { Ref } from "react";

// The photograph is drawn twice from the same file (one network request). The
// back copy is the picture; the front copy is filtered down to its dark
// silhouettes and sits in front of the wordmark, so "raw.vives" appears to
// stand behind the mountain range. The wordmark itself is placed between the
// two layers by the parent.
//
// Silhouette filter: alpha = clamp(-3.4 R - 11.4 G - 1.15 B + 3.1). Pixels with
// a luminance below roughly 0.25 become opaque, everything lighter becomes
// transparent, with a short soft edge. It is calibrated to this photograph.
export function HeroSilhouetteFilter() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" className="absolute">
      <filter id="rv-sig-silhouette" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
        <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -3.4 -11.4 -1.15 0 3.1" />
      </filter>
    </svg>
  );
}

export function HeroPhotograph({
  image,
  alt,
  sizes,
  baseRef,
  occluderRef,
  errorLabel,
  failed,
}: {
  image: OptimizedImageData;
  alt: string;
  sizes: string;
  baseRef: Ref<HTMLImageElement>;
  occluderRef: Ref<HTMLImageElement>;
  errorLabel: string;
  failed: boolean;
}) {
  return (
    <>
      <div data-hero-entry-media className="rv-sig__layer rv-sig__layer--base">
        {failed ? (
          <p role="status" className="rv-meta absolute inset-0 grid place-items-center px-6 text-center">{errorLabel}</p>
        ) : (
          <Image
            ref={baseRef}
            src={image.src}
            alt={alt}
            fill
            sizes={sizes}
            priority
            loading="eager"
            fetchPriority="high"
            placeholder={image.blurDataURL ? "blur" : "empty"}
            blurDataURL={image.blurDataURL}
            className="object-cover"
          />
        )}
      </div>
      <div className="rv-sig__layer rv-sig__layer--front" aria-hidden="true">
        {failed ? null : (
          <Image
            ref={occluderRef}
            src={image.src}
            alt=""
            fill
            sizes={sizes}
            loading="eager"
            fetchPriority="low"
            decoding="async"
            className="object-cover"
          />
        )}
      </div>
    </>
  );
}
