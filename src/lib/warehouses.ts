import { prisma } from "@/lib/prisma";

// Server-side rules for warehouses — mirrors the pattern in src/lib/categories.ts.

/** A rule the admin broke (not a server fault) — routes turn this into a readable 4xx. */
export class WarehouseRuleError extends Error {
  constructor(
    message: string,
    public status: number = 400
  ) {
    super(message);
  }
}

/**
 * A warehouse can only be hard-deleted if it never held any stock and has no adjustment history —
 * otherwise deleting it would silently erase real inventory data (and orphan the audit trail).
 * The normal way to retire a warehouse is to deactivate it instead (isActive: false), which keeps
 * its rows and history intact and just excludes it from "available to sell" totals.
 */
export async function assertWarehouseDeletable(warehouseId: string) {
  const [stockCount, adjustmentCount] = await Promise.all([
    prisma.variantStock.count({ where: { warehouseId, quantity: { gt: 0 } } }),
    prisma.stockAdjustment.count({ where: { warehouseId } }),
  ]);

  if (stockCount > 0) {
    throw new WarehouseRuleError(
      `This warehouse still holds stock in ${stockCount} variant${stockCount === 1 ? "" : "s"}. Move that stock to 0 first, or deactivate the warehouse instead of deleting it`,
      409
    );
  }
  if (adjustmentCount > 0) {
    throw new WarehouseRuleError(
      "This warehouse has stock history. Deactivate it instead of deleting it, so that history stays intact",
      409
    );
  }
}
