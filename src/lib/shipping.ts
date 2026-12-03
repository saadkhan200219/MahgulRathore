import { prisma } from "@/lib/prisma";
import { easypost } from "@/lib/easypost";
import { syncOrderShippingStatus } from "@/lib/tracking";
import { resolveFulfillment } from "@/lib/fulfillment";
import { canonicalizeItems } from "@/lib/types/shipping";
import type { CartLineItem, FulfillmentPlan, QuoteLeg, ShippingQuoteSummary } from "@/lib/types/shipping";

/** A rule the customer/checkout broke (not a server fault) — routes turn this into a readable 4xx. */
export class ShippingError extends Error {
  constructor(
    message: string,
    public status: number = 400
  ) {
    super(message);
  }
}

const QUOTE_TTL_MINUTES = 30;

/**
 * Round-trips a strongly-typed value through JSON before handing it to a Prisma `Json` field.
 * Prisma's `InputJsonValue` type doesn't structurally accept an array of a custom interface
 * directly (only plain records/primitives) — going through `unknown` this way is the standard
 * fix, and it has the bonus of guaranteeing the stored value really is JSON-safe.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toJson(value: unknown): any {
  return JSON.parse(JSON.stringify(value));
}

export interface EasyPostAddressInput {
  name: string;
  street1: string;
  street2?: string;
  city: string;
  state?: string;
  zip?: string;
  country: string;
  phone?: string;
}

export type WarehouseRow = {
  id: string;
  name: string;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string;
};

export type AddressRow = {
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string | null;
  postalCode: string | null;
  country: string;
};

export function warehouseToEasyPostAddress(w: WarehouseRow): EasyPostAddressInput {
  if (!w.addressLine1 || !w.city || !w.postalCode) {
    throw new ShippingError(
      `Warehouse "${w.name}" doesn't have a complete address yet — add one in Warehouses before shipping can be calculated`,
      422
    );
  }
  return {
    name: w.name,
    street1: w.addressLine1,
    street2: w.addressLine2 ?? undefined,
    city: w.city,
    state: w.state ?? undefined,
    zip: w.postalCode,
    country: w.country,
  };
}

export function customerToEasyPostAddress(a: AddressRow): EasyPostAddressInput {
  return {
    name: a.fullName,
    street1: a.addressLine1,
    street2: a.addressLine2 ?? undefined,
    city: a.city,
    state: a.state ?? undefined,
    zip: a.postalCode ?? undefined,
    country: a.country,
    phone: a.phone,
  };
}

/** Picks the cheapest rate off an EasyPost shipment's `.rates` array. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function cheapestRate(rates: any[]) {
  if (!rates || rates.length === 0) return null;
  return rates.reduce((min, r) => (parseFloat(r.rate) < parseFloat(min.rate) ? r : min));
}

async function loadRateShoppingContext(items: CartLineItem[]) {
  const [variants, warehouses] = await Promise.all([
    prisma.productVariant.findMany({
      where: { id: { in: items.map((i) => i.variantId) } },
      select: { id: true, weightOz: true, product: { select: { weightOz: true } } },
    }),
    prisma.warehouse.findMany({ where: { isActive: true } }),
  ]);
  // A variant's own weight wins; otherwise the product's.
  const weightByVariant = new Map(variants.map((v) => [v.id, v.weightOz ?? v.product.weightOz]));
  const warehouseById = new Map<string, WarehouseRow>(warehouses.map((w) => [w.id, w]));
  return { weightByVariant, warehouseById };
}

/** Rate-shops one fulfillment plan (1 leg = single warehouse, 2 legs = a forced split). */
async function rateShopPlan(
  plan: FulfillmentPlan,
  toAddress: EasyPostAddressInput,
  warehouseById: Map<string, WarehouseRow>,
  weightByVariant: Map<string, number>
): Promise<QuoteLeg[]> {
  const legs: QuoteLeg[] = [];

  for (const leg of plan) {
    const warehouse = warehouseById.get(leg.warehouseId);
    if (!warehouse) throw new ShippingError("A warehouse in this plan is no longer active", 409);

    const fromAddress = warehouseToEasyPostAddress(warehouse);
    const totalOz = leg.items.reduce(
      (sum, item) => sum + (weightByVariant.get(item.variantId) ?? 16) * item.quantity,
      0
    );

    const shipment = await easypost.Shipment.create({
      from_address: fromAddress,
      to_address: toAddress,
      parcel: { weight: Math.max(1, totalOz) },
    });

    const cheapest = cheapestRate(shipment.rates);
    if (!cheapest) {
      throw new ShippingError(`No shipping rates available from ${warehouse.name} to this address`, 422);
    }

    legs.push({
      warehouseId: warehouse.id,
      warehouseName: warehouse.name,
      items: leg.items,
      easypostShipmentId: shipment.id,
      easypostRateId: cheapest.id,
      carrier: cheapest.carrier,
      service: cheapest.service,
      amountCents: Math.round(parseFloat(cheapest.rate) * 100),
      estDeliveryDays: cheapest.delivery_days ?? null,
    });
  }

  return legs;
}

