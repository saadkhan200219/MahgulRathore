import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { z } from "zod";
import { sizeChartSchema, cleanSizeChart } from "@/lib/size-chart";
import { withStockBreakdown } from "@/lib/inventory";
import { listProducts, parseListingParams } from "@/lib/catalog";

// Live catalog data — never serve a build-time snapshot.
export const dynamic = "force-dynamic";

const variantSchema = z.object({
  size: z.string().min(1),
  // Optional — a product with no specific colour sends none (stored as an empty string).
  color: z.string().trim().max(60).default(""),
  sku: z.string().min(1),
  // warehouseId -> quantity. Total stock is never sent by the client — it's always computed
  // server-side from these per-warehouse rows.
  stockByWarehouse: z.record(z.string(), z.number().int().min(0)).default({}),
  priceOverride: z.number().positive().optional(),
  // Per-variant packed weight; empty/absent = fall back to the product's weight.
  weightOz: z.number().int().positive().nullish(),
});

const productSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2),
  description: z.string().optional(),
  images: z.array(z.string()).default([]),
  categoryId: z.string().optional(),
  basePrice: z.number().positive(),
  comparePrice: z.number().positive().optional(),
  costPrice: z.number().positive().optional(),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
  isFeatured: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
  variants: z.array(variantSchema).min(1, "At least one variant is required"),
  sizeChart: sizeChartSchema.optional(),
  // Ounces — used for EasyPost shipping-rate calculation. Defaults to a generic 16oz placeholder.
  weightOz: z.number().int().positive().default(16),
});

// Public: only active products, with search/category/price/size/color/stock/sort/pagination.
// The query itself lives in src/lib/catalog.ts, shared with the server-rendered storefront pages.
// `facets=0` skips the two global size/color facet queries (used by live search suggestions).
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const result = await listProducts(parseListingParams(searchParams), {
      facets: searchParams.get("facets") !== "0",
    });
    return NextResponse.json(result);
  } catch (err) {
    // Logged to the PM2 error log so a failure here is diagnosable instead of a silent empty page.
    console.error("GET /api/products failed:", err);
    return NextResponse.json({ error: "Failed to load products" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    requireAdmin(req);
    const body = await req.json();
    const data = productSchema.parse(body);

    const skus = data.variants.map((v) => v.sku);
    const existingSkus = await prisma.productVariant.findMany({
      where: { sku: { in: skus } },
      select: { sku: true },
    });
    if (existingSkus.length > 0) {
      return NextResponse.json(
        { error: `SKU(s) already in use: ${existingSkus.map((s) => s.sku).join(", ")}` },
        { status: 409 }
      );
    }

    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          name: data.name,
          slug: data.slug,
          description: data.description,
          images: data.images,
          categoryId: data.categoryId,
          basePrice: data.basePrice,
          comparePrice: data.comparePrice,
          costPrice: data.costPrice,
          status: data.status,
          isFeatured: data.isFeatured,
          isNewArrival: data.isNewArrival,
          tags: data.tags,
          sizeChart: cleanSizeChart(data.sizeChart, data.variants.map((v) => v.size)),
          weightOz: data.weightOz,
          variants: {
            create: data.variants.map((v) => ({
              size: v.size,
              color: v.color,
              sku: v.sku,
              priceOverride: v.priceOverride,
              weightOz: v.weightOz ?? null,
              stockEntries: {
                create: Object.entries(v.stockByWarehouse).map(([warehouseId, quantity]) => ({
                  warehouseId,
                  quantity,
                })),
              },
            })),
          },
        },
        include: {
          category: true,
          variants: { include: { stockEntries: { include: { warehouse: true } } } },
        },
      });

      // Audit trail: log the stock each new variant started with.
      const initialAdjustments = created.variants.flatMap((v) =>
        v.stockEntries
          .filter((e) => e.quantity !== 0)
          .map((e) => ({ variantId: v.id, warehouseId: e.warehouseId, delta: e.quantity, reason: "initial_stock" }))
      );
      if (initialAdjustments.length > 0) {
        await tx.stockAdjustment.createMany({ data: initialAdjustments });
      }

      return created;
    });

    return NextResponse.json(
      { ...product, variants: product.variants.map(withStockBreakdown) },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues }, { status: 400 });
    }
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}