import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth-guard";
import { easypost } from "@/lib/easypost";
import { applyTracker, type EasyPostTracker } from "@/lib/tracking";
import { hit } from "@/lib/rate-limit";
import type { OrderTracking, TrackingEvent } from "@/lib/types/tracking";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ orderNumber: string }>;
}

const REFRESH_MS = 15 * 60 * 1000;

// Backstop for the webhook (not configured yet, or a missed delivery): pull the latest tracker
// from EasyPost, at most once per package per 15 minutes. A failure just shows what's saved.
async function refreshTracking(orderId: string) {
  const open = await prisma.shipment.findMany({
    where: { orderId, trackingCode: { not: null }, status: { not: "DELIVERED" } },
    select: { id: true, easypostShipmentId: true },
  });
  await Promise.all(
    open.map(async (s) => {
      if (!hit(`tracking-refresh:${s.id}`, 1, REFRESH_MS)) return;
      try {
        const remote = (await easypost.Shipment.retrieve(s.easypostShipmentId)) as { tracker?: EasyPostTracker };
        if (remote.tracker) await applyTracker(s.id, remote.tracker);
      } catch (err) {
        console.error(`Tracking refresh failed for shipment ${s.id}:`, err);
      }
    })
  );
}

// Own orders only. Never returns label URLs or what the store paid for postage.
export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const auth = requireAuth(req);
    const { orderNumber } = await params;

    const owned = await prisma.order.findFirst({ where: { orderNumber, userId: auth.userId }, select: { id: true } });
    if (!owned) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    await refreshTracking(owned.id);

    const order = await prisma.order.findUniqueOrThrow({
      where: { id: owned.id },
      include: {
        shippingAddress: true,
        shipments: {
          orderBy: { createdAt: "asc" },
          include: {
            allocations: { include: { orderItem: { include: { variant: { include: { product: true } } } } } },
          },
        },
      },
    });

    const a = order.shippingAddress;
    const body: OrderTracking = {
      orderNumber: order.orderNumber,
      createdAt: order.createdAt.toISOString(),
      status: order.status,
      paymentStatus: order.paymentStatus,
      shippingAddress: {
        fullName: a.fullName,
        addressLine1: a.addressLine1,
        addressLine2: a.addressLine2,
        city: a.city,
        state: a.state,
        postalCode: a.postalCode,
      },
      shipments: order.shipments.map((s) => ({
        id: s.id,
        status: s.status,
        statusDetail: s.trackingDetail,
        carrier: s.carrier,
        service: s.service,
        trackingCode: s.trackingCode,
        trackingUrl: s.trackingUrl,
        estDeliveryDate: s.estDeliveryDate?.toISOString() ?? null,
        events: (s.trackingEvents as unknown as TrackingEvent[] | null) ?? [],
        items: s.allocations.map(({ quantity, orderItem: { variant } }) => ({
          name: variant.product.name,
          size: variant.size,
          color: variant.color,
          image: variant.product.images[0] ?? null,
          quantity,
        })),
      })),
    };
    return NextResponse.json(body);
  } catch (err) {
    if (err instanceof Error && err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("GET /api/orders/[orderNumber]/tracking failed:", err);
    return NextResponse.json({ error: "Failed to load tracking" }, { status: 500 });
  }
}
