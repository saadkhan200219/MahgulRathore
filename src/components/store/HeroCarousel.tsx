"use client";

import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface Slide {
  image: string;
  eyebrow: string;
  heading: string;
  subheading?: string;
  primary?: { label: string; href: string };
  secondary?: { label: string; href: string };
}

// Drop image files at public/hero/slide-N.jpg and edit this array — any number of slides.
// Brand-only copy: never put shipping/returns/policy promises in here.
const slides: Slide[] = [
  {
    image: "/hero/slide-1.jpg",
    eyebrow: "The Collection",
    heading: "Mahgul Rathore",
    subheading: "Timeless hoodies and sweatshirts, crafted with intention.",
    primary: { label: "Shop the Collection", href: routes.shop },
    secondary: { label: "New Arrivals", href: routes.newArrivals },
  },
  {
    image: "/hero/slide-2.jpg",
    eyebrow: "Just Landed",
    heading: "New Season Arrivals",
    subheading: "The latest pieces — considered, wearable, made to last.",
    primary: { label: "Shop New Arrivals", href: routes.newArrivals },
    secondary: { label: "Shop All", href: routes.shop },
  },
  {
    image: "/hero/slide-3.jpg",
    eyebrow: "Signature Style",
    heading: "Say Less. Mean More.",
    subheading: "One deliberate accent. Everything else, quiet.",
    primary: { label: "Our Story", href: routes.about },
    secondary: { label: "Read Stories", href: routes.stories },
  },
];

const AUTOPLAY_MS = 6500;

export function HeroCarousel() {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, duration: 32 });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setReducedMotion(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  }, []);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    emblaApi.on("select", onSelect);
    onSelect();
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi]);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") scrollPrev();
    if (e.key === "ArrowRight") scrollNext();
  };

  // Autoplay is driven by the active progress bar's CSS animation: when it finishes, advance.
  // So hover-pause freezes the bar and the timer together, with no drift. Off under reduced motion.
  const autoplay = slides.length > 1 && !reducedMotion;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured collections"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative h-[calc(100svh-7.25rem)] min-h-[560px] max-h-[940px] overflow-hidden bg-bg-inverse outline-none"
    >
      <div ref={emblaRef} className="h-full overflow-hidden">
        <div className="flex h-full">
          {slides.map((slide, i) => {
            const active = i === selectedIndex;
            const Heading = i === 0 ? "h1" : "h2"; // exactly one h1 on the page
            return (
              <div
                key={slide.image}
                className="relative h-full min-w-0 flex-[0_0_100%]"
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${slides.length}`}
                aria-hidden={!active}
              >
                <div className={cn("absolute inset-0", active && "animate-kenburns")}>
                  <Image
                    src={slide.image}
                    alt=""
                    fill
                    priority={i === 0}
                    sizes="100vw"
                    className="object-cover"
                  />
                </div>
                <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/25 to-black/20" />
                <div className="absolute inset-0 bg-linear-to-r from-black/45 via-transparent to-transparent" />

                <div className="absolute inset-0 flex items-end">
                  <div className="mx-auto w-full max-w-[var(--container-max)] px-5 pb-28 md:px-8 md:pb-32">
                    <div className="max-w-3xl text-white">
                      <p
                        className={cn("mb-5 text-[11px] font-semibold tracking-[0.32em] text-white/75 uppercase", active ? "animate-fade-up" : "opacity-0")}
                        style={{ animationDelay: "150ms" }}
                      >
                        {slide.eyebrow}
                      </p>
                      <Heading
                        className={cn(
                          "font-heading text-[3.25rem] leading-[0.95] font-medium tracking-[-0.015em] sm:text-7xl lg:text-[6.5rem]",
                          active ? "animate-fade-up" : "opacity-0"
                        )}
                        style={{ animationDelay: "280ms" }}
                      >
                        {slide.heading}
                      </Heading>
                      {slide.subheading && (
                        <p
                          className={cn("mt-6 max-w-md text-base leading-relaxed text-white/80 md:text-lg", active ? "animate-fade-up" : "opacity-0")}
                          style={{ animationDelay: "420ms" }}
                        >
                          {slide.subheading}
                        </p>
                      )}
                      <div
                        className={cn("mt-9 flex flex-wrap gap-3", active ? "animate-fade-up" : "opacity-0")}
                        style={{ animationDelay: "560ms" }}
                      >
                        {slide.primary && (
                          <Button variant="inverse" size="xl" tabIndex={active ? 0 : -1} render={<Link href={slide.primary.href} />}>
                            {slide.primary.label}
                          </Button>
                        )}
                        {slide.secondary && (
                          <Button variant="outline-inverse" size="xl" tabIndex={active ? 0 : -1} render={<Link href={slide.secondary.href} />}>
                            {slide.secondary.label}
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {slides.length > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0">
          <div className="mx-auto flex max-w-[var(--container-max)] items-center justify-between gap-6 px-5 pb-8 md:px-8 md:pb-10">
            <p className="font-heading text-lg text-white tabular-nums">
              {String(selectedIndex + 1).padStart(2, "0")}
              <span className="mx-2 text-white/40">/</span>
              <span className="text-white/60">{String(slides.length).padStart(2, "0")}</span>
            </p>

            <div className="pointer-events-auto flex items-center gap-5">
              <div className="flex items-center gap-2">
                {slides.map((slide, i) => (
                  <button
                    key={slide.image}
                    type="button"
                    onClick={() => emblaApi?.scrollTo(i)}
                    aria-label={`Go to slide ${i + 1}`}
                    aria-current={i === selectedIndex}
                    className="group relative h-6 w-10 cursor-pointer border-none bg-transparent p-0 md:w-14"
                  >
                    <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-white/30" />
                    {i === selectedIndex &&
                      (autoplay ? (
                        <span
                          key={`progress-${selectedIndex}`}
                          onAnimationEnd={scrollNext}
                          className="absolute inset-x-0 top-1/2 h-[2px] origin-left -translate-y-1/2 bg-white"
                          style={{
                            animation: `hero-progress ${AUTOPLAY_MS}ms linear both`,
                            animationPlayState: paused ? "paused" : "running",
                          }}
                        />
                      ) : (
                        <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-white" />
                      ))}
                  </button>
                ))}
              </div>

              <div className="hidden gap-2 md:flex">
                <button
                  type="button"
                  onClick={scrollPrev}
                  aria-label="Previous slide"
                  className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/40 bg-transparent text-white transition-all duration-300 hover:border-white hover:bg-white hover:text-primary"
                >
                  <ChevronLeftIcon className="size-5" strokeWidth={1.5} />
                </button>
                <button
                  type="button"
                  onClick={scrollNext}
                  aria-label="Next slide"
                  className="flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/40 bg-transparent text-white transition-all duration-300 hover:border-white hover:bg-white hover:text-primary"
                >
                  <ChevronRightIcon className="size-5" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
