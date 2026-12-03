import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { easypost } from "@/lib/easypost";
import { applyTracker, type EasyPostTracker } from "@/lib/tracking";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type WebhookEvent = { description?: string; result?: EasyPostTracker };

// Verification is EasyPost's own library (HMAC-SHA256 of the raw body, sent as
// `X-Hmac-Signature: hmac-sha256-hex=<digest>`). Fails closed if the secret isn't configured.
function verifiedEvent(rawBody: string, req: NextRequest): WebhookEvent | null {
  const secret = process.env.EASYPOST_WEBHOOK_SECRET;
  if (!secret) return null;
  try {
    return easypost.Utils.validateWebhook(Buffer.from(rawBody), Object.fromEntries(req.headers), secret) as WebhookEvent;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const event = verifiedEvent(await req.text(), req);
  if (!event) {
    console.error("EasyPost webhook: signature verification failed");
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const tracker = event.result;
  if (!event.description?.startsWith("tracker.") || !tracker?.tracking_code) {
    return NextResponse.json({ received: true }); // not something we act on
  }

  const shipment = await prisma.shipment.findFirst({
    where: {
      OR: [
        { trackingCode: tracker.tracking_code },
        ...(tracker.shipment_id ? [{ easypostShipmentId: tracker.shipment_id }] : []),
      ],
    },
    select: { id: true },
  });
  if (shipment) await applyTracker(shipment.id, tracker); // else: not one of ours (or a test event)

  return NextResponse.json({ received: true });
}
