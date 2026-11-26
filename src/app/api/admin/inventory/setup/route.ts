import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth-guard";

// One-time (idempotent) migration from the old single global `ProductVariant.stock` column to
// per-warehouse rows. Safe to call more than once — it only acts while no warehouses exist yet.
// The /admin/warehouses page shows a "Set up per-warehouse inventory" button that calls this;
// once it has run, that button disappears (warehouses now exist) and never runs again.
export async function POST(req: NextRequest) {
  try {
    requireAdmin(req);

    const existingCount = await prisma.warehouse.count();
    if (existingCount > 0) {
      return NextResponse.json(
        { error: "Warehouses already exist — this one-time setup has already run" },
        { status: 409 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      // The two known warehouses (see AGENTS request): both in California, San Francisco is the
      // one concrete location so far. Exact street addresses aren't known yet — added later from
      // the Warehouses page.
      const sf = await tx.warehouse.create({
        data: { name: "San Francisco Warehouse", code: "SF-1", city: "San Francisco", state: "CA", country: "US", isDefault: true },
      });
      const second = await tx.warehouse.create({
        data: { name: "California Warehouse 2", code: "CA-2", state: "CA", country: "US" },
      });

      const variants = await tx.productVariant.findMany({ select: { id: true, stock: true } });

      if (variants.length > 0) {
        // Legacy stock moves entirely to the default (San Francisco) warehouse; the second
        // warehouse starts at 0 until real counts are entered.
        await tx.variantStock.createMany({
          data: variants.map((v) => ({ variantId: v.id, warehouseId: sf.id, quantity: v.stock })),
        });
        await tx.variantStock.createMany({
          data: variants.map((v) => ({ variantId: v.id, warehouseId: second.id, quantity: 0 })),
        });
        await tx.stockAdjustment.createMany({
          data: variants
            .filter((v) => v.stock !== 0)
            .map((v) => ({
              variantId: v.id,
              warehouseId: sf.id,
              delta: v.stock,
              reason: "initial_stock",
              note: "Migrated from the old single global stock count",
            })),
        });
      }

      return { warehousesCreated: 2, variantsBackfilled: variants.length };
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    return NextResponse.json({ error: "Inventory setup failed" }, { status: 500 });
  }
}
