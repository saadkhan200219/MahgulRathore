"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckIcon, ChevronDownIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { sortSizes } from "@/lib/constants/sizes";
import { colorToHex, isLightColor } from "@/lib/colors";
import { formatUsd } from "@/lib/money";
import { listingHref, toSearchParams, type ListingQuery } from "@/lib/listing-url";
import { categoryHref, routes, type NavCategory } from "@/lib/navigation";
import { cn } from "@/lib/utils";

// Labels only — the valid values themselves are enforced server-side in src/lib/catalog.ts.
const SORT_LABELS: Record<string, string> = {
  newest: "Newest",
  price_asc: "Price: Low to High",
  price_desc: "Price: High to Low",
  name_asc: "Name: A–Z",
};

type Query = Record<string, string | undefined>;

function flatten(query: ListingQuery): Query {
  const out: Query = {};
  toSearchParams(query).forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

function splitList(value: string | undefined): string[] {
  return value ? value.split(",").filter(Boolean) : [];
}

/**
 * The interactive half of a storefront listing (shop, category, new arrivals). The product grid
 * itself is server-rendered and passed in as `children`; this component owns the filters, sort,
 * active-filter chips and the mobile filter drawer.
 *
 * Every filter is a URL change (shareable, back-button friendly). Changes are applied
 * optimistically — chips and checkmarks update instantly — while the server renders the new
 * results inside a transition, during which the current grid dims instead of blanking.
 */
export function ListingShell({
  basePath,
  query,
  categories,
  activeCategorySlug,
  facets,
  total,
  children,
}: {
  basePath: string;
  query: ListingQuery;
  /** null hides the category section (e.g. on New Arrivals). */
  categories: NavCategory[] | null;
  activeCategorySlug?: string;
  facets: { sizes: string[]; colors: string[] };
  total: number;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [current, setCurrent] = useState<Query>(() => flatten(query));
  const [mobileOpen, setMobileOpen] = useState(false);

  // Server navigation finished (or back/forward) — adopt the real query as the source of truth.
  const queryKey = toSearchParams(query).toString();
  useEffect(() => {
    setCurrent(flatten(query));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);

  const navigate = (patch: Record<string, string | null>) => {
    const href = listingHref(basePath, current, patch);
    const next = flatten(Object.fromEntries(new URL(href, "http://x").searchParams));
    setCurrent(next);
    startTransition(() => {
      router.push(href, { scroll: false });
    });
  };

  const sizes = splitList(current.sizes);
  const colors = splitList(current.colors);
  const inStock = current.inStock === "true";
  const sort = current.sort ?? "newest";

  const toggleList = (key: "sizes" | "colors", value: string) => {
    const list = key === "sizes" ? sizes : colors;
    const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
    navigate({ [key]: next.length > 0 ? next.join(",") : null });
  };

  // Active-filter chips (each removable) + count for the mobile "Filters" button.
  const chips: { key: string; label: string; remove: () => void }[] = [];
  if (current.search) chips.push({ key: "search", label: `“${current.search}”`, remove: () => navigate({ search: null }) });
  sizes.forEach((s) => chips.push({ key: `size-${s}`, label: `Size ${s}`, remove: () => toggleList("sizes", s) }));
  colors.forEach((c) => chips.push({ key: `color-${c}`, label: c, remove: () => toggleList("colors", c) }));
  if (current.minPrice || current.maxPrice) {
    const label = current.minPrice && current.maxPrice
      ? `${formatUsd(current.minPrice)} – ${formatUsd(current.maxPrice)}`
      : current.minPrice
      ? `From ${formatUsd(current.minPrice)}`
      : `Up to ${formatUsd(current.maxPrice)}`;
    chips.push({ key: "price", label, remove: () => navigate({ minPrice: null, maxPrice: null }) });
  }
  if (inStock) chips.push({ key: "stock", label: "In stock", remove: () => navigate({ inStock: null }) });

  const filterPanel = (
    <FilterPanel
      basePath={basePath}
      current={current}
      categories={categories}
      activeCategorySlug={activeCategorySlug}
      facets={facets}
      sizes={sizes}
      colors={colors}
      inStock={inStock}
      onToggle={toggleList}
      onNavigate={navigate}
      onGo={(href) => startTransition(() => router.push(href))}
    />
  );

  return (
    <div>
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-4 border-y border-border py-3">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex cursor-pointer items-center gap-2 border-none bg-transparent px-0 text-xs font-semibold tracking-[0.18em] text-[var(--color-text)] uppercase lg:hidden"
          >
            <SlidersHorizontalIcon className="size-4" strokeWidth={1.5} />
            Filters{chips.length > 0 && <span className="text-accent">({chips.length})</span>}
          </button>
          <p className="hidden text-xs tracking-[0.18em] text-text-muted uppercase lg:block" aria-live="polite">
            {total} {total === 1 ? "Product" : "Products"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden text-xs tracking-[0.18em] text-text-muted uppercase sm:inline">Sort</span>
          <Select value={sort} onValueChange={(v) => navigate({ sort: v === "newest" ? null : (v as string) })}>
            <SelectTrigger className="h-9 w-[190px] rounded-none border-border text-xs">
              <SelectValue>{(v: string) => SORT_LABELS[v] ?? "Newest"}</SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              {Object.entries(SORT_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Active filter chips */}
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-4">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.remove}
              className="group flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-bg-subtle py-1.5 pr-2.5 pl-3.5 text-xs text-[var(--color-text)] transition-colors animate-in fade-in-0 zoom-in-95 duration-200 hover:border-primary"
            >
              {chip.label}
              <XIcon className="size-3 text-text-muted group-hover:text-[var(--color-text)]" />
            </button>
          ))}
          <Link href={basePath} scroll={false} className="ml-1 text-xs text-text-muted underline underline-offset-4 hover:text-[var(--color-text)]">
            Clear all
          </Link>
        </div>
      )}

      <div className="mt-8 flex gap-12">
        <aside aria-label="Filters" className="hidden w-60 shrink-0 lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2 pb-8">{filterPanel}</div>
        </aside>

        <div
          aria-busy={isPending}
          className={cn("min-w-0 flex-1 transition-opacity duration-300", isPending && "pointer-events-none opacity-45")}
        >
          {children}
        </div>
      </div>

      {/* Mobile filters */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="bottom">
          <SheetHeader>
            <SheetTitle>Filter &amp; Sort</SheetTitle>
          </SheetHeader>
          <SheetBody>
            <div className="mb-8">
              <p className="mb-3 text-[11px] font-semibold tracking-[0.22em] uppercase">Sort by</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(SORT_LABELS).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => navigate({ sort: value === "newest" ? null : value })}
                    className={cn(
                      "cursor-pointer rounded-full border px-4 py-2 text-xs transition-colors",
                      sort === value ? "border-primary bg-primary text-white" : "border-border bg-transparent text-[var(--color-text)]"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {filterPanel}
          </SheetBody>
          <SheetFooter className="flex gap-3">
            {chips.length > 0 && (
              <Button variant="outline-strong" size="xl" className="flex-1" render={<Link href={basePath} scroll={false} onClick={() => setMobileOpen(false)} />}>
                Clear
              </Button>
            )}
            <Button variant="default" size="xl" className="flex-1" onClick={() => setMobileOpen(false)}>
              {isPending ? "Updating…" : `Show ${total} ${total === 1 ? "result" : "results"}`}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function FilterSection({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-border py-5 first:pt-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between border-none bg-transparent p-0 text-left text-[11px] font-semibold tracking-[0.22em] text-[var(--color-text)] uppercase"
      >
        {title}
        <ChevronDownIcon className={cn("size-4 transition-transform duration-300", open && "rotate-180")} />
      </button>
      {open && <div className="mt-4 animate-in fade-in-0 slide-in-from-top-1 duration-300">{children}</div>}
    </div>
  );
}

function FilterPanel({
  basePath,
  current,
  categories,
  activeCategorySlug,
  facets,
  sizes,
  colors,
  inStock,
  onToggle,
  onNavigate,
  onGo,
}: {
  basePath: string;
  current: Query;
  categories: NavCategory[] | null;
  activeCategorySlug?: string;
  facets: { sizes: string[]; colors: string[] };
  sizes: string[];
  colors: string[];
  inStock: boolean;
  onToggle: (key: "sizes" | "colors", value: string) => void;
  onNavigate: (patch: Record<string, string | null>) => void;
  /** Navigate to another listing inside a transition, so the current grid dims while it loads. */
  onGo: (href: string) => void;
}) {
  const [minPrice, setMinPrice] = useState(current.minPrice ?? "");
  const [maxPrice, setMaxPrice] = useState(current.maxPrice ?? "");

  useEffect(() => {
    setMinPrice(current.minPrice ?? "");
    setMaxPrice(current.maxPrice ?? "");
  }, [current.minPrice, current.maxPrice]);

  const applyPrice = () => onNavigate({ minPrice: minPrice || null, maxPrice: maxPrice || null });

  // Category links stay real <a href> links (crawlable, open-in-new-tab works), but a plain click
  // navigates inside a transition so the current grid dims while the next category loads.
  const follow = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onGo(href);
  };

  // Category links keep the shopper's other filters (size, color…) when switching category.
  const { page: _page, ...carry } = current;
  void _page;
  const linkClass = (active: boolean) =>
    cn(
      "block py-1.5 text-sm no-underline transition-colors duration-200",
      active ? "font-medium text-accent" : "text-text-muted hover:text-[var(--color-text)]"
    );

  return (
    <div>
      {categories && categories.length > 0 && (
        <FilterSection title="Category">
          <ul className="m-0 list-none p-0">
            <li>
              <Link href={listingHref(routes.shop, carry)} onClick={(e) => follow(e, listingHref(routes.shop, carry))} className={linkClass(basePath === routes.shop)}>
                All Products
              </Link>
            </li>
            {categories.map((main) => (
              <li key={main.id}>
                <Link href={listingHref(categoryHref(main), carry)} onClick={(e) => follow(e, listingHref(categoryHref(main), carry))} className={linkClass(activeCategorySlug === main.slug)}>
                  {main.name}
                </Link>
                {main.children.length > 0 && (
                  <ul className="m-0 mb-1 list-none border-l border-border p-0 pl-3">
                    {main.children.map((sub) => (
                      <li key={sub.id}>
                        <Link href={listingHref(categoryHref(sub), carry)} onClick={(e) => follow(e, listingHref(categoryHref(sub), carry))} className={linkClass(activeCategorySlug === sub.slug)}>
                          {sub.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </FilterSection>
      )}

      {facets.sizes.length > 0 && (
        <FilterSection title="Size">
          <div className="grid grid-cols-4 gap-2">
            {sortSizes(facets.sizes).map((size) => {
              const active = sizes.includes(size);
              return (
                <button
                  key={size}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggle("sizes", size)}
                  className={cn(
                    "h-10 cursor-pointer border text-xs font-medium tracking-wide transition-all duration-200",
                    active
                      ? "border-primary bg-primary text-white"
                      : "border-border bg-transparent text-[var(--color-text)] hover:border-primary"
                  )}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </FilterSection>
      )}

      {facets.colors.length > 0 && (
        <FilterSection title="Color">
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {facets.colors.map((color) => {
              const active = colors.includes(color);
              const hex = colorToHex(color);
              return (
                <li key={color}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onToggle("colors", color)}
                    className="group flex w-full cursor-pointer items-center gap-3 border-none bg-transparent px-0 py-1.5 text-left text-sm text-[var(--color-text)]"
                  >
                    <span
                      className={cn(
                        "relative flex size-6 shrink-0 items-center justify-center rounded-full ring-offset-2 transition-all duration-200",
                        active ? "ring-1 ring-primary" : "group-hover:ring-1 group-hover:ring-border-strong",
                        (!hex || isLightColor(hex)) && "border border-border-strong"
                      )}
                      style={hex ? { backgroundColor: hex } : undefined}
                    >
                      {active && (
                        <CheckIcon
                          className={cn("size-3.5", hex && !isLightColor(hex) ? "text-white" : "text-primary")}
                          strokeWidth={2.5}
                        />
                      )}
                    </span>
                    <span className={cn(active ? "font-medium" : "text-text-muted group-hover:text-[var(--color-text)]")}>{color}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </FilterSection>
      )}

      <FilterSection title="Price (USD)">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyPrice();
          }}
          className="flex flex-col gap-3"
        >
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor={`min-${basePath}`}>Minimum price</label>
            <input
              id={`min-${basePath}`}
              type="number"
              inputMode="decimal"
              min={0}
              placeholder="Min"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="h-10 w-full min-w-0 border border-border bg-transparent px-3 text-sm outline-none transition-colors focus:border-primary"
            />
            <span className="text-text-subtle">–</span>
            <label className="sr-only" htmlFor={`max-${basePath}`}>Maximum price</label>
            <input
              id={`max-${basePath}`}
              type="number"
              inputMode="decimal"
              min={0}
              placeholder="Max"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="h-10 w-full min-w-0 border border-border bg-transparent px-3 text-sm outline-none transition-colors focus:border-primary"
            />
          </div>
          <button
            type="submit"
            className="h-10 cursor-pointer border border-primary bg-transparent text-[11px] font-semibold tracking-[0.18em] text-[var(--color-text)] uppercase transition-colors hover:bg-primary hover:text-white"
          >
            Apply
          </button>
        </form>
      </FilterSection>

      <FilterSection title="Availability">
        <button
          type="button"
          role="switch"
          aria-checked={inStock}
          onClick={() => onNavigate({ inStock: inStock ? null : "true" })}
          className="flex w-full cursor-pointer items-center justify-between border-none bg-transparent p-0 text-sm text-[var(--color-text)]"
        >
          In stock only
          <span
            className={cn(
              "relative h-6 w-11 rounded-full transition-colors duration-300",
              inStock ? "bg-primary" : "bg-border-strong"
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-[var(--shadow-sm)] transition-transform duration-300 ease-out-expo",
                inStock && "translate-x-5"
              )}
            />
          </span>
        </button>
      </FilterSection>
    </div>
  );
}
