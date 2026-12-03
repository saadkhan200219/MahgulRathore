export interface TrackingEvent {
  message: string;
  status: string;
  /** ISO timestamp of the carrier scan, when the carrier gives one. */
  at: string | null;
  location: string | null;
}

export interface TrackingShipment {
  id: string;
  status: string;
  statusDetail: string | null;
  carrier: string | null;
  service: string | null;
  trackingCode: string | null;
  trackingUrl: string | null;
  estDeliveryDate: string | null;
  /** Newest first. */
  events: TrackingEvent[];
  items: { name: string; size: string; color: string; image: string | null; quantity: number }[];
}

export interface OrderTracking {
  orderNumber: string;
  createdAt: string;
  status: string;
  paymentStatus: string;
  shippingAddress: {
    fullName: string;
    addressLine1: string;
    addressLine2: string | null;
    city: string;
    state: string | null;
    postalCode: string | null;
  };
  shipments: TrackingShipment[];
}
