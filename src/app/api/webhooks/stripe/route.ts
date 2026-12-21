import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { decrementForOrder } from "@/lib/inventory";
import { buyShipmentLeg, customerToEasyPostAddress } from "@/lib/shipping";
import type Stripe from "stripe";

// Stripe's signature verification needs Node crypto, not Edge.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

class OversoldError extends Error {
  constructor(
    public variantId: string,
    public warehouseId: string
  ) {
    super("oversold");
  }
}

export async function POST(req: NextRequest) {
  const signature = req.headers.get("stripe-signature");
  // Raw body, never req.json() first — the signature is computed over the exact raw bytes.
  const rawBody = await req.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature!, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    console.error("Stripe webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      case "checkout.session.expired":
        await handleCheckoutExpired(event.data.object as Stripe.Checkout.Session);
        break;
      case "charge.refunded":
        await handleChargeRefunded(event.data.object as Stripe.Charge);
        break;
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error(`Stripe webhook handler failed for ${event.type}:`, err);
    // 500 so Stripe retries — every handler below is written to be safely re-run.
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const orderId = session.metadata?.orderId;
  if (!orderId) {
    console.error("Stripe webhook: checkout.session.completed with no metadata.orderId", session.id);
    return;
  }

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    console.error(`Stripe webhook: no order found for id ${orderId}`);
    return;
  }
  if (order.paymentStatus === "PAID") return; // idempotent — Stripe may retry this event
  // Never confirm an order whose money hasn't actually arrived (delayed payment methods fire this
  // event while still "unpaid"). Checkout is card-only, so this is a safety net.
  if (session.payment_status !== "paid") {
    console.error(`Stripe webhook: session ${session.id} completed but payment_status=${session.payment_status}; order not confirmed`);
    return;
  }

  try {
    // Synchronous, DB-only, must not fail: confirm payment and move stock. Kept separate from
    // the EasyPost label purchase below, which is best-effort and must never block this.
    await prisma.$transaction(async (tx) => {
      const allocations = await tx.orderItemAllocation.findMany({
        where: { orderItem: { orderId } },
        include: { orderItem: true },
      });

      for (const allocation of allocations) {
        const ok = await decrementForOrder(
          tx,
          allocation.orderItem.variantId,
          allocation.warehouseId,
          allocation.quantity,
          `Order ${order.orderNumber}`
        );
        if (!ok) throw new OversoldError(allocation.orderItem.variantId, allocation.warehouseId);
      }

      const paymentIntentId =
        typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;

      await tx.order.update({
        where: { id: orderId },
        data: {
          paymentStatus: "PAID",
          status: "CONFIRMED",
          stripePaymentIntentId: paymentIntentId ?? null,
          // Stripe Tax computed the real tax amount during checkout — reconcile it here now
          // that we know it, rather than the provisional 0 stored at session-creation time.
          taxAmountCents: session.total_details?.amount_tax ?? 0,
          totalCents: session.amount_total ?? order.totalCents,
        },
      });
    });
  } catch (err) {
    if (err instanceof OversoldError) {
      // Extremely rare: stock sold out in the few minutes between quoting and payment. The
      // customer WAS genuinely charged — reflect that honestly — but leave status PENDING
      // (not CONFIRMED) as the manual-review signal on the admin orders list, rather than
      // inventing a new status. This needs a human: refund, or source more stock, and follow up.
      console.error(
        `ORDER ${order.orderNumber} (${orderId}) PAID BUT OVERSOLD — variant ${err.variantId} in warehouse ${err.warehouseId} ran out between quoting and payment. Needs manual review.`
      );
      await prisma.order.update({ where: { id: orderId }, data: { paymentStatus: "PAID" } });
      return;
    }
    throw err;
  }

  // Best-effort, retryable, outside the transaction above: buy each shipment's label. A failure
  // here must never undo the payment/stock confirmation that already succeeded.
  await purchaseShipmentsForOrder(orderId);
}

async function purchaseShipmentsForOrder(orderId: string) {
  const [shipments, order] = await Promise.all([
    prisma.shipment.findMany({ where: { orderId }, include: { warehouse: true } }),
    prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: { shippingAddress: true, items: { include: { allocations: true } } },
    }),
  ]);

  const variantIds = order.items.map((oi) => oi.variantId);
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: variantIds } },
    select: { id: true, weightOz: true, product: { select: { weightOz: true } } },
  });
  // A variant's own weight wins; otherwise the product's (same rule as the shipping quote).
  const weightByVariant = new Map(variants.map((v) => [v.id, v.weightOz ?? v.product.weightOz]));
  const toAddress = customerToEasyPostAddress(order.shippingAddress);

  for (const shipment of shipments) {
    if (shipment.status !== "PENDING_PURCHASE") continue; // already purchased (e.g. a webhook retry)

    const items = order.items.flatMap((oi) =>
      oi.allocations
        .filter((a) => a.shipmentId === shipment.id)
        .map((a) => ({ variantId: oi.variantId, quantity: a.quantity }))
    );

    await buyShipmentLeg(shipment.id, { warehouse: shipment.warehouse, toAddress, items, weightByVariant });
  }
}

async function handleCheckoutExpired(session: Stripe.Checkout.Session) {
  const orderId = session.metadata?.orderId;
  if (!orderId) return;

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order || order.paymentStatus === "PAID") return; // never cancel an order that did get paid

  // Stock was never decremented pre-payment — nothing to roll back, just close out the order.
  await prisma.order.update({ where: { id: orderId }, data: { status: "CANCELLED" } });
}

async function handleChargeRefunded(charge: Stripe.Charge) {
  const paymentIntentId = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  if (!paymentIntentId) return;
  // `charge.refunded` also fires for PARTIAL refunds; only a full refund means the order is refunded.
  if (!charge.refunded) return;

  // Covers refunds issued directly in the Stripe Dashboard, not just the admin "Refund" button
  // (POST /api/admin/orders/[id]/refund), which sets this same field immediately for good UX.
  await prisma.order.updateMany({
    where: { stripePaymentIntentId: paymentIntentId },
    data: { paymentStatus: "REFUNDED" },
  });
}
