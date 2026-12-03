"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { PackageIcon } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import { formatCentsUsd } from "@/lib/money";
import { routes } from "@/lib/navigation";
import { orderStatusVariant, paymentStatusVariant, shippingStatusVariant } from "@/lib/order-status";
import { AccountShell } from "@/components/store/account/AccountShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { withColor } from "@/lib/variant-label";

interface OrderItem {
  id: string;
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
  variant: {
    size: string;
    color: string;
    product: { name: string; slug: string; images: string[] };
  };
}

interface Order {
  id: string;
  orderNumber: string;
  status: "PENDING" | "CONFIRMED" | "CANCELLED";
  paymentStatus: "UNPAID" | "PAID" | "REFUNDED" | "FAILED";
  shippingStatus: "UNFULFILLED" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "RETURNED";
  totalCents: number;
  createdAt: string;
  items: OrderItem[];
}

// Customer-friendly wording for the internal status codes.
const PAYMENT_LABEL: Record<Order["paymentStatus"], string> = {
  UNPAID: "Awaiting payment",
  PAID: "Paid",
  REFUNDED: "Refunded",
  FAILED: "Payment failed",
};
const SHIPPING_LABEL: Record<Order["shippingStatus"], string> = {
  UNFULFILLED: "Preparing",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  RETURNED: "Returned",
};

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get<Order[]>("/orders")
      .then((res) => setOrders(res.data))
      .catch(() => toast.error("Failed to load orders"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AccountShell title="My Orders" description="Every order you've placed, newest first.">
      {loading ? (
        <div className="flex flex-col gap-5" aria-busy="true">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="border border-border p-6">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="mt-3 h-4 w-28" />
              <div className="mt-6 flex gap-4">
                <Skeleton className="h-24 w-20 rounded-none" />
                <Skeleton className="h-24 w-20 rounded-none" />
              </div>
            </div>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center border border-dashed border-border-strong px-6 py-20 text-center">
          <div className="flex size-16 items-center justify-center rounded-full bg-bg-muted">
            <PackageIcon className="size-7 text-text-muted" strokeWidth={1.25} />
          </div>
          <h2 className="mt-6 font-heading text-3xl">No orders yet</h2>
          <p className="mt-2 max-w-sm text-text-muted">When you place an order, it&apos;ll appear here with its status.</p>
          <Button variant="default" size="xl" className="mt-8" render={<Link href={routes.newArrivals} />}>
            Shop New Arrivals
          </Button>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-5 p-0">
          {orders.map((order, i) => (
            <li
              key={order.id}
              className="border border-border transition-shadow duration-300 animate-in fade-in-0 slide-in-from-bottom-2 hover:shadow-[var(--shadow-md)] [animation-fill-mode:both]"
              style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border bg-bg-subtle px-6 py-4">
                <div>
                  <p className="text-[11px] tracking-[0.18em] text-text-muted uppercase">Order</p>
                  <p className="font-medium">#{order.orderNumber}</p>
                </div>
                <div>
                  <p className="text-[11px] tracking-[0.18em] text-text-muted uppercase">Placed</p>
                  <p className="text-sm">{dateFormat.format(new Date(order.createdAt))}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] tracking-[0.18em] text-text-muted uppercase">Total</p>
                  <p className="font-medium">{formatCentsUsd(order.totalCents)}</p>
                </div>
              </div>

              <div className="px-6 py-5">
                <div className="flex flex-wrap gap-2">
                  {order.status === "CANCELLED" ? (
                    <Badge variant={orderStatusVariant.CANCELLED}>Cancelled</Badge>
                  ) : (
                    <>
                      <Badge variant={paymentStatusVariant[order.paymentStatus]}>{PAYMENT_LABEL[order.paymentStatus]}</Badge>
                      <Badge variant={shippingStatusVariant[order.shippingStatus]}>{SHIPPING_LABEL[order.shippingStatus]}</Badge>
                    </>
                  )}
                </div>

                {order.status !== "CANCELLED" && order.paymentStatus === "PAID" && (
                  <Button
                    variant="outline-strong"
                    size="lg"
                    className="mt-4"
                    render={<Link href={`${routes.orders}/${order.orderNumber}/tracking`} />}
                  >
                    Track package
                  </Button>
                )}

                <ul className="m-0 mt-5 flex list-none flex-col gap-4 p-0">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-4">
                      <Link
                        href={`/products/${item.variant.product.slug}`}
                        className="relative h-20 w-16 shrink-0 overflow-hidden bg-bg-muted"
                      >
                        {item.variant.product.images?.[0] && (
                          <Image src={item.variant.product.images[0]} alt={item.variant.product.name} fill sizes="64px" className="object-cover" />
                        )}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/products/${item.variant.product.slug}`}
                          className="text-sm text-[var(--color-text)] no-underline hover:text-accent"
                        >
                          {item.variant.product.name}
                        </Link>
                        <p className="mt-0.5 text-xs text-text-muted">
                          {withColor(item.variant.size, item.variant.color)} · Qty {item.quantity}
                        </p>
                      </div>
                      <p className="text-sm">{formatCentsUsd(item.totalPriceCents)}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
        </ul>
      )}
    </AccountShell>
  );
}
