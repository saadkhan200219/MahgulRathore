// Pure, isomorphic arithmetic shared by server routes and admin client components (which can't
// import src/lib/inventory.ts directly — that file pulls in the Prisma client, which is
// server-only). Keep this file free of any server-only import.

/** Total units across whatever rows are given — sum the `quantity` on each. */
export function sumStock(entries: { quantity: number }[]): number {
  return entries.reduce((sum, e) => sum + e.quantity, 0);
}

/** Same sum, from a plain warehouseId → quantity map (what the admin editors bind inputs to). */
export function sumStockMap(stockByWarehouse: Record<string, number>): number {
  return Object.values(stockByWarehouse).reduce((sum, q) => sum + (q || 0), 0);
}

// The conventional `reason` values written to StockAdjustment.reason — kept a plain string
// column (same convention as Product.status) rather than a Prisma enum, so a new reason never
// needs a migration. Add to this list, don't invent ad-hoc strings elsewhere.
export const STOCK_ADJUSTMENT_REASONS = [
  "initial_stock", // set when a variant is first created
  "product_form_update", // admin edited a variant's stock while editing the product
  "manual_adjustment", // admin edited stock directly from the Inventory page
  "warehouse_added", // a new warehouse was created; every existing variant got a 0 row for it
  "order_placed", // reserved for when checkout is built — not yet written anywhere
  "order_cancelled", // reserved for when checkout is built — not yet written anywhere
  "return_restock", // reserved for when checkout is built — not yet written anywhere
] as const;

export type StockAdjustmentReason = (typeof STOCK_ADJUSTMENT_REASONS)[number];
