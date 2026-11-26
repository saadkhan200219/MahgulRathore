import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { stripe } from "@/lib/stripe";
import { requireAdmin } from "@/lib/auth-guard";

interface RouteParams {
  params: Promise<{ id: string }>;
}

// Refunds the full payment via Stripe and marks the order immediately for good admin UX; the
// `charge.refunded` webhook (src/app/api/webhooks/stripe/route.ts) is the idempotent backstop if
// a refund is ever issued directly from the Stripe Dashboard instead of this button.
export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    requireAdmin(req);
    const { id } = await params;

    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    if (order.paymentStatus !== "PAID") {
      return NextResponse.json({ error: "Only a paid order can be refunded" }, { status: 409 });
    }
    if (!order.stripePaymentIntentId) {
      return NextResponse.json({ error: "This order has no payment on file to refund" }, { status: 409 });
    }

    await stripe.refunds.create({ payment_intent: order.stripePaymentIntentId });
    const updated = await prisma.order.update({ where: { id }, data: { paymentStatus: "REFUNDED" } });

    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof Error && (err.message === "UNAUTHORIZED" || err.message === "FORBIDDEN")) {
      return NextResponse.json({ error: err.message }, { status: err.message === "UNAUTHORIZED" ? 401 : 403 });
    }
    console.error("POST /api/admin/orders/[id]/refund failed:", err);
    return NextResponse.json({ error: "Failed to refund order" }, { status: 500 });
  }
}