/** Rate-shops every candidate plan and returns the cheapest total — this is the "closest warehouse" decision. */
async function pickCheapestLegs(
  plans: FulfillmentPlan[],
  toAddress: EasyPostAddressInput,
  warehouseById: Map<string, WarehouseRow>,
  weightByVariant: Map<string, number>
): Promise<{ legs: QuoteLeg[]; totalShippingCents: number }> {
  let best: { legs: QuoteLeg[]; totalShippingCents: number } | null = null;

  for (const plan of plans) {
    const legs = await rateShopPlan(plan, toAddress, warehouseById, weightByVariant);
    const totalShippingCents = legs.reduce((sum, l) => sum + l.amountCents, 0);
    if (!best || totalShippingCents < best.totalShippingCents) {
      best = { legs, totalShippingCents };
    }
  }

  if (!best) throw new ShippingError("Could not calculate shipping for this order", 500);
  return best;
}

function toSummary(quote: { id: string; legs: unknown; totalShippingCents: number; expiresAt: Date }): ShippingQuoteSummary {
  const legs = quote.legs as QuoteLeg[];
  return {
    quoteId: quote.id,
    totalShippingCents: quote.totalShippingCents,
    expiresAt: quote.expiresAt.toISOString(),
    legs: legs.map((l) => ({
      warehouseName: l.warehouseName,
      carrier: l.carrier,
      service: l.service,
      estDeliveryDays: l.estDeliveryDays,
      amountCents: l.amountCents,
    })),
  };
}

/**
 * Only products that are live in the store can be bought. Without this, a draft or archived
 * product could still be ordered by calling the checkout APIs directly with its variant id.
 */
export async function assertPurchasable(variantIds: string[]) {
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds } },
    select: { id: true, product: { select: { status: true } } },
  });
  const unavailable = variantIds.length !== new Set(variants.map((v) => v.id)).size ||
    variants.some((v) => v.product.status !== "active");
  if (unavailable) {
    throw new ShippingError("One of the items in your cart is no longer available", 409);
  }
}

/** Computes and persists a shipping quote for a cart + address. Nothing is charged or reserved yet. */
export async function createShippingQuote(
  userId: string,
  addressId: string,
  items: CartLineItem[]
): Promise<ShippingQuoteSummary> {
  const canonical = canonicalizeItems(items);
  if (canonical.length === 0) throw new ShippingError("Your cart is empty");

  const address = await prisma.address.findFirst({ where: { id: addressId, userId, deletedAt: null } });
  if (!address) throw new ShippingError("Address not found", 404);

  await assertPurchasable(canonical.map((i) => i.variantId));

  const resolution = await resolveFulfillment(canonical);
  if (!resolution.ok) {
    const detail = resolution.shortfalls
      .map((s) => `${s.variantId} (need ${s.needed}, have ${s.available})`)
      .join(", ");
    throw new ShippingError(`Some items don't have enough stock: ${detail}`, 409);
  }

  const { weightByVariant, warehouseById } = await loadRateShoppingContext(canonical);
  const toAddress = customerToEasyPostAddress(address);
  const { legs, totalShippingCents } = await pickCheapestLegs(resolution.plans, toAddress, warehouseById, weightByVariant);

  const quote = await prisma.shippingQuote.create({
    data: {
      userId,
      addressId,
      itemsSnapshot: toJson(canonical),
      legs: toJson(legs),
      totalShippingCents,
      status: "active",
      expiresAt: new Date(Date.now() + QUOTE_TTL_MINUTES * 60 * 1000),
    },
  });

  return toSummary(quote);
}

/**
 * Loads a quote for use at checkout-session-creation time. If it's expired, silently re-quotes
 * using the same address/items (nothing has been charged yet, so this is free) and extends it —
 * the customer never sees an error just because they took a while to check out.
 */
export async function redeemQuote(quoteId: string, userId: string, items: CartLineItem[]) {
  const quote = await prisma.shippingQuote.findFirst({ where: { id: quoteId, userId } });
  if (!quote) throw new ShippingError("Shipping quote not found — please re-calculate shipping", 404);
  if (quote.status === "consumed") {
    throw new ShippingError("This shipping quote was already used — please re-calculate shipping", 409);
  }

  const canonicalSubmitted = canonicalizeItems(items);
  const canonicalStored = canonicalizeItems(quote.itemsSnapshot as unknown as CartLineItem[]);
  const sameItems =
    canonicalSubmitted.length === canonicalStored.length &&
    canonicalSubmitted.every(
      (item, i) => item.variantId === canonicalStored[i].variantId && item.quantity === canonicalStored[i].quantity
    );
  if (!sameItems) {
    throw new ShippingError("Your cart changed since shipping was calculated — please re-calculate shipping", 409);
  }

  if (quote.expiresAt > new Date()) {
    return quote;
  }

  // Expired — recompute against the same address/items and extend this same row in place.
  const resolution = await resolveFulfillment(canonicalStored);
  if (!resolution.ok) {
    throw new ShippingError("Some items in your cart sold out while checking out — please review your cart", 409);
  }
  const { weightByVariant, warehouseById } = await loadRateShoppingContext(canonicalStored);
  const address = await prisma.address.findFirstOrThrow({ where: { id: quote.addressId } });
  const toAddress = customerToEasyPostAddress(address);
  const { legs, totalShippingCents } = await pickCheapestLegs(resolution.plans, toAddress, warehouseById, weightByVariant);

  return prisma.shippingQuote.update({
    where: { id: quote.id },
    data: { legs: toJson(legs), totalShippingCents, expiresAt: new Date(Date.now() + QUOTE_TTL_MINUTES * 60 * 1000) },
  });
}

