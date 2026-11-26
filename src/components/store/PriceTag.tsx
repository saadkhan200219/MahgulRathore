import { formatUsd } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * Price display used everywhere on the storefront. A compare-at price higher than the selling
 * price renders as a sale: the selling price in the brand accent with the original struck through.
 * Always formatted via formatUsd ("USD 99.00") — never hand-typed.
 */
export function PriceTag({
  price,
  comparePrice,
  className,
  size = "sm",
}: {
  price: number | string;
  comparePrice?: number | string | null;
  className?: string;
  size?: "sm" | "lg";
}) {
  const current = Number(price);
  const compare = comparePrice != null ? Number(comparePrice) : NaN;
  const onSale = Number.isFinite(compare) && compare > current;

  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-2", size === "lg" ? "text-xl" : "text-sm", className)}>
      <span className={cn(onSale ? "font-semibold text-accent" : "text-[var(--color-text)]")}>{formatUsd(current)}</span>
      {onSale && (
        <span className={cn("text-text-subtle line-through", size === "lg" ? "text-base" : "text-xs")}>
          <span className="sr-only">Was </span>
          {formatUsd(compare)}
        </span>
      )}
    </p>
  );
}
