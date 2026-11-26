// Isomorphic URL helpers for the shop/category/new-arrivals listings, shared by the server-
// rendered pagination links and the client filter controls so both build identical URLs.

export type ListingQuery = Record<string, string | string[] | undefined>;

/** Query keys that narrow or reorder a listing. Any of these makes a URL a "filtered view". */
export const LISTING_FILTER_KEYS = [
  "search",
  "sort",
  "minPrice",
  "maxPrice",
  "sizes",
  "colors",
  "inStock",
  "limit",
] as const;

/** Flattens Next's searchParams object (values may be arrays) to plain strings. */
export function toSearchParams(query: ListingQuery | URLSearchParams): URLSearchParams {
  if (query instanceof URLSearchParams) return new URLSearchParams(query);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    const single = Array.isArray(value) ? value[0] : value;
    if (single !== undefined && single !== "") params.set(key, single);
  }
  return params;
}

/**
 * `basePath` + the current query with `patch` applied (null/"" deletes a key). Changing any
 * filter drops `page` unless the patch sets it, so a new filter always starts on page 1.
 */
export function listingHref(
  basePath: string,
  current: ListingQuery | URLSearchParams,
  patch: Record<string, string | null> = {}
): string {
  const params = toSearchParams(current);
  if (!("page" in patch)) params.delete("page");
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === "") params.delete(key);
    else params.set(key, value);
  }
  if (params.get("page") === "1") params.delete("page");
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

export function hasListingFilters(query: ListingQuery | URLSearchParams): boolean {
  const params = toSearchParams(query);
  return LISTING_FILTER_KEYS.some((key) => params.has(key));
}
