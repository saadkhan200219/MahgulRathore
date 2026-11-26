export const ORDER_STATUSES = ["PENDING", "CONFIRMED", "CANCELLED"] as const;
export const PAYMENT_STATUSES = ["UNPAID", "PAID", "REFUNDED", "FAILED"] as const;
export const SHIPPING_STATUSES = [
  "UNFULFILLED",
  "PROCESSING",
  "SHIPPED",
  "DELIVERED",
  "RETURNED",
] as const;

// One purchased EasyPost shipment leg's status — distinct from the coarser order-level
// SHIPPING_STATUSES above (an order can have 1-2 shipments; see Order.shippingStatus derivation
// in src/app/api/webhooks/easypost/route.ts).
export const SHIPMENT_STATUSES = [
  "PENDING_PURCHASE",
  "PURCHASED",
  "PRE_TRANSIT",
  "IN_TRANSIT",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "FAILED",
  "EXCEPTION",
] as const;

export type BadgeVariant = "default" | "outline" | "accent" | "success" | "warning" | "error" | "info";

export const orderStatusVariant: Record<(typeof ORDER_STATUSES)[number], BadgeVariant> = {
  PENDING: "warning",
  CONFIRMED: "success",
  CANCELLED: "error",
};

export const paymentStatusVariant: Record<(typeof PAYMENT_STATUSES)[number], BadgeVariant> = {
  UNPAID: "warning",
  PAID: "success",
  REFUNDED: "info",
  FAILED: "error",
};

export const shippingStatusVariant: Record<(typeof SHIPPING_STATUSES)[number], BadgeVariant> = {
  UNFULFILLED: "outline",
  PROCESSING: "info",
  SHIPPED: "accent",
  DELIVERED: "success",
  RETURNED: "error",
};

export const shipmentStatusVariant: Record<(typeof SHIPMENT_STATUSES)[number], BadgeVariant> = {
  PENDING_PURCHASE: "outline",
  PURCHASED: "info",
  PRE_TRANSIT: "info",
  IN_TRANSIT: "accent",
  OUT_FOR_DELIVERY: "accent",
  DELIVERED: "success",
  FAILED: "error",
  EXCEPTION: "warning",
};
