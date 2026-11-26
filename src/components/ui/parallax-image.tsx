"use client";

import { useEffect, useRef } from "react";
import Image, { type ImageProps } from "next/image";
import { cn } from "@/lib/utils";

/**
 * A `fill` image that drifts slightly slower than the page as you scroll — a subtle depth effect.
 * rAF-throttled, passive listener, transform-only (no layout work), and fully disabled under
 * "reduce motion". The parent must be `relative overflow-hidden` with a size.
 */
export function ParallaxImage({
  strength = 0.08,
  className,
  ...imageProps
}: Omit<ImageProps, "fill"> & { strength?: number }) {
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = el.parentElement?.getBoundingClientRect();
      if (!rect) return;
      // -1 when the element is just below the viewport, +1 when just above.
      const progress = (window.innerHeight / 2 - (rect.top + rect.height / 2)) / (window.innerHeight / 2 + rect.height / 2);
      const clamped = Math.max(-1, Math.min(1, progress));
      el.style.transform = `translate3d(0, ${clamped * strength * 100}%, 0) scale(${1 + strength * 2})`;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [strength]);

  return (
    <div ref={wrapperRef} className="absolute inset-0 will-change-transform">
      {/* alt is required by ImageProps and passed through imageProps. */}
      <Image {...imageProps} fill className={cn("object-cover", className)} />
    </div>
  );
}
