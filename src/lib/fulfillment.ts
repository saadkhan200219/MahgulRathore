import { prisma } from "@/lib/prisma";
import type { CartLineItem, FulfillmentPlan, FulfillmentResolution } from "@/lib/types/shipping";

/**
 * Decides which active warehouse(s) can fulfill a cart, purely by reading `VariantStock` — no
 * mutation happens here. Preference order: use a single warehouse whenever one alone can cover
 * every requested item (returning every such warehouse as a candidate plan, so the caller can
 * rate-shop between them and pick the cheapest — that's the "closest warehouse" decision). Only
 * fall back to a split across both warehouses when no single one qualifies but the combination
 * does. If even combined stock can't cover something, report exactly what's short so the caller
 * can block checkout before creating any quote.
 */
export async function resolveFulfillment(items: CartLineItem[]): Promise<FulfillmentResolution> {
  const variantIds = items.map((i) => i.variantId);

  const [warehouses, stockRows] = await Promise.all([
    prisma.warehouse.findMany({ where: { isActive: true }, select: { id: true } }),
    prisma.variantStock.findMany({
      where: { variantId: { in: variantIds }, warehouse: { isActive: true } },
      select: { variantId: true, warehouseId: true, quantity: true },
    }),
  ]);

  // stockByWarehouse.get(warehouseId).get(variantId) -> quantity available there
  const stockByWarehouse = new Map<string, Map<string, number>>();
  for (const w of warehouses) stockByWarehouse.set(w.id, new Map());
  for (const row of stockRows) {
    stockByWarehouse.get(row.warehouseId)?.set(row.variantId, row.quantity);
  }

  // Every warehouse that alone covers the full order — each is its own one-leg plan.
  const fullCandidates: FulfillmentPlan[] = [];
  for (const w of warehouses) {
    const stock = stockByWarehouse.get(w.id)!;
    const coversEverything = items.every((item) => (stock.get(item.variantId) ?? 0) >= item.quantity);
    if (coversEverything) fullCandidates.push([{ warehouseId: w.id, items }]);
  }

  if (fullCandidates.length > 0) {
    return { ok: true, plans: fullCandidates };
  }

  // No single warehouse qualifies — check whether the combination even can before trying to split.
  const combinedAvailable = new Map<string, number>();
  for (const w of warehouses) {
    const stock = stockByWarehouse.get(w.id)!;
    for (const item of items) {
      combinedAvailable.set(
        item.variantId,
        (combinedAvailable.get(item.variantId) ?? 0) + (stock.get(item.variantId) ?? 0)
      );
    }
  }

  const shortfalls = items
    .filter((item) => (combinedAvailable.get(item.variantId) ?? 0) < item.quantity)
    .map((item) => ({
      variantId: item.variantId,
      needed: item.quantity,
      available: combinedAvailable.get(item.variantId) ?? 0,
    }));

  if (shortfalls.length > 0) {
    return { ok: false, shortfalls };
  }

  // Combined stock covers everything — greedily allocate each item to whichever warehouse has
  // the most of it first, so a split only actually happens where availability forces it.
  const pool = new Map<string, Map<string, number>>();
  for (const [warehouseId, stock] of stockByWarehouse) pool.set(warehouseId, new Map(stock));

  const itemsByWarehouse = new Map<string, CartLineItem[]>();
  for (const item of items) {
    let remaining = item.quantity;
    const byAvailability = warehouses
      .map((w) => ({ id: w.id, available: pool.get(w.id)?.get(item.variantId) ?? 0 }))
      .sort((a, b) => b.available - a.available);

    for (const w of byAvailability) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, w.available);
      if (take <= 0) continue;

      pool.get(w.id)!.set(item.variantId, w.available - take);
      remaining -= take;

      const existing = itemsByWarehouse.get(w.id) ?? [];
      existing.push({ variantId: item.variantId, quantity: take });
      itemsByWarehouse.set(w.id, existing);
    }
  }

  const splitPlan: FulfillmentPlan = [...itemsByWarehouse.entries()].map(([warehouseId, warehouseItems]) => ({
    warehouseId,
    items: warehouseItems,
  }));

  return { ok: true, plans: [splitPlan] };
}
