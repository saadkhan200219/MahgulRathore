import Link from "next/link";
import Image from "next/image";
import type { Product } from "@/lib/types/product";
import { sortSizes } from "@/lib/constants/sizes";
import { PriceTag } from "@/components/store/PriceTag";
import { cn } from "@/lib/utils";

const DEFAULT_SIZES = "(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw";

/**
 * The one product tile used by every storefront grid and carousel, so they all behave the same.
 * Pure CSS interactions (no client JS): slow image zoom, crossfade to the second photo on hover,
 * and — on hover-capable screens — a strip showing which sizes are in stock.
 */
export function ProductCard({
  product,
  priority = false,
  sizes = DEFAULT_SIZES,
  className,
}: {
  product: Pick<Product, "slug" | "name" | "images" | "basePrice" | "comparePrice" | "isNewArrival" | "variants">;
  priority?: boolean;
  /** next/image `sizes` hint — override when the card renders at a known fixed width. */
  sizes?: string;
  className?: string;
}) {
  const [primary, secondary] = product.images;
  const inStockSizes = new Set(product.variants.filter((v) => v.stock > 0).map((v) => v.size));
  const allSizes = sortSizes(Array.from(new Set(product.variants.map((v) => v.size))));
  const soldOut = product.variants.length > 0 && inStockSizes.size === 0;
  const onSale = product.comparePrice != null && Number(product.comparePrice) > Number(product.basePrice);

  return (
    <Link
      href={`/products/${product.slug}`}
      className={cn("group block no-underline text-[var(--color-text)] focus-visible:outline-none", className)}
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-bg-muted">
        {primary && (
          <Image
            src={primary}
            alt={product.name}
            fill
            priority={priority}
            sizes={sizes}
            className={cn(
              "object-cover transition-[transform,opacity] duration-[1100ms] ease-out-expo group-hover:scale-[1.045]",
              secondary && "group-hover:opacity-0",
              soldOut && "opacity-80"
            )}
          />
        )}
        {secondary && (
          <Image
            src={secondary}
            alt=""
            aria-hidden="true"
            fill
            sizes={sizes}
            className="scale-[1.045] object-cover opacity-0 transition-[transform,opacity] duration-[1100ms] ease-out-expo group-hover:scale-100 group-hover:opacity-100"
          />
        )}

        <div className="pointer-events-none absolute top-3 left-3 flex flex-col items-start gap-1.5">
          {soldOut ? (
            <span className="bg-primary/85 px-2.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-white uppercase">
              Sold out
            </span>
          ) : (
            <>
              {onSale && (
                <span className="bg-accent px-2.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-white uppercase">
                  Sale
                </span>
              )}
              {product.isNewArrival && (
                <span className="bg-white px-2.5 py-1 text-[10px] font-semibold tracking-[0.18em] text-primary uppercase">
                  New
                </span>
              )}
            </>
          )}
        </div>

        {allSizes.length > 0 && !soldOut && (
          <div className="absolute inset-x-0 bottom-0 hidden translate-y-full items-center justify-center gap-3 bg-white/92 px-3 py-3 backdrop-blur-sm transition-transform duration-500 ease-out-expo group-hover:translate-y-0 [@media(hover:hover)]:flex">
            {allSizes.map((size) => (
              <span
                key={size}
                className={cn(
                  "text-[11px] font-medium tracking-[0.08em]",
                  inStockSizes.has(size) ? "text-primary" : "text-text-subtle line-through"
                )}
              >
                {size}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-1">
        <h3 className="text-sm leading-snug font-normal tracking-wide">
          <span className="link-underline pb-0.5">{product.name}</span>
        </h3>
        <PriceTag price={product.basePrice} comparePrice={product.comparePrice} />
      </div>
    </Link>
  );
}
