"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { apiClient } from "@/lib/api/client";
import { useCartStore } from "@/store/cartStore";
import { formatCentsUsd } from "@/lib/money";
import { routes } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { withColor } from "@/lib/variant-label";

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  subtotalCents: number;
  shippingCostCents: number;
  taxAmountCents: number;
  totalCents: number;
  items: {
    quantity: number;
    totalPriceCents: number;
    variant: { size: string; color: string; product: { name: string; images: string[] } };
  }[];
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<SuccessShell />}>
      <CheckoutSuccessContent />
    </Suspense>
  );
}

function CheckMark() {
  return (
    <svg viewBox="0 0 52 52" className="size-20 text-accent" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <circle className="check-draw-ring" cx="26" cy="26" r="24" pathLength={1} />
      <path className="check-draw-tick" d="M15 27 l7 7 l15 -16" pathLength={1} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SuccessShell({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-5 pt-16 pb-12 text-center md:pt-24">
      <CheckMark />
      <p className="mt-8 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase animate-in fade-in-0 slide-in-from-bottom-2 duration-700">
        Payment Received
      </p>
      <h1 className="mt-3 font-heading text-5xl leading-[1.05] font-medium md:text-6xl animate-in fade-in-0 slide-in-from-bottom-3 duration-700">
        Thank you for your order
      </h1>
      {children}
    </div>
  );
}

function CheckoutSuccessContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order");
  const clearCart = useCartStore((s) => s.clearCart);

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Payment succeeded (we only ever land here from Stripe's success_url) — the cart's job is done.
    clearCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!orderNumber) {
      setLoading(false);
      return;
    }
    apiClient
      .get<Order[]>("/orders")
      .then((res) => setOrder(res.data.find((o) => o.orderNumber === orderNumber) ?? null))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  return (
    <SuccessShell>
      {loading ? (
        <div className="mt-12 w-full max-w-md border border-border p-7" aria-busy="true">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-6 h-16 w-full" />
          <Skeleton className="mt-3 h-16 w-full" />
        </div>
      ) : !order ? (
        <p className="mt-6 max-w-md text-text-muted">
          Your payment was successful. Your order will appear in{" "}
          <Link href={routes.orders} className="text-[var(--color-text)] underline underline-offset-4">
            your order history
          </Link>{" "}
          shortly.
        </p>
      ) : (
        <>
          <p className="mt-4 text-text-muted">
            A confirmation for order <span className="font-medium text-[var(--color-text)]">{order.orderNumber}</span> is in your
            order history.
          </p>

          <div className="mt-12 w-full max-w-md border border-border bg-bg-subtle p-7 text-left animate-in fade-in-0 slide-in-from-bottom-4 duration-700">
            <div className="flex items-baseline justify-between">
              <p className="text-[11px] font-semibold tracking-[0.2em] uppercase">Order Summary</p>
              <p className="text-xs text-text-muted">{order.orderNumber}</p>
            </div>

            <ul className="m-0 mt-6 flex list-none flex-col gap-4 p-0">
              {order.items.map((item, i) => (
                <li key={i} className="flex items-center gap-4">
                  <div className="relative h-20 w-16 shrink-0 bg-bg-muted">
                    {item.variant.product.images?.[0] && (
                      <Image src={item.variant.product.images[0]} alt={item.variant.product.name} fill sizes="64px" className="object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{item.variant.product.name}</p>
                    <p className="mt-0.5 text-xs text-text-muted">
                      {withColor(item.variant.size, item.variant.color)} · Qty {item.quantity}
                    </p>
                  </div>
                  <p className="text-sm">{formatCentsUsd(item.totalPriceCents)}</p>
                </li>
              ))}
            </ul>

            <dl className="mt-6 flex flex-col gap-2.5 border-t border-border pt-6 text-sm">
              <div className="flex justify-between">
                <dt className="text-text-muted">Subtotal</dt>
                <dd className="m-0">{formatCentsUsd(order.subtotalCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Shipping</dt>
                <dd className="m-0">{formatCentsUsd(order.shippingCostCents)}</dd>
              </div>
              {order.taxAmountCents > 0 && (
                <div className="flex justify-between">
                  <dt className="text-text-muted">Tax</dt>
                  <dd className="m-0">{formatCentsUsd(order.taxAmountCents)}</dd>
                </div>
              )}
            </dl>
            <div className="mt-5 flex items-baseline justify-between border-t border-border pt-5">
              <span className="text-xs tracking-[0.18em] uppercase">Total</span>
              <span className="font-heading text-3xl">{formatCentsUsd(order.totalCents)}</span>
            </div>
          </div>
        </>
      )}

      <div className="mt-12 flex flex-wrap justify-center gap-3">
        <Button variant="default" size="xl" render={<Link href={routes.orders} />}>
          View My Orders
        </Button>
        <Button variant="outline-strong" size="xl" render={<Link href={routes.newArrivals} />}>
          Continue Shopping
        </Button>
      </div>
    </SuccessShell>
  );
}
