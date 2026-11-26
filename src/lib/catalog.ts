import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { getCategoryScopeIds } from "@/lib/categories";
import { serializeProduct } from "@/lib/serialize-product";
import type { Product } from "@/lib/types/product";
import type { NavCategory } from "@/lib/navigation";

// The ONE place the public product catalog is queried. Used by the public API routes
// (/api/products, /api/products/slug/[slug]) and by server-rendered storefront pages, so the shop
// page, category pages, search suggestions and the product page can never disagree about which
// products exist, what they cost, or what's in stock. Server-only (imports Prisma).

export const SORT_OPTIONS = ["newest", "price_asc", "price_desc", "name_asc"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

const sortOrderBy: Record<SortOption, { createdAt: "desc" } | { basePrice: "asc" | "desc" } | { name: "asc" }> = {
  newest: { createdAt: "desc" },
  price_asc: { basePrice: "asc" },
  price_desc: { basePrice: "desc" },
  name_asc: { name: "asc" },
};

export const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 48;

export interface ListingFilters {
  search?: string;
  categoryId?: string;
  isNewArrival?: boolean;
  page: number;
  limit: number;
  sort: SortOption;
  minPrice?: number;
  maxPrice?: number;
  sizes?: string[];
  colors?: string[];
  inStock?: boolean;
}

export interface ListingResult {
  products: Product[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  facets: { sizes: string[]; colors: string[] };
}

/** Accepts a URLSearchParams (API routes) or Next's awaited `searchParams` object (pages). */
export type ParamSource = URLSearchParams | Record<string, string | string[] | undefined>;

export function readParam(source: ParamSource, key: string): string | undefined {
  const value = source instanceof URLSearchParams ? source.get(key) : source[key];
  const single = Array.isArray(value) ? value[0] : value;
  return single === null || single === undefined || single === "" ? undefined : single;
}

function toInt(value: string | undefined, fallback: number, min: number, max: number): number {
  const n = value === undefined ? NaN : parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function toPrice(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function toList(value: string | undefined): string[] | undefined {
  const list = value?.split(",").map((s) => s.trim()).filter(Boolean);
  return list && list.length > 0 ? list : undefined;
}

/**
 * Turns raw query params into validated filters. Bad input never reaches Prisma: a non-numeric
 * `page`/`limit` (which used to 500 the API) falls back to defaults, `limit` is capped, an
 * unknown `sort` becomes "newest".
 */
export function parseListingParams(source: ParamSource): ListingFilters {
  const sort = readParam(source, "sort");
  return {
    search: readParam(source, "search"),
    categoryId: readParam(source, "categoryId"),
    isNewArrival: readParam(source, "isNewArrival") === "true",
    page: toInt(readParam(source, "page"), 1, 1, 10_000),
    limit: toInt(readParam(source, "limit"), DEFAULT_PAGE_SIZE, 1, MAX_PAGE_SIZE),
    sort: (SORT_OPTIONS as readonly string[]).includes(sort ?? "") ? (sort as SortOption) : "newest",
    minPrice: toPrice(readParam(source, "minPrice")),
    maxPrice: toPrice(readParam(source, "maxPrice")),
    sizes: toList(readParam(source, "sizes")),
    colors: toList(readParam(source, "colors")),
    inStock: readParam(source, "inStock") === "true",
  };
}

// Stock only ever counts ACTIVE warehouses (see src/lib/inventory.ts).
const activeStockInclude = {
  stockEntries: { where: { warehouse: { isActive: true } }, select: { quantity: true } },
} as const;

/** Active products matching the filters, already serialized (numbers, no costPrice). */
export async function listProducts(
  filters: ListingFilters,
  options: { facets?: boolean } = {}
): Promise<ListingResult> {
  const { facets = true } = options;
  const { page, limit } = filters;

  // A main category matches its own products and those of all its sub-categories.
  const categoryIds = filters.categoryId ? await getCategoryScopeIds(filters.categoryId) : undefined;

  const variantConditions: Record<string, unknown>[] = [];
  if (filters.sizes?.length) variantConditions.push({ size: { in: filters.sizes } });
  if (filters.colors?.length) variantConditions.push({ color: { in: filters.colors } });
  if (filters.inStock) {
    variantConditions.push({ stockEntries: { some: { quantity: { gt: 0 }, warehouse: { isActive: true } } } });
  }

  const where = {
    status: "active",
    ...(categoryIds ? { categoryId: { in: categoryIds } } : {}),
    ...(filters.isNewArrival ? { isNewArrival: true } : {}),
    ...(filters.search ? { name: { contains: filters.search, mode: "insensitive" as const } } : {}),
    ...(filters.minPrice !== undefined || filters.maxPrice !== undefined
      ? {
          basePrice: {
            ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
            ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
          },
        }
      : {}),
    ...(variantConditions.length > 0
      ? { variants: { some: variantConditions.length === 1 ? variantConditions[0] : { AND: variantConditions } } }
      : {}),
  };

  const [products, total, sizeFacets, colorFacets] = await Promise.all([
    prisma.product.findMany({
      where,
      include: { category: true, variants: { include: activeStockInclude } },
      orderBy: sortOrderBy[filters.sort],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.product.count({ where }),
    facets
      ? prisma.productVariant.findMany({
          where: { product: { status: "active" } },
          select: { size: true },
          distinct: ["size"],
        })
      : Promise.resolve([] as { size: string }[]),
    facets
      ? prisma.productVariant.findMany({
          where: { product: { status: "active" } },
          select: { color: true },
          distinct: ["color"],
        })
      : Promise.resolve([] as { color: string }[]),
  ]);

  return {
    products: products.map(serializeProduct),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    facets: {
      sizes: sizeFacets.map((v) => v.size),
      // Blank = "no specific colour" — never offered as a filter option.
      colors: colorFacets.map((v) => v.color).filter((c) => c.trim() !== ""),
    },
  };
}

/**
 * One active product by slug (with its category's parent, for breadcrumbs), or null when it
 * doesn't exist or isn't active. Wrapped in React `cache()` so a page and its generateMetadata
 * share a single query per request.
 */
export const getProductBySlug = cache(async (slug: string): Promise<Product | null> => {
  const product = await prisma.product.findUnique({
    where: { slug },
    include: {
      category: { include: { parent: true } },
      variants: { include: activeStockInclude },
    },
  });
  if (!product || product.status !== "active") return null;
  return serializeProduct(product);
});

/**
 * Active main categories with their active sub-categories — the shape the header mega menu,
 * footer and shop filter sidebar all use. React `cache()` means the store layout and the page
 * rendering inside it share one query per request.
 */
export const getNavCategories = cache(async (): Promise<NavCategory[]> => {
  return prisma.category.findMany({
    where: { isActive: true, parentId: null },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      imageUrl: true,
      children: {
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true, slug: true },
      },
    },
  });
});

/**
 * An active category by slug, with its parent (and the parent's active sub-categories, for the
 * "siblings" chips on a sub-category page) and its own active sub-categories. Null when the
 * category doesn't exist, is inactive, or sits under an inactive parent — so the page 404s
 * instead of showing an orphaned listing.
 */
export const getCategoryBySlug = cache(async (slug: string) => {
  const category = await prisma.category.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      imageUrl: true,
      isActive: true,
      updatedAt: true,
      parent: {
        select: {
          id: true,
          name: true,
          slug: true,
          isActive: true,
          children: {
            where: { isActive: true },
            orderBy: { name: "asc" },
            select: { id: true, name: true, slug: true },
          },
        },
      },
      children: {
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true, slug: true },
      },
    },
  });
  if (!category || !category.isActive || (category.parent && !category.parent.isActive)) return null;
  return category;
});
