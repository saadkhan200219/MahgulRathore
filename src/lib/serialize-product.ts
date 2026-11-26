import type { Product, SizeChart } from "@/lib/types/product";
import { sumStock } from "@/lib/stock-math";

// Structural, not imported from the generated Prisma client — avoids coupling
// this to the exact export shape of whichever Prisma client generator is
// configured. Matches the shape of a `prisma.product.findMany({ include: {
// category: true, variants: true } })` result closely enough for our purposes.
interface RawProduct {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  images: string[];
  categoryId: string | null;
  category: { id: string; name: string; slug: string } | null;
  basePrice: unknown;
  comparePrice: unknown;
  costPrice: unknown;
  status: string;
  tags: string[];
  isFeatured: boolean;
  isNewArrival: boolean;
  sizeChart?: unknown;
  weightOz: number;
  variants: {
    id: string;
    size: string;
    color: string;
    sku: string;
    // Fetched pre-filtered to active warehouses only (see callers) — summed into `stock` below.
    stockEntries: { quantity: number }[];
    priceOverride: unknown;
  }[];
}

// Prisma's Decimal fields aren't directly serializable to a client component
// prop — this is the one place that conversion happens for server-fetched
// product data (mirrors the shape src/lib/types/product.ts expects).
export function serializeProduct(p: RawProduct): Product {
  // costPrice is what the business pays for the item — internal data that must never reach a
  // customer's browser. This serializer only feeds public/storefront pages, so it's dropped here.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { costPrice, ...publicFields } = p;
  return {
    ...publicFields,
    basePrice: Number(p.basePrice),
    comparePrice: p.comparePrice ? Number(p.comparePrice) : undefined,
    description: p.description ?? undefined,
    categoryId: p.categoryId ?? undefined,
    category: p.category ?? undefined,
    status: p.status as "draft" | "active" | "archived",
    sizeChart: (p.sizeChart as SizeChart | null | undefined) ?? undefined,
    variants: p.variants.map((v) => {
      const { stockEntries, ...rest } = v;
      return {
        ...rest,
        stock: sumStock(stockEntries),
        priceOverride: v.priceOverride ? Number(v.priceOverride) : undefined,
      };
    }),
  };
}
