"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import { formatCentsUsd } from "@/lib/money";
import { withColor } from "@/lib/variant-label";
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  SHIPPING_STATUSES,
  shipmentStatusVariant,
} from "@/lib/order-status";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface OrderDetail {
  id: string;
  orderNumber: string;
  status: (typeof ORDER_STATUSES)[number];
  paymentStatus: (typeof PAYMENT_STATUSES)[number];
  shippingStatus: (typeof SHIPPING_STATUSES)[number];
  subtotalCents: number;
  shippingCostCents: number;
  taxAmountCents: number;
  totalCents: number;
  createdAt: string;
  user: { name: string; email: string };
  shippingAddress: {
    fullName: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state?: string;
    postalCode?: string;
    country: string;
  };
  items: {
    id: string;
    quantity: number;
    unitPriceCents: number;
    totalPriceCents: number;
    variant: { size: string; color: string; product: { name: string } };
  }[];
  shipments: {
    id: string;
    status: string;
    carrier: string | null;
    service: string | null;
    trackingCode: string | null;
    trackingUrl: string | null;
    estDeliveryDate: string | null;
    trackingEvents: { message: string; at: string | null }[] | null;
    labelUrl: string | null;
    note: string | null;
    warehouse: { name: string };
  }[];
}

export default function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [refunding, setRefunding] = useState(false);

  useEffect(() => {
    apiClient
      .get<OrderDetail>(`/admin/orders/${id}`)
      .then((res) => setOrder(res.data))
      .catch(() => toast.error("Order not found"))
      .finally(() => setLoading(false));
  }, [id]);

  const updateField = (
    field: "status" | "paymentStatus" | "shippingStatus",
    value: string
  ) => {
    setOrder((prev) => (prev ? ({ ...prev, [field]: value } as OrderDetail) : prev));
  };

  const handleSave = async () => {
    if (!order) return;
    setSaving(true);
    try {
      await apiClient.patch(`/admin/orders/${id}`, {
        status: order.status,
        paymentStatus: order.paymentStatus,
        shippingStatus: order.shippingStatus,
      });
      toast.success("Order updated");
    } catch {
      toast.error("Failed to update order");
    } finally {
      setSaving(false);
    }
  };

  const handleRefund = async () => {
    setRefunding(true);
    try {
      const res = await apiClient.post(`/admin/orders/${id}/refund`);
      setOrder(res.data);
      toast.success("Order refunded");
      setRefundOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to refund order");
    } finally {
      setRefunding(false);
    }
  };

  if (loading) return <p className="text-text-muted">Loading...</p>;
  if (!order) return <p className="text-text-muted">Order not found.</p>;

  return (
    <div className="max-w-4xl">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-heading text-3xl">Order #{order.orderNumber}</h1>
          <p className="text-sm text-text-muted">
            Placed {new Date(order.createdAt).toLocaleString()}
          </p>
        </div>
        <Button variant="outline" onClick={() => router.push("/admin/orders")}>
          Back to Orders
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between border-b border-border pb-3 last:border-0 last:pb-0">
                  <div>
                    <p>{item.variant.product.name}</p>
                    <p className="text-sm text-text-muted">
                      {withColor(item.variant.size, item.variant.color, " / ")} · Qty {item.quantity}
                    </p>
                  </div>
                  <p className="font-semibold">{formatCentsUsd(item.totalPriceCents)}</p>
                </div>
              ))}

              <div className="pt-3 flex flex-col gap-1 text-sm">
                <div className="flex justify-between text-text-muted">
                  <span>Subtotal</span>
                  <span>{formatCentsUsd(order.subtotalCents)}</span>
                </div>
                <div className="flex justify-between text-text-muted">
                  <span>Shipping</span>
                  <span>{formatCentsUsd(order.shippingCostCents)}</span>
                </div>
                <div className="flex justify-between text-text-muted">
                  <span>Tax</span>
                  <span>{formatCentsUsd(order.taxAmountCents)}</span>
                </div>
                <div className="flex justify-between font-semibold text-base pt-1">
                  <span>Total</span>
                  <span>{formatCentsUsd(order.totalCents)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Customer &amp; Shipping</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-1 text-sm text-text-muted">
              <p>{order.user.name} · {order.user.email}</p>
              <p className="mt-3 font-semibold">{order.shippingAddress.fullName}</p>
              <p>{order.shippingAddress.phone}</p>
              <p>
                {order.shippingAddress.addressLine1}
                {order.shippingAddress.addressLine2 ? `, ${order.shippingAddress.addressLine2}` : ""}
                , {order.shippingAddress.city}
                {order.shippingAddress.state ? `, ${order.shippingAddress.state}` : ""}{" "}
                {order.shippingAddress.postalCode || ""}, {order.shippingAddress.country}
              </p>
            </CardContent>
          </Card>

          {order.shipments.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Shipments</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {order.shipments.map((s) => (
                  <div key={s.id} className="border-b border-border pb-4 last:border-0 last:pb-0">
                    <div className="mb-1 flex items-center justify-between">
                      <p className="font-semibold">{s.warehouse.name}</p>
                      <Badge variant={shipmentStatusVariant[s.status as keyof typeof shipmentStatusVariant]}>
                        {s.status.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    <p className="text-sm text-text-muted">
                      {s.carrier && s.service ? `${s.carrier} ${s.service}` : "Carrier not yet assigned"}
                    </p>
                    <p className="text-sm text-text-muted">
                      Tracking: {s.trackingCode ?? "Not yet purchased"}
                      {s.labelUrl && (
                        <>
                          {" · "}
                          <a href={s.labelUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                            View Label
                          </a>
                        </>
                      )}
                    </p>
                    {s.estDeliveryDate && (
                      <p className="text-sm text-text-muted">
                        Estimated delivery:{" "}
                        {new Date(s.estDeliveryDate).toLocaleDateString("en-US", { timeZone: "UTC" })}
                      </p>
                    )}
                    {s.trackingEvents && s.trackingEvents.length > 0 && (
                      <p className="text-sm text-text-muted">Latest: {s.trackingEvents[0].message}</p>
                    )}
                    {s.trackingUrl && (
                      <a href={s.trackingUrl} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline">
                        Open tracking
                      </a>
                    )}
                    {s.note && <p className="mt-1 text-sm text-[var(--color-warning)]">{s.note}</p>}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Status</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div>
              <p className="text-sm font-semibold mb-2">Order Status</p>
              <Select value={order.status} onValueChange={(v) => updateField("status", v as string)}>
                <SelectTrigger><SelectValue>{(v: string) => v}</SelectValue></SelectTrigger>
                <SelectContent>
                  {ORDER_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <p className="text-sm font-semibold mb-2">Payment Status</p>
              <Select value={order.paymentStatus} onValueChange={(v) => updateField("paymentStatus", v as string)}>
                <SelectTrigger><SelectValue>{(v: string) => v}</SelectValue></SelectTrigger>
                <SelectContent>
                  {PAYMENT_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <p className="text-sm font-semibold mb-2">Shipping Status</p>
              <Select value={order.shippingStatus} onValueChange={(v) => updateField("shippingStatus", v as string)}>
                <SelectTrigger><SelectValue>{(v: string) => v}</SelectValue></SelectTrigger>
                <SelectContent>
                  {SHIPPING_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <Button onClick={handleSave} disabled={saving} className="mt-2">
              {saving ? "Saving..." : "Save Changes"}
            </Button>

            {order.paymentStatus === "PAID" && (
              <Button variant="destructive" onClick={() => setRefundOpen(true)}>
                Refund
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={refundOpen} onOpenChange={setRefundOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Refund order #{order.orderNumber}?</DialogTitle>
          </DialogHeader>
          <p className="text-text-muted">
            This refunds the full payment of {formatCentsUsd(order.totalCents)} through Stripe. This
            cannot be undone from here.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRefundOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleRefund} disabled={refunding}>
              {refunding ? "Refunding..." : "Refund"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
