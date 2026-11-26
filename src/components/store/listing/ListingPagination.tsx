import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { getPageList } from "@/lib/pagination";
import { listingHref, type ListingQuery } from "@/lib/listing-url";
import { cn } from "@/lib/utils";

/**
 * Server-rendered, link-based pagination for storefront listings. Real <a href> links (not click
 * handlers) so search engines can crawl every page of a category, and the page works without JS.
 */
export function ListingPagination({
  basePath,
  query,
  page,
  totalPages,
}: {
  basePath: string;
  query: ListingQuery;
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;

  const href = (p: number) => listingHref(basePath, query, { page: String(p) });
  const pages = getPageList(page, totalPages);
  const cell =
    "flex size-11 items-center justify-center text-sm no-underline transition-colors duration-200";

  return (
    <nav aria-label="Pagination" className="mt-20 flex flex-col items-center gap-5">
      <div className="flex items-center gap-1">
        {page > 1 ? (
          <Link href={href(page - 1)} rel="prev" aria-label="Previous page" className={cn(cell, "text-[var(--color-text)] hover:bg-bg-muted")}>
            <ChevronLeftIcon className="size-4" />
          </Link>
        ) : (
          <span aria-hidden="true" className={cn(cell, "text-text-subtle")}>
            <ChevronLeftIcon className="size-4" />
          </span>
        )}

        {pages.map((p, i) =>
          p === "…" ? (
            <span key={`gap-${i}`} className="px-1 text-sm text-text-muted select-none">
              …
            </span>
          ) : p === page ? (
            <span key={p} aria-current="page" className={cn(cell, "bg-primary font-medium text-white")}>
              {p}
            </span>
          ) : (
            <Link key={p} href={href(p)} aria-label={`Page ${p}`} className={cn(cell, "text-[var(--color-text)] hover:bg-bg-muted")}>
              {p}
            </Link>
          )
        )}

        {page < totalPages ? (
          <Link href={href(page + 1)} rel="next" aria-label="Next page" className={cn(cell, "text-[var(--color-text)] hover:bg-bg-muted")}>
            <ChevronRightIcon className="size-4" />
          </Link>
        ) : (
          <span aria-hidden="true" className={cn(cell, "text-text-subtle")}>
            <ChevronRightIcon className="size-4" />
          </span>
        )}
      </div>
      <p className="text-xs tracking-[0.18em] text-text-muted uppercase">
        Page {page} of {totalPages}
      </p>
    </nav>
  );
}
