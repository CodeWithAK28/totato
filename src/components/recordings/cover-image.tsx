import Image from "next/image";
import { DefaultCover } from "./default-cover";

/**
 * A recording's cover, or the default cover if it has none.
 *
 * `unoptimized`: covers are already resized to ≤1600px WebP at upload, and
 * signed URLs change on every page load, so a second resizing service would
 * only add cost without caching benefits.
 */
export function CoverImage({
  src,
  alt,
  className = "",
  sizes,
  priority = false,
}: {
  src: string | null;
  alt: string;
  className?: string;
  sizes: string;
  priority?: boolean;
}) {
  if (!src) return <DefaultCover className={className} />;
  return (
    <div className={`relative overflow-hidden bg-border ${className}`}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        unoptimized
        priority={priority}
        className="object-cover"
      />
    </div>
  );
}
