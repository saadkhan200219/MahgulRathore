import { prisma } from "@/lib/prisma";
import { sumStock, type StockAdjustmentReason } from "@/lib/stock-math";

// Warehouse-level stock is the only source of truth (see prisma/schema.prisma — VariantStock).
// Everything here reads/writes those rows; nothing computes or caches a total anywhere else.

// Accepts either the top-level `prisma` client or a `tx` handed in by `prisma.$transaction`
// (both expose the same delegates structurally) — lets callers compose these into their own
// transaction (e.g. product create/update already run inside one).
type Db = Pick<typeof prisma, "variantStock" | "stockAdjustment" | "productVariant" | "warehouse">;

export interface StockByWarehouseEntry {
  warehouseId: string;
  warehouseName: string;
  warehouseCode: string;
  isActive: boolean;
  quantity: number;
}

type VariantWithStockEntries = {
  stockEntries: { quantity: number }[];
};

type VariantWithStockBreakdown = {
  stockEntries: {
    quantity: number;
    warehouseId: string;
    warehouse: { name: string; code: string; isActive: boolean };
  }[];
};

/**
 * Storefront/public-list shape: drop the raw rows, keep only the computed total. Callers should
 * fetch `stockEntries` filtered to active warehouses only (`where: { warehouse: { isActive: true } }`)
 * so this total never counts stock sitting in a deactivated warehouse.
 */
export function withComputedStock<V extends VariantWithStockEntries>(
  variant: V
): Omit<V, "stockEntries"> & { stock: number } {
  const { stockEntries, ...rest } = variant;
  return { ...rest, stock: sumStock(stockEntries) };
}

/**
 * Admin-editing shape: keep the full per-warehouse breakdown (including inactive warehouses, so
 * leftover stock there is still visible) alongside the computed total, which only counts active
 * warehouses — matching what a customer can actually buy.
 */
export function withStockBreakdown<V extends VariantWithStockBreakdown>(
  variant: V
): Omit<V, "stockEntries"> & { stock: number; stockByWarehouse: StockByWarehouseEntry[] } {
  const { stockEntries, ...rest } = variant;
  const stockByWarehouse = stockEntries.map((e) => ({
    warehouseId: e.warehouseId,
    warehouseName: e.warehouse.name,
    warehouseCode: e.warehouse.code,
    isActive: e.warehouse.isActive,
    quantity: e.quantity,
  }));
  return {
    ...rest,
    stock: sumStock(stockByWarehouse.filter((w) => w.isActive)),
    stockByWarehouse,
  };
}

/**
 * Applies an admin-submitted `{ warehouseId: quantity }` map to one variant's stock rows,
 * upserting each row and logging a StockAdjustment for whatever actually changed. Safe to call
 * with a bare `{}` (no-op). Pass `tx` when composing into a larger transaction (product
 * create/update already do); pass the plain `prisma` client for a standalone call.
 */
export async function upsertVariantStock(
  db: Db,
  variantId: string,
  stockByWarehouse: Record<string, number>,
  reason: StockAdjustmentReason,
  note?: string
): Promise<void> {
  const entries = Object.entries(stockByWarehouse);
  if (entries.length === 0) return;

  const existing = await db.variantStock.findMany({
    where: { variantId, warehouseId: { in: entries.map(([id]) => id) } },
  });
  const existingByWarehouse = new Map(existing.map((e) => [e.warehouseId, e.quantity]));

  for (const [warehouseId, quantity] of entries) {
    const previous = existingByWarehouse.get(warehouseId);
    if (previous === quantity) continue; // no real change — skip the write and the audit noise

    await db.variantStock.upsert({
      where: { variantId_warehouseId: { variantId, warehouseId } },
      create: { variantId, warehouseId, quantity },
      update: { quantity },
    });

    const delta = quantity - (previous ?? 0);
    if (delta !== 0) {
      await db.stockAdjustment.create({ data: { variantId, warehouseId, delta, reason, note } });
    }
  }
}

/**
 * Called once, right after a new warehouse is created, so every existing variant immediately has
 * an explicit 0 row for it. Keeps the invariant "every variant has a row for every warehouse"
 * true going forward — without it, a variant created before this warehouse existed would be
 * invisible to aggregate queries (like the low-stock count) that group by warehouse.
 */
export async function backfillWarehouseAcrossVariants(db: Db, warehouseId: string): Promise<number> {
  const variants = await db.productVariant.findMany({ select: { id: true } });
  if (variants.length === 0) return 0;

  await db.variantStock.createMany({
    data: variants.map((v) => ({ variantId: v.id, warehouseId, quantity: 0 })),
    skipDuplicates: true,
  });
  return variants.length;
}

/**
 * Atomically decrements stock for one order-item allocation, at payment-confirmation time.
 * Unlike `upsertVariantStock` (a check-then-act read-then-write, fine for a single admin editing
 * a field), this is a single conditional `UPDATE` with the stock check built into the `WHERE`
 * clause — no read-then-write gap, so two webhooks racing on the last unit can't both "succeed."
 * Returns `false` (no row changed) if there wasn't enough stock, so the caller can abort the
 * surrounding transaction instead of overselling.
 */
export async function decrementForOrder(
  db: Db,
  variantId: string,
  warehouseId: string,
  quantity: number,
  note?: string
): Promise<boolean> {
  const result = await db.variantStock.updateMany({
    where: { variantId, warehouseId, quantity: { gte: quantity } },
    data: { quantity: { decrement: quantity } },
  });
  if (result.count === 0) return false;

  await db.stockAdjustment.create({
    data: { variantId, warehouseId, delta: -quantity, reason: "order_placed", note },
  });
  return true;
}

/** Reverses `decrementForOrder` — an order being cancelled, or a return being restocked. */
export async function restockForOrder(
  db: Db,
  variantId: string,
  warehouseId: string,
  quantity: number,
  reason: "order_cancelled" | "return_restock",
  note?: string
): Promise<void> {
  await db.variantStock.update({
    where: { variantId_warehouseId: { variantId, warehouseId } },
    data: { quantity: { increment: quantity } },
  });
  await db.stockAdjustment.create({ data: { variantId, warehouseId, delta: quantity, reason, note } });
}

/** How many distinct variants have less than `threshold` units across active warehouses. */
export async function countLowStockVariants(threshold: number): Promise<number> {
  const rows = await prisma.variantStock.groupBy({
    by: ["variantId"],
    where: { warehouse: { isActive: true } },
    _sum: { quantity: true },
    having: { quantity: { _sum: { lt: threshold } } },
  });
  return rows.length;
}