export async function markQuoteConsumed(quoteId: string) {
  await prisma.shippingQuote.update({ where: { id: quoteId }, data: { status: "consumed" } });
}

/**
 * Buys the label for one already-created Shipment row, post-payment. Best-effort: if the stored
 * rate is no longer available, re-quotes that one leg and buys the new rate, recording any cost
 * increase in `note` (absorbed — never re-charges the customer). If EasyPost is unreachable or
 * everything fails, leaves the shipment `PENDING_PURCHASE` with a note for manual/automatic retry
 * rather than throwing — a shipping-label hiccup must never undo an already-confirmed payment.
 */
export async function buyShipmentLeg(
  shipmentId: string,
  requote: { warehouse: WarehouseRow; toAddress: EasyPostAddressInput; items: CartLineItem[]; weightByVariant: Map<string, number> }
): Promise<void> {
  const record = await prisma.shipment.findUniqueOrThrow({ where: { id: shipmentId } });

  // Buying and recording are deliberately separate: only a failed BUY may fall through to a
  // re-quote. If saving a bought label failed inside the same try, a second label would be bought.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let bought: any;
  let note: string | undefined;

  try {
    // .buy()'s second argument is a rate id (string) or a full rate object — never a partial
    // { id } shape. record.easypostRateId is nullable in the schema defensively; in practice
    // it's always set at creation time, but guard anyway and fall through to the re-quote path.
    if (!record.easypostRateId) throw new Error("No rate stored for this shipment");
    bought = await easypost.Shipment.buy(record.easypostShipmentId, record.easypostRateId);
  } catch (firstError) {
    console.error(`Shipment ${shipmentId}: buy with stored rate failed, re-quoting`, firstError);

    try {
      const totalOz = requote.items.reduce(
        (sum, item) => sum + (requote.weightByVariant.get(item.variantId) ?? 16) * item.quantity,
        0
      );
      const freshShipment = await easypost.Shipment.create({
        from_address: warehouseToEasyPostAddress(requote.warehouse),
        to_address: requote.toAddress,
        parcel: { weight: Math.max(1, totalOz) },
      });
      const cheapest = cheapestRate(freshShipment.rates);
      if (!cheapest) throw new Error("No rates available on re-quote");

      const newAmountCents = Math.round(parseFloat(cheapest.rate) * 100);
      bought = await easypost.Shipment.buy(freshShipment.id, cheapest.id);
      note =
        newAmountCents > record.amountCents
          ? `Original rate expired. Actual cost was USD ${(newAmountCents / 100).toFixed(2)} vs the USD ${(record.amountCents / 100).toFixed(2)} charged — difference absorbed.`
          : "Original rate expired; re-quoted at purchase time.";
    } catch (secondError) {
      console.error(`Shipment ${shipmentId}: re-quote and buy also failed — needs manual retry`, secondError);
      await prisma.shipment.update({
        where: { id: shipmentId },
        data: { note: "Automatic label purchase failed twice. Needs manual retry from the order page." },
      });
      return;
    }
  }

  try {
    await applyPurchaseResult(shipmentId, bought, note);
    await syncOrderShippingStatus(record.orderId);
  } catch (saveError) {
    // The label IS bought — log everything needed to record it by hand; never buy again here.
    console.error(
      `Shipment ${shipmentId}: label bought (EasyPost ${bought?.id}, tracking ${bought?.tracking_code}) but saving it failed`,
      saveError
    );
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function applyPurchaseResult(shipmentId: string, bought: any, note?: string) {
  await prisma.shipment.update({
    where: { id: shipmentId },
    data: {
      // Differs from the quoted shipment when the label was bought on a re-quote.
      easypostShipmentId: bought.id ?? undefined,
      trackingCode: bought.tracking_code ?? null,
      trackingUrl: bought.tracker?.public_url ?? null,
      estDeliveryDate: bought.tracker?.est_delivery_date ? new Date(bought.tracker.est_delivery_date) : null,
      carrier: bought.selected_rate?.carrier ?? undefined,
      service: bought.selected_rate?.service ?? undefined,
      labelUrl: bought.postage_label?.label_url ?? null,
      status: "PURCHASED",
      purchasedAt: new Date(),
      ...(note ? { note } : {}),
    },
  });
}
