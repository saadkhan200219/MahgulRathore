import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";
import { z } from "zod";
import { sizeChartSchema, cleanSizeChart } from "@/lib/size-chart";
import { upsertVariantStock, withStockBreakdown } from "@/lib/inventory";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const variantSchema = z.object({
  id: z.string().optional(), // present = update existing, absent = new variant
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

const updateSchema = z.object({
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

// Unauthenticated by the original code — includes SKUs and (now) warehouse stock breakdowns,
// so this needs the same admin gate as every other admin product endpoint.
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    requireAdmin(req);
    const { id } = await params;
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        variants: { include: { stockEntries: { include: { warehouse: true } } } },
      },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json({ ...product, variants: product.variants.map(withStockBreakdown) });
  } catch (err) {
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to fetch product" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    requireAdmin(req);
    const { id } = await params;
    const body = await req.json();
    const data = updateSchema.parse(body);

    const { variants, sizeChart, ...productData } = data;

    const product = await prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: {
          ...productData,
          // Only touch the saved size chart when the request actually includes one. The admin
          // form always sends it (an empty `{}` means "clear it"); a request that omits it —
          // e.g. an old tab still open from before this existed — leaves the saved chart alone.
          ...(sizeChart !== undefined
            ? { sizeChart: cleanSizeChart(sizeChart, variants.map((v) => v.size)) }
            : {}),
        },
      });

      if (variants) {
        const existingVariants = await tx.productVariant.findMany({ where: { productId: id } });
        const incomingIds = variants.filter((v) => v.id).map((v) => v.id);

        // Delete variants removed from the incoming list
        const toDelete = existingVariants.filter((v) => !incomingIds.includes(v.id));
        if (toDelete.length > 0) {
          await tx.productVariant.deleteMany({
            where: { id: { in: toDelete.map((v) => v.id) } },
          });
        }

        // Update existing, create new
        for (const v of variants) {
          if (v.id) {
            await tx.productVariant.update({
              where: { id: v.id },
              // `?? null` matters: an emptied override arrives as `undefined`, which Prisma
              // treats as "leave unchanged" — so without it a cleared override could never be removed.
              data: { size: v.size, color: v.color, sku: v.sku, priceOverride: v.priceOverride ?? null, weightOz: v.weightOz ?? null },
            });
            await upsertVariantStock(tx, v.id, v.stockByWarehouse, "product_form_update");
          } else {
            const created = await tx.productVariant.create({
              data: {
                size: v.size,
                color: v.color,
                sku: v.sku,
                priceOverride: v.priceOverride,
                weightOz: v.weightOz ?? null,
                productId: id,
                stockEntries: {
                  create: Object.entries(v.stockByWarehouse).map(([warehouseId, quantity]) => ({
                    warehouseId,
                    quantity,
                  })),
                },
              },
              include: { stockEntries: true },
            });
            const initialAdjustments = created.stockEntries
              .filter((e) => e.quantity !== 0)
              .map((e) => ({ variantId: created.id, warehouseId: e.warehouseId, delta: e.quantity, reason: "initial_stock" }));
            if (initialAdjustments.length > 0) {
              await tx.stockAdjustment.createMany({ data: initialAdjustments });
            }
          }
        }
      }

      return tx.product.findUnique({
        where: { id },
        include: {
          category: true,
          variants: { include: { stockEntries: { include: { warehouse: true } } } },
        },
      });
    });

    return NextResponse.json(
      product ? { ...product, variants: product.variants.map(withStockBreakdown) } : product
    );
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues }, { status: 400 });
    }
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    requireAdmin(req);
    const { id } = await params;
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Failed to delete product" }, { status: 500 });
  }
}