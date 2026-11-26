// Isomorphic (safe in client and server code): the shapes and URLs the storefront navigation uses.
// Every link to a category or to New Arrivals goes through these helpers, so changing a URL
// scheme is a one-line change here instead of a hunt through every component.

export interface NavSubCategory {
  id: string;
  name: string;
  slug: string;
}

export interface NavCategory extends NavSubCategory {
  imageUrl: string | null;
  children: NavSubCategory[];
}

export const routes = {
  home: "/",
  shop: "/products",
  // A real, indexable page (the old /products?isNewArrival=true permanently redirects here).
  newArrivals: "/new-arrivals",
  stories: "/stories",
  about: "/about",
  contact: "/contact",
  faq: "/faq",
  sizeGuide: "/size-guide",
  cart: "/cart",
  checkout: "/checkout",
  login: "/login",
  register: "/register",
  profile: "/profile",
  orders: "/orders",
  addresses: "/addresses",
  search: (query: string) => `/products?search=${encodeURIComponent(query)}`,
} as const;

/**
 * URL of a category's product listing — a clean, crawlable path (`/category/leather-jackets`).
 * Category slugs are globally unique, so sub-categories need no parent prefix. Old
 * `/products?categoryId=<id>` links permanently redirect here.
 */
export function categoryHref(category: { slug: string }): string {
  return `/category/${category.slug}`;
}
