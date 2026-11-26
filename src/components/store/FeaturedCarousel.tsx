"use client";

import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import type { Product } from "@/lib/types/product";
import { ProductCard } from "@/components/store/ProductCard";
import { SectionHeading } from "@/components/store/SectionHeading";
import { routes } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface FeaturedCarouselProps {
  products: Product[];
}

export function FeaturedCarousel({ products }: FeaturedCarouselProps) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ align: "start", containScroll: "trimSnaps", duration: 28 });
  const [progress, setProgress] = useState(0);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const update = useCallback(() => {
    if (!emblaApi) return;
    setProgress(Math.max(0, Math.min(1, emblaApi.scrollProgress())));
    setCanPrev(emblaApi.canScrollPrev());
    setCanNext(emblaApi.canScrollNext());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    update();
    emblaApi.on("scroll", update);
    emblaApi.on("reInit", update);
    emblaApi.on("select", update);
    return () => {
      emblaApi.off("scroll", update);
      emblaApi.off("reInit", update);
      emblaApi.off("select", update);
    };
  }, [emblaApi, update]);

  if (products.length === 0) return null;

  const arrowClass =
    "flex size-11 cursor-pointer items-center justify-center rounded-full border border-border bg-transparent text-[var(--color-text)] transition-all duration-300 hover:border-primary hover:bg-primary hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-border disabled:hover:bg-transparent disabled:hover:text-[var(--color-text)]";

  return (
    <section className="mx-auto max-w-[var(--container-max)] px-5 py-20 md:px-8 md:py-28">
      <SectionHeading eyebrow="Curated" title="Featured Pieces" action={{ href: routes.shop, label: "Shop All" }} />

      <div ref={emblaRef} className="overflow-hidden">
        <div className="-ml-5 flex touch-pan-y">
          {products.map((p, i) => (
            <div
              key={p.id}
              className="min-w-0 flex-[0_0_72%] pl-5 sm:flex-[0_0_44%] lg:flex-[0_0_31%] xl:flex-[0_0_25%]"
            >
              <ProductCard
                product={p}
                sizes="(max-width: 640px) 72vw, (max-width: 1024px) 44vw, (max-width: 1280px) 31vw, 340px"
                priority={i < 2}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-10 flex items-center gap-6">
        <div className="relative h-[2px] flex-1 overflow-hidden bg-border">
          <div
            className="absolute inset-y-0 left-0 bg-primary transition-[width] duration-200"
            style={{ width: `${Math.max(8, progress * 100)}%` }}
          />
        </div>
        <div className={cn("flex gap-2", !canPrev && !canNext && "hidden")}>
          <button type="button" onClick={() => emblaApi?.scrollPrev()} disabled={!canPrev} aria-label="Previous products" className={arrowClass}>
            <ChevronLeftIcon className="size-5" strokeWidth={1.5} />
          </button>
          <button type="button" onClick={() => emblaApi?.scrollNext()} disabled={!canNext} aria-label="Next products" className={arrowClass}>
            <ChevronRightIcon className="size-5" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </section>
  );
}
