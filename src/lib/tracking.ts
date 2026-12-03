import { prisma } from "@/lib/prisma";
import { SHIPMENT_STATUSES } from "@/lib/order-status";
import type { TrackingEvent } from "@/lib/types/tracking";

type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

/** The parts of an EasyPost Tracker this site uses. */
export interface EasyPostTracker {
  shipment_id?: string | null;
  tracking_code?: string | null;
  status?: string | null;
  status_detail?: string | null;
  updated_at?: string | null;
  est_delivery_date?: string | null;
  public_url?: string | null;
  tracking_details?: {
    message?: string | null;
    description?: string | null;
    status?: string | null;
    datetime?: string | null;
    tracking_location?: { city?: string | null; state?: string | null; country?: string | null } | null;
  }[];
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

function toEvents(tracker: EasyPostTracker): TrackingEvent[] {
  return (tracker.tracking_details ?? [])
    .map((d) => ({
      message: d.message || d.description || "Status update",
      status: d.status ?? "unknown",
      at: d.datetime ?? null,
      location:
        [d.tracking_location?.city, d.tracking_location?.state, d.tracking_location?.country]
          .filter(Boolean)
          .join(", ") || null,
    }))
    .sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
}

/**
 * All packages delivered -> DELIVERED; any package moving -> SHIPPED; label bought but not yet
 * scanned -> PROCESSING; otherwise UNFULFILLED.
 */
function deriveOrderShippingStatus(statuses: ShipmentStatus[]): "UNFULFILLED" | "PROCESSING" | "SHIPPED" | "DELIVERED" {
  if (statuses.length === 0) return "UNFULFILLED";
  if (statuses.every((s) => s === "DELIVERED")) return "DELIVERED";
  if (statuses.some((s) => ["IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED", "EXCEPTION"].includes(s))) return "SHIPPED";
  if (statuses.some((s) => s === "PURCHASED" || s === "PRE_TRANSIT")) return "PROCESSING";
  return "UNFULFILLED";
}

export async function syncOrderShippingStatus(orderId: string) {
  const shipments = await prisma.shipment.findMany({ where: { orderId }, select: { status: true } });
  // RETURNED is only ever set by hand in admin — never overwrite it.
  await prisma.order.updateMany({
    where: { id: orderId, shippingStatus: { not: "RETURNED" } },
    data: { shippingStatus: deriveOrderShippingStatus(shipments.map((s) => s.status)) },
  });
}

/**
 * Saves a tracker onto its shipment. Safe to call repeatedly and out of order: EasyPost may
 * deliver an event more than once, and an older snapshot never overwrites a newer one.
 */
export async function applyTracker(shipmentId: string, tracker: EasyPostTracker) {
  const shipment = await prisma.shipment.findUnique({ where: { id: shipmentId } });
  if (!shipment) return;

  const updatedAt = tracker.updated_at ? new Date(tracker.updated_at) : new Date();
  if (shipment.trackingUpdatedAt && updatedAt < shipment.trackingUpdatedAt) return;

  const mapped = tracker.status ? mapTrackerStatus(tracker.status) : null;
  const events = toEvents(tracker);

  await prisma.shipment.update({
    where: { id: shipmentId },
    data: {
      ...(mapped ? { status: mapped } : {}),
      trackingDetail: tracker.status_detail ?? shipment.trackingDetail,
      trackingUrl: tracker.public_url ?? shipment.trackingUrl,
      estDeliveryDate: tracker.est_delivery_date ? new Date(tracker.est_delivery_date) : shipment.estDeliveryDate,
      ...(events.length > 0 ? { trackingEvents: events.map((e) => ({ ...e })) } : {}),
      trackingUpdatedAt: updatedAt,
    },
  });
  await syncOrderShippingStatus(shipment.orderId);
}
