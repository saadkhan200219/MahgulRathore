// Isomorphic types + helpers shared between the fulfillment/shipping libs (server-only, they
// import Prisma) and API route bodies. No server-only imports here.

export interface CartLineItem {
  variantId: string;
  quantity: number;
}

/**
 * Normalizes a cart's line items so two lists can be compared for equality regardless of array
 * order or accidental duplicate rows for the same variant: merges duplicates by summing quantity,
 * drops zero-quantity rows, sorts by variantId. Apply this on write (building a quote's snapshot)
 * and on read (comparing a checkout-session request against that snapshot) — never compare raw,
 * un-normalized arrays, since a naive JSON.stringify compare would reject a valid cart just
 * because it serialized in a different order.
 */
export function canonicalizeItems(items: CartLineItem[]): CartLineItem[] {
  const totals = new Map<string, number>();
  for (const item of items) {
    totals.set(item.variantId, (totals.get(item.variantId) ?? 0) + item.quantity);
  }
  return [...totals.entries()]
    .filter(([, quantity]) => quantity > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([variantId, quantity]) => ({ variantId, quantity }));
}

/** True if two (already-arbitrary-order) item lists represent the same cart. */
export function itemsMatch(a: CartLineItem[], b: CartLineItem[]): boolean {
  const canonicalA = canonicalizeItems(a);
  const canonicalB = canonicalizeItems(b);
  if (canonicalA.length !== canonicalB.length) return false;
  return canonicalA.every((item, i) => item.variantId === canonicalB[i].variantId && item.quantity === canonicalB[i].quantity);
}

/** One purchasable shipment leg within a quote — one warehouse fulfilling some/all of the order. */
export interface QuoteLeg {
  warehouseId: string;
  // Denormalized alongside warehouseId (same convention as StockAdjustment.warehouseId) — avoids
  // an extra lookup everywhere a quote or order summary is displayed.
  warehouseName: string;
  items: CartLineItem[];
  easypostShipmentId: string;
  easypostRateId: string;
  carrier: string;
  service: string;
  amountCents: number;
  estDeliveryDays: number | null;
}

/** The friendly, client-facing shape returned by POST /api/checkout/shipping-quote. */
export interface ShippingQuoteSummary {
  quoteId: string;
  totalShippingCents: number;
  expiresAt: string;
  legs: {
    warehouseName: string;
    carrier: string;
    service: string;
    estDeliveryDays: number | null;
    amountCents: number;
  }[];
}

/** One warehouse fulfilling some or all of the order — the pre-rate-shopping version of a QuoteLeg. */
export interface FulfillmentLeg {
  warehouseId: string;
  items: CartLineItem[];
}

/** A complete way to fulfill the order: one leg (single warehouse) or two (a forced split). */
export type FulfillmentPlan = FulfillmentLeg[];

/**
 * Result of resolving which warehouse(s) can fulfill a cart — see src/lib/fulfillment.ts.
 * `plans` holds every viable way to fulfill the order: more than one entry only when multiple
 * single warehouses can each cover it alone (rate-shop between them and pick cheapest); exactly
 * one entry when only one warehouse qualifies, or when a split was forced by availability.
 */
export type FulfillmentResolution =
  | { ok: true; plans: FulfillmentPlan[] }
  | { ok: false; shortfalls: { variantId: string; needed: number; available: number }[] };
