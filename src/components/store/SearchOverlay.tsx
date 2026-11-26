"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import axios from "axios";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { ArrowRightIcon, SearchIcon, XIcon } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { useUiStore } from "@/store/uiStore";
import { routes } from "@/lib/navigation";
import { PriceTag } from "@/components/store/PriceTag";
import { Skeleton } from "@/components/ui/skeleton";
import type { Product } from "@/lib/types/product";

const SUGGESTION_LIMIT = 6;

/**
 * Full-width search panel that drops from the top of the screen. Shows live product suggestions
 * as you type (debounced, stale requests cancelled) using the existing public products API, and
 * Enter goes to the full results page. Matches product names only — the copy says "products"
 * so it never promises more than it searches.
 */
export function SearchOverlay() {
  const router = useRouter();
  const pathname = usePathname();
  const open = useUiStore((s) => s.searchOpen);
  const setOpen = useUiStore((s) => s.setSearchOpen);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname, setOpen]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      setTotal(0);
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setTotal(0);
      setLoading(false);
      return;
    }

    setLoading(true);
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiClient.get<{ products: Product[]; pagination: { total: number } }>("/products", {
          params: { search: q, limit: SUGGESTION_LIMIT, facets: 0 },
          signal: controller.signal,
        });
        setResults(res.data.products);
        setTotal(res.data.pagination.total);
        setLoading(false);
      } catch (err) {
        if (axios.isCancel(err)) return;
        setResults([]);
        setTotal(0);
        setLoading(false);
      }
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setOpen(false);
    router.push(routes.search(q));
  };

  const trimmed = query.trim();

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="sheet-backdrop fixed inset-0 z-[var(--z-overlay)] bg-black/45 supports-backdrop-filter:backdrop-blur-[2px]" />
        <DialogPrimitive.Popup
          initialFocus={inputRef}
          className="sheet-top fixed inset-x-0 top-0 z-[var(--z-modal)] max-h-[92vh] overflow-y-auto bg-[var(--color-bg)] text-[var(--color-text)] shadow-[var(--shadow-modal)] outline-none"
        >
          <DialogPrimitive.Title className="sr-only">Search products</DialogPrimitive.Title>
          <div className="mx-auto max-w-[var(--container-max)] px-4 pt-6 pb-10 md:px-8 md:pt-10">
            <form onSubmit={submit} className="flex items-center gap-4 border-b border-primary pb-3">
              <SearchIcon className="size-6 shrink-0 text-text-muted" strokeWidth={1.5} />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products"
                aria-label="Search products"
                className="min-w-0 flex-1 border-none bg-transparent font-heading text-2xl text-[var(--color-text)] outline-none placeholder:text-text-subtle md:text-4xl"
              />
              <DialogPrimitive.Close
                aria-label="Close search"
                className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-[var(--color-text)] transition-colors hover:bg-bg-muted"
              >
                <XIcon className="size-5" />
              </DialogPrimitive.Close>
            </form>

            <div className="mt-8 min-h-[8rem]">
              {trimmed.length < 2 ? (
                <div>
                  <p className="text-[11px] tracking-[0.2em] text-text-muted uppercase">Explore</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {[
                      { href: routes.newArrivals, label: "New Arrivals" },
                      { href: routes.shop, label: "Shop All" },
                      { href: routes.stories, label: "Stories" },
                    ].map((link) => (
                      <Link
                        key={link.label}
                        href={link.href}
                        onClick={() => setOpen(false)}
                        className="rounded-full border border-border px-4 py-2 text-sm text-[var(--color-text)] no-underline transition-colors hover:border-primary"
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : loading ? (
                <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-6">
                  {Array.from({ length: SUGGESTION_LIMIT }).map((_, i) => (
                    <div key={i}>
                      <Skeleton className="aspect-[3/4] w-full rounded-none" />
                      <Skeleton className="mt-3 h-3.5 w-3/4" />
                    </div>
                  ))}
                </div>
              ) : results.length === 0 ? (
                <p className="text-text-muted">
                  No products match &ldquo;{trimmed}&rdquo;. Try a different word, or{" "}
                  <Link href={routes.shop} onClick={() => setOpen(false)} className="text-[var(--color-text)] underline">
                    browse everything
                  </Link>
                  .
                </p>
              ) : (
                <>
                  <div className="flex items-baseline justify-between">
                    <p className="text-[11px] tracking-[0.2em] text-text-muted uppercase">
                      {total} {total === 1 ? "product" : "products"}
                    </p>
                    <Link
                      href={routes.search(trimmed)}
                      onClick={() => setOpen(false)}
                      className="group inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.16em] text-[var(--color-text)] uppercase no-underline"
                    >
                      View all results
                      <ArrowRightIcon className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                    </Link>
                  </div>
                  <ul className="m-0 mt-5 grid list-none grid-cols-2 gap-5 p-0 sm:grid-cols-3 lg:grid-cols-6">
                    {results.map((p, i) => (
                      <li key={p.id} className="animate-in fade-in-0 slide-in-from-bottom-2 duration-500 [animation-fill-mode:both]" style={{ animationDelay: `${i * 50}ms` }}>
                        <Link href={`/products/${p.slug}`} onClick={() => setOpen(false)} className="group block no-underline text-[var(--color-text)]">
                          <div className="relative aspect-[3/4] overflow-hidden bg-bg-muted">
                            {p.images[0] && (
                              <Image
                                src={p.images[0]}
                                alt={p.name}
                                fill
                                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 16vw"
                                className="object-cover transition-transform duration-700 ease-out-expo group-hover:scale-105"
                              />
                            )}
                          </div>
                          <p className="mt-3 text-sm leading-snug">{p.name}</p>
                          <PriceTag price={p.basePrice} comparePrice={p.comparePrice} className="mt-0.5" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
