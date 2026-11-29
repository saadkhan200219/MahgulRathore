import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { requireAuth } from "@/lib/auth-guard";
import { CLOTHING_TAX_CODE, SHIPPING_TAX_CODE } from "@/lib/tax-codes";
import { itemsMatch, type CartLineItem } from "@/lib/types/shipping";
import { z } from "zod";
import { hit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  quoteId: z.string(),
  items: z
    .array(z.object({ variantId: z.string().max(64), quantity: z.number().int().positive().max(999) }))
    .min(1)
    .max(50),
});

type Row = { name: string; ratePercent: string; amountCents: number };

// PREVIEW ONLY — nothing is stored or charged here. It asks Stripe Tax (the same engine that
// computes the real tax on Stripe's payment page) what tax applies to this cart + this shipping
// quote + this destination, so the checkout page can show it before the customer pays. Prices,
// destination and shipping cost are all re-derived server-side from the DB and the saved quote;
// nothing is trusted from the client. If Stripe Tax can't answer (not enabled, no registration
// data, outage) it responds { available: false } and the page falls back to "calculated at
// payment" — it must never block checkout.
export async function POST(req: NextRequest) {
  try {
    const auth = requireAuth(req);
    if (!hit(`tax-estimate:${auth.userId}`, 60, 10 * 60 * 1000)) return NextResponse.json({ available: false });
    const data = bodySchema.parse(await req.json());

    const quote = await prisma.shippingQuote.findFirst({ where: { id: data.quoteId, userId: auth.userId } });
    if (!quote || quote.status === "consumed") {
      return NextResponse.json({ available: false });
    }
    if (!itemsMatch(data.items, quote.itemsSnapshot as unknown as CartLineItem[])) {
      return NextResponse.json({ available: false });
    }
    const address = await prisma.address.findFirst({ where: { id: quote.addressId, userId: auth.userId } });
    if (!address) return NextResponse.json({ available: false });

    const variants = await prisma.productVariant.findMany({
      where: { id: { in: data.items.map((i) => i.variantId) } },
      include: { product: true },
    });
    const variantById = new Map(variants.map((v) => [v.id, v]));

    const lineItems = [];
    let subtotalCents = 0;
    for (const item of data.items) {
      const variant = variantById.get(item.variantId);
      if (!variant) return NextResponse.json({ available: false });
      const unitCents = Math.round(Number(variant.priceOverride ?? variant.product.basePrice) * 100);
      const amount = unitCents * item.quantity;
      subtotalCents += amount;
      lineItems.push({
        // Stripe wants the LINE total here (quantity is informational), in cents.
        amount,
        quantity: item.quantity,
        reference: item.variantId,
        tax_behavior: "exclusive" as const,
        tax_code: CLOTHING_TAX_CODE,
      });
    }

    const calculation = await stripe.tax.calculations.create({
      currency: "usd",
      line_items: lineItems,
      shipping_cost: {
        amount: quote.totalShippingCents,
        tax_behavior: "exclusive",
        tax_code: SHIPPING_TAX_CODE,
      },
      customer_details: {
        address: {
          line1: address.addressLine1,
          line2: address.addressLine2 ?? undefined,
          city: address.city,
          state: address.state ?? undefined,
          postal_code: address.postalCode ?? undefined,
          country: address.country,
        },
        address_source: "shipping",
      },
      expand: ["line_items.data.tax_breakdown"],
    });

    // Merge the per-line and shipping breakdowns by jurisdiction ("California", "Los Angeles
    // County"…), so the page can show each state/county/city tax separately.
    const merged = new Map<string, Row>();
    const addBreakdown = (
      breakdown:
        | { amount: number; jurisdiction: { display_name: string; level: string }; tax_rate_details: { percentage_decimal: string } | null }[]
        | null
        | undefined
    ) => {
      for (const b of breakdown ?? []) {
        if (b.amount <= 0 || !b.tax_rate_details) continue;
        const key = `${b.jurisdiction.level}:${b.jurisdiction.display_name}`;
        const existing = merged.get(key);
        if (existing) existing.amountCents += b.amount;
        else
          merged.set(key, {
            name: b.jurisdiction.display_name,
            ratePercent: b.tax_rate_details.percentage_decimal,
            amountCents: b.amount,
          });
      }
    };
    for (const li of calculation.line_items?.data ?? []) addBreakdown(li.tax_breakdown);
    addBreakdown(calculation.shipping_cost?.tax_breakdown);

    const totalTaxCents = calculation.tax_amount_exclusive;
    const shippingTaxCents = calculation.shipping_cost?.amount_tax ?? 0;

    return NextResponse.json({
      available: true,
      totalTaxCents,
      shippingTaxCents,
      itemsTaxCents: totalTaxCents - shippingTaxCents,
      breakdown: [...merged.values()],
      totalCents: subtotalCents + quote.totalShippingCents + totalTaxCents,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    // Includes Stripe Tax not being enabled/configured — degrade quietly to "calculated at payment".
    console.error("POST /api/checkout/tax-estimate failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ available: false });
  }
}
