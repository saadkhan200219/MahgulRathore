"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import useEmblaCarousel from "embla-carousel-react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { ChevronLeftIcon, ChevronRightIcon, ExpandIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Product photo gallery.
 * - Desktop: vertical thumbnail rail + main image; hovering the main image zooms in toward the
 *   cursor (only on devices that can hover). Clicking opens a fullscreen viewer.
 * - Mobile: swipeable carousel with a counter; tapping opens the fullscreen viewer.
 * Mounted with `key={product.id}` by the page, so it always starts at photo 1 per product.
 */
export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: images.length > 1, duration: 26 });
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [lightbox, setLightbox] = useState(false);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setIndex(emblaApi.selectedScrollSnap());
    emblaApi.on("select", onSelect);
    onSelect();
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi]);

  const goTo = useCallback((i: number) => emblaApi?.scrollTo(i), [emblaApi]);

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 });
  };

  if (images.length === 0) {
    return <div className="aspect-[3/4] w-full bg-bg-muted" aria-label={`${name} — no photo yet`} />;
  }

  const alt = (i: number) => (images.length > 1 ? `${name} — view ${i + 1}` : name);

  return (
    <div className="flex gap-4">
      {/* Thumbnail rail (desktop) */}
      {images.length > 1 && (
        <div className="hidden w-[76px] shrink-0 flex-col gap-3 md:flex">
          {images.map((img, i) => (
            <button
              key={img}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index}
              className={cn(
                "relative aspect-[3/4] w-full cursor-pointer overflow-hidden border-0 bg-bg-muted p-0 transition-opacity duration-300",
                i === index ? "opacity-100 ring-1 ring-primary ring-offset-2" : "opacity-55 hover:opacity-100"
              )}
            >
              <Image src={img} alt="" fill sizes="76px" className="object-cover" />
            </button>
          ))}
        </div>
      )}

      <div className="relative min-w-0 flex-1">
        <div ref={emblaRef} className="overflow-hidden bg-bg-muted">
          <div className="flex touch-pan-y">
            {images.map((img, i) => (
              <div key={img} className="relative aspect-[3/4] min-w-0 flex-[0_0_100%]">
                <div
                  className="relative h-full w-full cursor-zoom-in overflow-hidden"
                  onClick={() => setLightbox(true)}
                  onMouseMove={i === index ? onMove : undefined}
                  onMouseLeave={() => setZoom(null)}
                >
                  <Image
                    src={img}
                    alt={alt(i)}
                    fill
                    priority={i === 0}
                    sizes="(max-width: 768px) 100vw, 55vw"
                    className="object-cover transition-transform duration-500 ease-out-expo [@media(hover:hover)]:will-change-transform"
                    style={
                      i === index && zoom
                        ? { transform: "scale(1.75)", transformOrigin: `${zoom.x}% ${zoom.y}%` }
                        : undefined
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setLightbox(true)}
          aria-label="View photos fullscreen"
          className="absolute top-4 right-4 flex size-10 cursor-pointer items-center justify-center rounded-full border-none bg-white/90 text-primary shadow-[var(--shadow-sm)] backdrop-blur transition-transform duration-300 hover:scale-105"
        >
          <ExpandIcon className="size-4" strokeWidth={1.5} />
        </button>

        {images.length > 1 && (
          <>
            <div className="pointer-events-none absolute bottom-4 left-4 rounded-full bg-white/90 px-3 py-1 text-xs tabular-nums backdrop-blur md:hidden">
              {index + 1} / {images.length}
            </div>
            <div className="absolute right-4 bottom-4 hidden gap-2 md:flex">
              <button
                type="button"
                onClick={() => emblaApi?.scrollPrev()}
                aria-label="Previous photo"
                className="flex size-10 cursor-pointer items-center justify-center rounded-full border-none bg-white/90 text-primary shadow-[var(--shadow-sm)] backdrop-blur transition-colors hover:bg-white"
              >
                <ChevronLeftIcon className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => emblaApi?.scrollNext()}
                aria-label="Next photo"
                className="flex size-10 cursor-pointer items-center justify-center rounded-full border-none bg-white/90 text-primary shadow-[var(--shadow-sm)] backdrop-blur transition-colors hover:bg-white"
              >
                <ChevronRightIcon className="size-4" />
              </button>
            </div>
          </>
        )}
      </div>

      <Lightbox
        open={lightbox}
        onOpenChange={setLightbox}
        images={images}
        name={name}
        index={index}
        onIndexChange={goTo}
      />
    </div>
  );
}

function Lightbox({
  open,
  onOpenChange,
  images,
  name,
  index,
  onIndexChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  images: string[];
  name: string;
  index: number;
  onIndexChange: (i: number) => void;
}) {
  const count = images.length;
  const prev = () => onIndexChange((index - 1 + count) % count);
  const next = () => onIndexChange((index + 1) % count);

  useEffect(() => {
    if (!open || count < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="sheet-backdrop fixed inset-0 z-[var(--z-overlay)] bg-black/95" />
        <DialogPrimitive.Popup className="fixed inset-0 z-[var(--z-modal)] flex flex-col outline-none animate-in fade-in-0 zoom-in-95 duration-300">
          <DialogPrimitive.Title className="sr-only">{name} — photos</DialogPrimitive.Title>
          <div className="flex items-center justify-between px-5 py-4 text-white">
            <span className="text-xs tracking-[0.2em] tabular-nums uppercase">
              {index + 1} / {count}
            </span>
            <DialogPrimitive.Close
              aria-label="Close"
              className="flex size-11 cursor-pointer items-center justify-center rounded-full border-none bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <XIcon className="size-5" />
            </DialogPrimitive.Close>
          </div>

          <div className="relative flex-1">
            <Image
              key={images[index]}
              src={images[index]}
              alt={count > 1 ? `${name} — view ${index + 1}` : name}
              fill
              sizes="100vw"
              className="object-contain animate-in fade-in-0 duration-300"
            />
            {count > 1 && (
              <>
                <button
                  type="button"
                  onClick={prev}
                  aria-label="Previous photo"
                  className="absolute top-1/2 left-3 flex size-12 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-none bg-white/10 text-white transition-colors hover:bg-white/25"
                >
                  <ChevronLeftIcon className="size-6" />
                </button>
                <button
                  type="button"
                  onClick={next}
                  aria-label="Next photo"
                  className="absolute top-1/2 right-3 flex size-12 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-none bg-white/10 text-white transition-colors hover:bg-white/25"
                >
                  <ChevronRightIcon className="size-6" />
                </button>
              </>
            )}
          </div>

          {count > 1 && (
            <div className="flex justify-center gap-2 px-5 py-5">
              {images.map((img, i) => (
                <button
                  key={img}
                  type="button"
                  onClick={() => onIndexChange(i)}
                  aria-label={`Show photo ${i + 1}`}
                  className={cn(
                    "relative h-16 w-12 cursor-pointer overflow-hidden border-0 p-0 transition-opacity",
                    i === index ? "opacity-100 ring-1 ring-white" : "opacity-40 hover:opacity-80"
                  )}
                >
                  <Image src={img} alt="" fill sizes="48px" className="object-cover" />
                </button>
              ))}
            </div>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
