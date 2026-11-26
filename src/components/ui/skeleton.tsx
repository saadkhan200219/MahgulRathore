import { cn } from "@/lib/utils";

/** Shimmering placeholder block — neutral greys from the existing palette only. */
export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div aria-hidden="true" className={cn("skeleton-shimmer rounded-[var(--radius-md)]", className)} {...props} />;
}

/** Placeholder matching a ProductCard (3:4 image + two text lines). */
export function ProductCardSkeleton() {
  return (
    <div>
      <Skeleton className="aspect-[3/4] w-full rounded-none" />
      <Skeleton className="mt-4 h-4 w-3/4" />
      <Skeleton className="mt-2 h-4 w-1/3" />
    </div>
  );
}

/** A full product-grid placeholder for route-level loading.tsx files. */
export function ProductGridSkeleton({ count = 8, columns = "grid-cols-2 md:grid-cols-3 xl:grid-cols-4" }: { count?: number; columns?: string }) {
  return (
    <div className={cn("grid gap-x-5 gap-y-10", columns)}>
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}
