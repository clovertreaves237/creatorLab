"use client";

import Image from "next/image";
import { useDataSaver } from "@/lib/data-saver";

/** Hosts allow-listed in next.config images.remotePatterns: served resized + WebP by the image optimizer. */
function optimizable(src: string): boolean {
  try {
    const u = new URL(src);
    if (u.protocol !== "https:") return false;
    return (
      u.hostname === "i.ytimg.com" ||
      u.hostname === "yt3.ggpht.com" ||
      u.hostname === "p16-va.tiktokcdn.com" ||
      (u.hostname.endsWith(".supabase.co") && u.pathname.startsWith("/storage/v1/object/public/"))
    );
  } catch {
    return false;
  }
}

/**
 * Video thumbnail that fills its (fixed-size) parent. Known hosts are resized to the displayed size and
 * served as WebP (a 690 KB upload becomes ~20-40 KB); anything else falls back to a lazy <img>.
 * `priority` = the first visible card (largest paint); everything else loads lazily.
 */
export function ThumbImage({ src, alt, sizes, priority = false, className = "" }: { src: string; alt: string; sizes: string; priority?: boolean; className?: string }) {
  // Data Saver: about half the pixels and stronger compression (a card thumbnail drops to a few KB)
  const saver = useDataSaver();
  if (optimizable(src)) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        sizes={saver ? "(max-width: 767px) 50vw, 200px" : sizes}
        quality={saver ? 35 : 75}
        priority={priority}
        className={`object-cover ${className}`}
      />
    );
  }
   
  return <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} decoding="async" className={`h-full w-full object-cover ${className}`} />;
}
