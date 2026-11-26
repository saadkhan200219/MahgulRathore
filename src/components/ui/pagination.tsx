"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getPageList } from "@/lib/pagination";

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** When given together with `limit`, shows "Showing X–Y of Z <itemLabel>" next to the controls. */
  total?: number;
  limit?: number;
  itemLabel?: string;
  className?: string;
}

/**
 * Shared pagination control for every list page (admin tables and the storefront shop grid).
 * Renders nothing when there's only one page, so callers can drop it in unconditionally.
 */
export function Pagination({ page, totalPages, onPageChange, total, limit, itemLabel, className }: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages = getPageList(page, totalPages);
  const canShowRange = total !== undefined && !!limit;
  const rangeStart = canShowRange ? (page - 1) * limit! + 1 : undefined;
  const rangeEnd = canShowRange ? Math.min(page * limit!, total!) : undefined;

  return (
    <nav
      aria-label="Pagination"
      className={`flex flex-col items-center gap-3 sm:flex-row sm:justify-between ${className ?? ""}`}
    >
      <p className="text-sm text-text-muted">
        {canShowRange
          ? `Showing ${rangeStart}–${rangeEnd} of ${total}${itemLabel ? ` ${itemLabel}` : ""}`
          : total !== undefined
          ? `${total}${itemLabel ? ` ${itemLabel}` : " results"}`
          : `Page ${page} of ${totalPages}`}
      </p>

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeftIcon className="size-4" />
        </Button>

        {pages.map((p, i) =>
          p === "…" ? (
            <span key={`ellipsis-${i}`} className="px-1 text-sm text-text-muted select-none">
              …
            </span>
          ) : (
            <Button
              key={p}
              type="button"
              variant={p === page ? "default" : "outline"}
              size="icon-sm"
              onClick={() => onPageChange(p)}
              aria-current={p === page ? "page" : undefined}
              aria-label={`Page ${p}`}
            >
              {p}
            </Button>
          )
        )}

        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          <ChevronRightIcon className="size-4" />
        </Button>
      </div>
    </nav>
  );
}
