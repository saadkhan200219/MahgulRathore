"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type RevealState = "idle" | "pending" | "shown";

/**
 * Fades/slides its content in the first time it scrolls into view.
 *
 * SEO/perf-safe by design: the server HTML and the first client render are fully visible
 * ("idle" — no data-reveal attribute). Only after mount, and only if the element is still BELOW
 * the viewport, is the hidden "pending" state applied — so nothing already on screen ever
 * blinks, and nothing is invisible to crawlers or no-JS visitors. Never wrap above-the-fold
 * content (e.g. the hero) in this; it would delay Largest Contentful Paint.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  /** Stagger delay in ms, e.g. index * 80 for a row of cards. */
  delay?: number;
  as?: "div" | "section" | "li" | "article";
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [state, setState] = useState<RevealState>("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    // Already visible on mount (or above the viewport): leave it alone.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;

    setState("pending");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setState("shown");
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as React.Ref<never>}
      data-reveal={state === "idle" ? undefined : state}
      className={cn(className)}
      style={delay && state !== "idle" ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  );
}
