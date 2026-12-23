import type { NarrativePhoto } from "@/lib/home/selectors";
import { cn } from "@/lib/utils";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";

// One photograph of the home, server-rendered. The box reserves the photograph's
// own ratio (no layout shift) and `--native` caps it at its source width, so a
// small source is never shown larger than it is. `data-photo-plane` marks the
// box as the surface a future depth/focus layer (03B.4) can lift into WebGL.
export function ActPhoto({
  photo,
  sizes,
  decorative = false,
  priority = false,
  fit = "cover",
  position,
  className,
  style,
  children,
}: {
  photo: NarrativePhoto;
  sizes: string;
  /** The surrounding link or heading already names the photograph. */
  decorative?: boolean;
  priority?: boolean;
  fit?: "cover" | "contain";
  /** CSS object-position when the box crops the photograph. */
  position?: string;
  className?: string;
  style?: CSSProperties;
  /** Decorative surfaces drawn over the image (mattes, shade). */
  children?: ReactNode;
}) {
  return (
    <div
      className={cn("rv-act-photo", className)}
      data-photo-plane={photo.id}
      data-photo-width={photo.width}
      data-photo-height={photo.height}
      style={{
        "--ratio": photo.width / photo.height,
        "--native": `${photo.width}px`,
        ...style,
      } as CSSProperties}
    >
      <Image
        src={photo.src}
        alt={decorative ? "" : photo.alt}
        fill
        priority={priority}
        loading={priority ? "eager" : "lazy"}
        sizes={sizes}
        placeholder={photo.blurDataURL ? "blur" : "empty"}
        blurDataURL={photo.blurDataURL}
        style={{ objectFit: fit, objectPosition: position }}
      />
      {children}
    </div>
  );
}
