import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { prisma } from "@/lib/prisma";
import { SHIPMENT_STATUSES } from "@/lib/order-status";

type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// EasyPost signs its webhook payloads with an HMAC-SHA256 of the raw body, sent in a header —
// exact header name/format confirmed against a real payload once the client's webhook is wired
// up in their dashboard; this covers EasyPost's documented `X-Hmac-Signature: hmac-sha256=<hex>`
// convention. Verification fails closed (rejects) if the secret isn't configured yet.
function verifySignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.EASYPOST_WEBHOOK_SECRET;
  if (!secret || !header) return false;

  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const provided = header.replace(/^hmac-sha256=/, "");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
  } catch {
    return false; // length mismatch etc. — not a valid signature
  }
}

// Maps an EasyPost tracker status to our coarser ShipmentStatus enum.
function mapTrackerStatus(status: string): ShipmentStatus | null {
  switch (status) {
    case "pre_transit":
      return "PRE_TRANSIT";
    case "in_transit":
      return "IN_TRANSIT";
    case "out_for_delivery":
    case "available_for_pickup":
      return "OUT_FOR_DELIVERY";
    case "delivered":
      return "DELIVERED";
    case "failure":
    case "error":
    case "cancelled":
    case "return_to_sender":
      return "EXCEPTION";
    default:
      return null; // "unknown" etc. — nothing meaningful to update yet
  }
}

/** All shipments delivered -> DELIVERED; any label bought/in-motion -> SHIPPED; else UNFULFILLED. */
function deriveOrderShippingStatus(shipments: { status: ShipmentStatus }[]): "UNFULFILLED" | "SHIPPED" | "DELIVERED" {
  if (shipments.length === 0) return "UNFULFILLED";
  if (shipments.every((s) => s.status === "DELIVERED")) return "DELIVERED";
  if (shipments.some((s) => s.status !== "PENDING_PURCHASE")) return "SHIPPED";
  return "UNFULFILLED";
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-hmac-signature");

  if (!verifySignature(rawBody, signature)) {
    console.error("EasyPost webhook: signature verification failed");
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  let event: { description?: string; result?: { tracking_code?: string; status?: string } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  if (event.description !== "tracker.updated" || !event.result?.tracking_code) {
    return NextResponse.json({ received: true }); // not something we act on
  }

  const mappedStatus = event.result.status ? mapTrackerStatus(event.result.status) : null;
  if (!mappedStatus) return NextResponse.json({ received: true });

  const shipment = await prisma.shipment.findFirst({ where: { trackingCode: event.result.tracking_code } });
  if (!shipment) return NextResponse.json({ received: true }); // not one of ours (or a test event)

  await prisma.shipment.update({ where: { id: shipment.id }, data: { status: mappedStatus } });

  const siblingShipments = await prisma.shipment.findMany({
    where: { orderId: shipment.orderId },
    select: { status: true },
  });
  await prisma.order.update({
    where: { id: shipment.orderId },
    data: { shippingStatus: deriveOrderShippingStatus(siblingShipments) },
  });

  return NextResponse.json({ received: true });
}
