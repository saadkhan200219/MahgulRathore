/**
 * A windowed list of page numbers with "…" for gaps — always shows the first page, the last
 * page, and the current page ± 1, e.g. for page 5 of 20: [1, "…", 4, 5, 6, "…", 20]. Keeps the
 * control a fixed, scannable width instead of a button per page once there are more than a few.
 *
 * Isomorphic: shared by the admin (button-based) Pagination and the storefront's link-based
 * ListingPagination.
 */
export function getPageList(page: number, totalPages: number): (number | "…")[] {
  const keep = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...keep].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);

  const result: (number | "…")[] = [];
  let previous = 0;
  for (const p of sorted) {
    if (previous && p - previous > 1) result.push("…");
    result.push(p);
    previous = p;
  }
  return result;
}
