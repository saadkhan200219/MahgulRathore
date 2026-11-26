import Link from "next/link";
import { ChevronRightIcon, SearchIcon } from "lucide-react";
import { ProductCard } from "@/components/store/ProductCard";
import { ListingShell } from "@/components/store/listing/ListingShell";
import { ListingPagination } from "@/components/store/listing/ListingPagination";
import { Button } from "@/components/ui/button";
import { hasListingFilters, type ListingQuery } from "@/lib/listing-url";
import { routes, type NavCategory } from "@/lib/navigation";
import type { ListingResult } from "@/lib/catalog";
import { cn } from "@/lib/utils";

export interface Crumb {
  name: string;
  href: string;
}

/**
 * The full storefront listing page body, shared by /products, /category/[slug] and
 * /new-arrivals. Server-rendered: the heading, breadcrumb, sub-category links, every product card
 * and the pagination are real HTML that search engines can read and follow. Only the filters
 * (ListingShell) are interactive client code.
 */
export function ListingView({
  basePath,
  query,
  eyebrow,
  title,
  description,
  breadcrumbs,
  chips,
  categories,
  activeCategorySlug,
  result,
}: {
  basePath: string;
  query: ListingQuery;
  eyebrow?: string;
  title: string;
  description?: string | null;
  breadcrumbs: Crumb[];
  /** Sub-category (or sibling) quick links under the heading. */
  chips?: { name: string; href: string; active: boolean }[];
  categories: NavCategory[] | null;
  activeCategorySlug?: string;
  result: ListingResult;
}) {
  const { products, pagination, facets } = result;
  const search = typeof query.search === "string" ? query.search : undefined;
  const filtered = hasListingFilters(query);

  return (
    <div className="mx-auto max-w-[var(--container-max)] px-5 pt-8 pb-16 md:px-8 md:pt-10">
      <nav aria-label="Breadcrumb" className="mb-8">
        <ol className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0 text-xs tracking-wide text-text-muted">
          {breadcrumbs.map((crumb, i) => {
            const last = i === breadcrumbs.length - 1;
            return (
              <li key={crumb.href} className="flex items-center gap-1.5">
                {last ? (
                  <span aria-current="page" className="text-[var(--color-text)]">
                    {crumb.name}
                  </span>
                ) : (
                  <>
                    <Link href={crumb.href} className="text-text-muted no-underline transition-colors hover:text-[var(--color-text)]">
                      {crumb.name}
                    </Link>
                    <ChevronRightIcon className="size-3 text-text-subtle" />
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      <header className="mb-10 animate-in fade-in-0 slide-in-from-bottom-2 duration-700 md:mb-12">
        {eyebrow && <p className="mb-3 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase">{eyebrow}</p>}
        <h1 className="font-heading text-5xl leading-[1] font-medium tracking-[-0.01em] md:text-7xl">{title}</h1>
        {search ? (
          <p className="mt-5 flex items-center gap-2 text-text-muted">
            <SearchIcon className="size-4" />
            {pagination.total} {pagination.total === 1 ? "result" : "results"} for &ldquo;{search}&rdquo;
          </p>
        ) : (
          description && <p className="mt-5 max-w-2xl leading-relaxed text-text-muted">{description}</p>
        )}

        {chips && chips.length > 0 && (
          <div className="no-scrollbar -mx-5 mt-8 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:px-0">
            {chips.map((chip) => (
              <Link
                key={chip.href}
                href={chip.href}
                aria-current={chip.active ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-full border px-5 py-2.5 text-xs tracking-[0.12em] uppercase no-underline transition-colors duration-200",
                  chip.active
                    ? "border-primary bg-primary text-white"
                    : "border-border text-[var(--color-text)] hover:border-primary"
                )}
              >
                {chip.name}
              </Link>
            ))}
          </div>
        )}
      </header>

      <ListingShell
        basePath={basePath}
        query={query}
        categories={categories}
        activeCategorySlug={activeCategorySlug}
        facets={facets}
        total={pagination.total}
      >
        {products.length === 0 ? (
          <div className="flex flex-col items-center py-24 text-center">
            <p className="font-heading text-3xl">{filtered ? "Nothing matches those filters" : "Nothing here yet"}</p>
            <p className="mt-3 max-w-sm text-text-muted">
              {filtered
                ? "Try removing a filter or two — or start fresh."
                : "New pieces are on their way. In the meantime, explore the rest of the collection."}
            </p>
            <Button
              variant="outline-strong"
              size="xl"
              className="mt-8"
              render={<Link href={filtered ? basePath : routes.shop} />}
            >
              {filtered ? "Clear filters" : "Shop all products"}
            </Button>
          </div>
        ) : (
          <>
            <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-12 p-0 md:grid-cols-3 md:gap-x-6">
              {products.map((product, i) => (
                <li key={product.id}>
                  <ProductCard
                    product={product}
                    priority={i < 3}
                    sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 26vw"
                  />
                </li>
              ))}
            </ul>
            <ListingPagination basePath={basePath} query={query} page={pagination.page} totalPages={pagination.totalPages} />
          </>
        )}
      </ListingShell>
    </div>
  );
}
