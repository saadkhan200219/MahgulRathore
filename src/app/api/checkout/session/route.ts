import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { requireAuth } from "@/lib/auth-guard";
import { assertPurchasable, redeemQuote, markQuoteConsumed, ShippingError } from "@/lib/shipping";
import { hit, tooManyRequests } from "@/lib/rate-limit";
import { canonicalizeItems } from "@/lib/types/shipping";
import { generateOrderNumber } from "@/lib/order-number";
import { CLOTHING_TAX_CODE, SHIPPING_TAX_CODE } from "@/lib/tax-codes";
import type { QuoteLeg } from "@/lib/types/shipping";
import { z } from "zod";
import { withColor } from "@/lib/variant-label";

const bodySchema = z.object({
  addressId: z.string(),
  quoteId: z.string(),
  items: z
    .array(z.object({ variantId: z.string().max(64), quantity: z.number().int().positive().max(999) }))
    .min(1)
    .max(50),
});

function absoluteImageUrl(image: string | undefined): string | undefined {
  if (!image) return undefined;
  return image.startsWith("http") ? image : `${process.env.SITE_URL}${image}`;
}

// Requires login. Body is deliberately minimal — price, warehouse choice, and shipping cost are
// NEVER trusted from the client; everything is re-derived from the DB and the previously-computed
// ShippingQuote (itself re-validated against the submitted cart before use).
export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (!hit(`checkout-session:${auth.userId}`, 20, 10 * 60 * 1000)) return tooManyRequests();
    const body = await req.json();
    const parsed = bodySchema.parse(body);
    // Merge repeated variant ids into one line, the same way the quote was computed — otherwise
    // order lines and warehouse allocations could disagree.
    const data = { ...parsed, items: canonicalizeItems(parsed.items) };

    const address = await prisma.address.findFirst({
      where: { id: data.addressId, userId: auth.userId, deletedAt: null },
    });
    if (!address) {
      return NextResponse.json({ error: "Address not found" }, { status: 404 });
    }

    await assertPurchasable(data.items.map((i) => i.variantId));
    const quote = await redeemQuote(data.quoteId, auth.userId, data.items);
    if (quote.addressId !== data.addressId) {
      return NextResponse.json({ error: "Address doesn't match this shipping quote — please re-calculate shipping" }, { status: 409 });
    }
    const legs = quote.legs as unknown as QuoteLeg[];

    // Re-fetch every variant/product from the DB — price, name, and image are never taken from
    // the client (mirrors the existing pattern in products/[id]/route.ts and cartStore.ts).
    const variants = await prisma.productVariant.findMany({
      where: { id: { in: data.items.map((i) => i.variantId) } },
      include: { product: true },
    });
    const variantById = new Map(variants.map((v) => [v.id, v]));

    let subtotalCents = 0;
    const lineItems: {
      variantId: string;
      quantity: number;
      unitPriceCents: number;
      totalPriceCents: number;
      name: string;
      image?: string;
    }[] = [];

    for (const item of data.items) {
      const variant = variantById.get(item.variantId);
      if (!variant) {
        return NextResponse.json({ error: "One of the items in your cart is no longer available" }, { status: 409 });
      }
      const unitPrice = variant.priceOverride ?? variant.product.basePrice;
      const unitPriceCents = Math.round(Number(unitPrice) * 100);
      const totalPriceCents = unitPriceCents * item.quantity;
      subtotalCents += totalPriceCents;
      lineItems.push({
        variantId: item.variantId,
        quantity: item.quantity,
        unitPriceCents,
        totalPriceCents,
        name: `${variant.product.name} (${withColor(variant.size, variant.color, " / ")})`,
        image: variant.product.images[0],
      });
    }

    const orderNumber = generateOrderNumber();

    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.order.create({
        data: {
          orderNumber,
          userId: auth.userId,
          shippingAddressId: address.id,
          subtotalCents,
          shippingCostCents: quote.totalShippingCents,
          taxAmountCents: 0, // filled in from the Stripe session once payment is confirmed
          totalCents: subtotalCents + quote.totalShippingCents,
          items: {
            create: lineItems.map((li) => ({
              variantId: li.variantId,
              quantity: li.quantity,
              unitPriceCents: li.unitPriceCents,
              totalPriceCents: li.totalPriceCents,
            })),
          },
        },
        include: { items: true },
      });

      const orderItemByVariant = new Map(created.items.map((oi) => [oi.variantId, oi]));

      // One Shipment per quote leg, and one OrderItemAllocation per (leg, item) pair — the
      // warehouse split was already decided when the quote was created, so both are known now,
      // never created empty and backfilled later.
      for (const leg of legs) {
        const shipment = await tx.shipment.create({
          data: {
            orderId: created.id,
            warehouseId: leg.warehouseId,
            easypostShipmentId: leg.easypostShipmentId,
            easypostRateId: leg.easypostRateId,
            carrier: leg.carrier,
            service: leg.service,
            amountCents: leg.amountCents,
            status: "PENDING_PURCHASE",
          },
        });

        for (const legItem of leg.items) {
          const orderItem = orderItemByVariant.get(legItem.variantId);
          if (!orderItem) continue;
          await tx.orderItemAllocation.create({
            data: {
              orderItemId: orderItem.id,
              warehouseId: leg.warehouseId,
              shipmentId: shipment.id,
              quantity: legItem.quantity,
            },
          });
        }
      }

      return created;
    });

    await markQuoteConsumed(quote.id);

    // Everything from here talks to Stripe. If any of it fails, undo the two side effects above so
    // the customer can simply press Pay again: reopen the quote and cancel the unpaid order.
    try {
    // Get-or-create this user's Stripe Customer, and keep its address current for Stripe Tax.
    const user = await prisma.user.findUniqueOrThrow({ where: { id: auth.userId } });
    const customerDetails = {
      name: address.fullName,
      phone: address.phone,
      address: {
        line1: address.addressLine1,
        line2: address.addressLine2 ?? undefined,
        city: address.city,
        state: address.state ?? undefined,
        postal_code: address.postalCode ?? undefined,
        country: address.country,
      },
    };
    let stripeCustomerId = user.stripeCustomerId;
    if (stripeCustomerId) {
      try {
        await stripe.customers.update(stripeCustomerId, customerDetails);
      } catch (err) {
        // The stored id may belong to a different Stripe mode (test vs live) or a deleted
        // customer — Stripe then says it doesn't exist. Make a fresh one; anything else is real.
        if ((err as { code?: string })?.code === "resource_missing") stripeCustomerId = null;
        else throw err;
      }
    }
    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({ email: user.email, ...customerDetails });
      stripeCustomerId = customer.id;
      await prisma.user.update({ where: { id: user.id }, data: { stripeCustomerId } });
    }

    const session = await stripe.checkout.sessions.create({
      customer: stripeCustomerId,
      mode: "payment",
      // Card only (Apple Pay / Google Pay are card wallets and still appear). Delayed-settlement
      // methods such as bank debits would finish "unpaid" and could never confirm the order.
      payment_method_types: ["card"],
      line_items: lineItems.map((li) => ({
        quantity: li.quantity,
        price_data: {
          currency: "usd",
          unit_amount: li.unitPriceCents,
          // Explicit so the tax is ADDED on top of our prices (never carved out of them),
          // regardless of the Dashboard's default tax behavior — and so it matches the
          // /api/checkout/tax-estimate preview exactly.
          tax_behavior: "exclusive",
          product_data: {
            name: li.name,
            images: li.image ? [absoluteImageUrl(li.image)!] : undefined,
            tax_code: CLOTHING_TAX_CODE,
          },
        },
      })),
      shipping_options: [
        {
          shipping_rate_data: {
            type: "fixed_amount",
            display_name: legs.length > 1 ? "Shipping (2 packages)" : "Shipping",
            fixed_amount: { amount: quote.totalShippingCents, currency: "usd" },
            tax_behavior: "exclusive",
            tax_code: SHIPPING_TAX_CODE,
          },
        },
      ],
      automatic_tax: { enabled: true },
      metadata: { orderId: order.id },
      success_url: `${process.env.SITE_URL}/checkout/success?order=${orderNumber}`,
      cancel_url: `${process.env.SITE_URL}/cart`,
    });

    await prisma.order.update({ where: { id: order.id }, data: { stripeCheckoutSessionId: session.id } });

    return NextResponse.json({ url: session.url });
    } catch (stripeErr) {
      await prisma.shippingQuote.update({ where: { id: quote.id }, data: { status: quote.status } }).catch(() => {});
      await prisma.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } }).catch(() => {});
      throw stripeErr;
    }
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues }, { status: 400 });
    }
    if (err instanceof ShippingError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    // A DB order (PENDING, no stripeCheckoutSessionId) may already exist if Stripe itself failed
    // here — harmless: stock was never touched, and it's clearly identifiable for manual cleanup.
    console.error("POST /api/checkout/session failed:", err);
    return NextResponse.json({ error: "Failed to start checkout" }, { status: 500 });
  }
}
