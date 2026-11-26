"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MinusIcon, PlusIcon, RulerIcon, ShieldCheckIcon } from "lucide-react";
import { toast } from "sonner";
import { useCartStore } from "@/store/cartStore";
import { useUiStore } from "@/store/uiStore";
import { useHasHydrated } from "@/lib/use-has-hydrated";
import { formatUsd } from "@/lib/money";
import { withColor } from "@/lib/variant-label";
import { routes } from "@/lib/navigation";
import { MEASUREMENT_FIELDS, MEASUREMENT_UNIT, sortSizes } from "@/lib/constants/sizes";
import type { Product } from "@/lib/types/product";
import { PriceTag } from "@/components/store/PriceTag";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Everything interactive about buying a product: size selection, the size chart, quantity
 * and add-to-cart (plus the sticky mobile bar). There is deliberately NO colour picker — the
 * client sells by size only. A variant is resolved from the chosen size alone (colour is an
 * optional label on the variant, shown in the cart/orders only when one was set in admin).
 *
 * The selection/quantity/stock rules are carried over unchanged from the original product page,
 * at the client's explicit request:
 *  - quantity starts at 0 (the customer picks how many) and resets to 0 whenever the selected
 *    variant changes or after a successful add;
 *  - clicking a selected size again deselects it;
 *  - quantity is capped at stock minus what's already in the cart (cartStore.addItem also caps).
 * Sizes that are sold out are struck through — but stay clickable, so the shopper is never stuck.
 *
 * The page mounts this with `key={product.id}`, so navigating between products always starts fresh.
 */
export function ProductPurchasePanel({ product }: { product: Product }) {
  const hydrated = useHasHydrated();
  const addItem = useCartStore((s) => s.addItem);
  const cartItems = useCartStore((s) => s.items);
  const openCart = useUiStore((s) => s.openCart);

  const [size, setSize] = useState<string | null>(null);
  // Starts at 0 — the customer chooses how many, nothing is pre-filled.
  const [quantity, setQuantity] = useState(0);

  const sizes = useMemo(() => sortSizes(Array.from(new Set(product.variants.map((v) => v.size)))), [product]);

  // One variant per size in practice. If a product still has several colours of one size (older
  // data), prefer one that is in stock so the customer is never handed a sold-out colour while
  // another is available.
  const selectedVariant = useMemo(() => {
    if (!size) return undefined;
    const ofSize = product.variants.filter((v) => v.size === size);
    return ofSize.find((v) => v.stock > 0) ?? ofSize[0];
  }, [product, size]);

  // Read the persisted cart only after hydration, so server HTML and first render match.
  const alreadyInCart = useMemo(
    () => (hydrated ? cartItems.find((i) => i.variantId === selectedVariant?.id)?.quantity ?? 0 : 0),
    [hydrated, cartItems, selectedVariant]
  );
  const remainingStock = selectedVariant ? Math.max(0, selectedVariant.stock - alreadyInCart) : 0;

  // Reset quantity whenever the selected variant changes (including when an option is
  // deselected), so it never carries over a number that's invalid for the new selection.
  useEffect(() => {
    setQuantity(0);
  }, [selectedVariant?.id]);

  // Can this size actually be bought?
  const sizeBuyable = (s: string) => product.variants.some((v) => v.size === s && v.stock > 0);

  // Size chart: only sizes this product sells that have at least one measurement, and only the
  // measurement columns someone filled in.
  const chartRows = useMemo(() => {
    const chart = product.sizeChart;
    if (!chart) return [];
    return sizes.filter((s) => MEASUREMENT_FIELDS.some(({ key }) => typeof chart[s]?.[key] === "number"));
  }, [product, sizes]);
  const chartColumns = MEASUREMENT_FIELDS.filter(({ key }) =>
    chartRows.some((s) => typeof product.sizeChart?.[s]?.[key] === "number")
  );

  // The only thing the customer has to pick before a quantity / add-to-cart makes sense.
  const missingOptions = size ? "" : "a size";
  const price = selectedVariant?.priceOverride ?? product.basePrice;
  const soldOut = selectedVariant ? remainingStock <= 0 : false;

  const handleAddToCart = () => {
    if (missingOptions) {
      toast.error(`Please select ${missingOptions}`);
      return;
    }
    if (!selectedVariant) {
      toast.error("This combination isn't available");
      return;
    }
    if (quantity < 1) {
      toast.error("Please choose a quantity");
      return;
    }
    if (selectedVariant.stock <= 0) {
      toast.error("This variant is out of stock");
      return;
    }
    if (remainingStock <= 0) {
      toast.error(
        alreadyInCart > 0 ? `You already have all ${selectedVariant.stock} in your cart` : "This variant is out of stock"
      );
      return;
    }
    if (quantity > remainingStock) {
      toast.error(`Only ${remainingStock} more available`);
      return;
    }

    const added = addItem(
      {
        variantId: selectedVariant.id!,
        productId: product.id,
        slug: product.slug,
        name: product.name,
        image: product.images[0],
        size: selectedVariant.size,
        color: selectedVariant.color,
        // Always store a real number (the API may send Decimal prices as text).
        price: Number(price),
        stock: selectedVariant.stock,
      },
      quantity
    );

    if (added > 0) {
      toast.success("Added to cart");
      setQuantity(0); // back to the default, ready for the next add
      openCart(); // show the slide-out bag so the shopper sees what they just added
    } else {
      toast.error("No more stock available for this variant");
    }
  };

  const stockMessage = !selectedVariant
    ? missingOptions
      ? `Select ${missingOptions} to choose a quantity`
      : "This combination isn't available"
    : selectedVariant.stock <= 0
    ? "Out of stock"
    : remainingStock <= 0
    ? `All ${selectedVariant.stock} already in your cart`
    : remainingStock <= 5
    ? `Only ${remainingStock} left`
    : `${remainingStock} available`;

  const addLabel = soldOut ? "Out of Stock" : "Add to Cart";

  return (
    <div>
      {product.category && (
        <p className="mb-3 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase">{product.category.name}</p>
      )}
      <h1 className="font-heading text-4xl leading-[1.05] font-medium tracking-[-0.01em] md:text-5xl">{product.name}</h1>
      <PriceTag
        price={price}
        comparePrice={selectedVariant?.priceOverride ? undefined : product.comparePrice}
        size="lg"
        className="mt-4"
      />

      <div className="my-8 h-px bg-border" />

      {/* Size */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[11px] font-semibold tracking-[0.22em] uppercase">
            Size{size && <span className="ml-2 font-normal tracking-normal text-text-muted normal-case">— {size}</span>}
          </p>
          <Link href={routes.sizeGuide} className="inline-flex items-center gap-1.5 text-xs text-text-muted underline-offset-4 hover:text-[var(--color-text)] hover:underline">
            <RulerIcon className="size-3.5" strokeWidth={1.5} />
            Size Guide
          </Link>
        </div>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {sizes.map((s) => {
            const selected = size === s;
            const buyable = sizeBuyable(s);
            return (
              <button
                key={s}
                type="button"
                // Click again to deselect.
                onClick={() => setSize((current) => (current === s ? null : s))}
                aria-pressed={selected}
                aria-label={`Size ${s}${buyable ? "" : " (sold out)"}`}
                className={cn(
                  "h-11 cursor-pointer border text-sm font-medium transition-all duration-200",
                  selected
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-transparent text-[var(--color-text)] hover:border-primary",
                  !buyable && !selected && "text-text-subtle line-through decoration-1"
                )}
              >
                {s}
              </button>
            );
          })}
        </div>
      </div>

      {/* Size chart — garment measurements per size, selected size highlighted. */}
      {chartRows.length > 0 && (
        <div className="mt-7">
          <p className="mb-3 text-[11px] font-semibold tracking-[0.22em] uppercase">
            Measurements <span className="font-normal tracking-normal text-text-muted normal-case">({MEASUREMENT_UNIT})</span>
          </p>
          <div className="overflow-x-auto border border-border">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-bg-subtle">
                  <th scope="col" className="px-4 py-2.5 text-left text-[11px] font-semibold tracking-[0.16em] text-text-muted uppercase">
                    Size
                  </th>
                  {chartColumns.map(({ key, label }) => (
                    <th key={key} scope="col" className="px-4 py-2.5 text-left text-[11px] font-semibold tracking-[0.16em] text-text-muted uppercase">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {chartRows.map((s) => (
                  <tr key={s} className={cn("border-t border-border transition-colors", size === s && "bg-accent/[0.06]")}>
                    <th scope="row" className={cn("px-4 py-2.5 text-left font-semibold", size === s && "text-accent")}>
                      {s}
                    </th>
                    {chartColumns.map(({ key }) => (
                      <td key={key} className={cn("px-4 py-2.5", size === s ? "font-medium" : "text-text-muted")}>
                        {product.sizeChart?.[s]?.[key] ?? "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Quantity */}
      <div className="mt-7 flex flex-wrap items-center gap-5">
        <div className="flex items-center border border-border">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(0, q - 1))}
            disabled={quantity <= 0}
            aria-label="Decrease quantity"
            className="flex size-11 cursor-pointer items-center justify-center border-none bg-transparent text-[var(--color-text)] transition-colors hover:bg-bg-subtle disabled:cursor-not-allowed disabled:opacity-30"
          >
            <MinusIcon className="size-4" />
          </button>
          <span className="min-w-10 text-center tabular-nums" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(q + 1, remainingStock))}
            disabled={!selectedVariant || quantity >= remainingStock}
            aria-label="Increase quantity"
            className="flex size-11 cursor-pointer items-center justify-center border-none bg-transparent text-[var(--color-text)] transition-colors hover:bg-bg-subtle disabled:cursor-not-allowed disabled:opacity-30"
          >
            <PlusIcon className="size-4" />
          </button>
        </div>
        <span
          className={cn(
            "text-sm",
            selectedVariant && remainingStock > 0 && remainingStock <= 5 ? "font-medium text-accent" : "text-text-muted"
          )}
        >
          {stockMessage}
        </span>
      </div>

      <Button
        variant="default"
        size="xl"
        onClick={handleAddToCart}
        disabled={soldOut}
        className="mt-7 hidden w-full md:flex"
      >
        {addLabel}
      </Button>

      <p className="mt-5 flex items-center gap-2 text-xs text-text-muted">
        <ShieldCheckIcon className="size-4" strokeWidth={1.5} />
        Secure checkout
      </p>

      {/* Sticky mobile add-to-cart bar */}
      <div className="fixed inset-x-0 bottom-0 z-[var(--z-sticky-header)] flex items-center gap-4 border-t border-border bg-bg/95 p-4 backdrop-blur md:hidden">
        <div className="min-w-0">
          <p className="truncate text-xs text-text-muted">{selectedVariant ? withColor(selectedVariant.size, selectedVariant.color) : product.name}</p>
          <p className="font-medium whitespace-nowrap">{formatUsd(price)}</p>
        </div>
        <Button variant="default" size="xl" onClick={handleAddToCart} disabled={soldOut} className="flex-1">
          {addLabel}
        </Button>
      </div>
    </div>
  );
}
