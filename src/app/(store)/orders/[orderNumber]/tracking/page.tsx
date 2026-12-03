"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeftIcon, CheckIcon } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { routes } from "@/lib/navigation";
import { shipmentStatusVariant } from "@/lib/order-status";
import { withColor } from "@/lib/variant-label";
import type { OrderTracking, TrackingShipment } from "@/lib/types/tracking";
import { AccountShell } from "@/components/store/account/AccountShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const STEPS = ["Label created", "In transit", "Out for delivery", "Delivered"];

const STATUS: Record<string, { label: string; step: number }> = {
  PENDING_PURCHASE: { label: "Preparing", step: -1 },
  PURCHASED: { label: "Label created", step: 0 },
  PRE_TRANSIT: { label: "Label created", step: 0 },
  IN_TRANSIT: { label: "In transit", step: 1 },
  OUT_FOR_DELIVERY: { label: "Out for delivery", step: 2 },
  DELIVERED: { label: "Delivered", step: 3 },
  FAILED: { label: "Delivery problem", step: -1 },
  EXCEPTION: { label: "Delivery problem", step: -1 },
};

const dayFormat = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const sentence = (code: string) => code.charAt(0).toUpperCase() + code.slice(1).replace(/_/g, " ");

function Package({ shipment, index, total }: { shipment: TrackingShipment; index: number; total: number }) {
  const status = STATUS[shipment.status] ?? { label: sentence(shipment.status.toLowerCase()), step: -1 };
  const problem = shipment.status === "EXCEPTION" || shipment.status === "FAILED";
  const showDetail = shipment.statusDetail && !["unknown", "status_update"].includes(shipment.statusDetail);

  return (
    <section className="border border-border">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border bg-bg-subtle px-6 py-4">
        <div>
          <p className="text-[11px] tracking-[0.18em] text-text-muted uppercase">
            {total > 1 ? `Package ${index + 1} of ${total}` : "Your package"}
          </p>
          <p className="mt-1 font-heading text-2xl">{status.label}</p>
          {showDetail && <p className="text-sm text-text-muted">{sentence(shipment.statusDetail!)}</p>}
        </div>
        <Badge variant={shipmentStatusVariant[shipment.status as keyof typeof shipmentStatusVariant] ?? "outline"}>
          {status.label}
        </Badge>
      </div>

      <div className="px-6 py-6">
        {problem ? (
          <p className="text-sm text-error">
            The carrier reported a problem with this package. Please <Link href={routes.contact}>contact us</Link>.
          </p>
        ) : (
          <ol className="m-0 grid list-none grid-cols-4 p-0">
            {STEPS.map((label, i) => {
              const done = i <= status.step;
              return (
                <li key={label} aria-current={i === status.step ? "step" : undefined} className="relative text-center">
                  {i > 0 && <span className={cn("absolute top-3 right-1/2 h-0.5 w-full", done ? "bg-accent" : "bg-border")} />}
                  <span
                    className={cn(
                      "relative mx-auto flex size-6 items-center justify-center rounded-full border",
                      done ? "border-accent bg-accent text-white" : "border-border-strong bg-bg"
                    )}
                  >
                    {done && <CheckIcon className="size-3.5" />}
                  </span>
                  <span className={cn("mt-2 block px-1 text-xs", done ? "font-medium" : "text-text-muted")}>{label}</span>
                </li>
              );
            })}
          </ol>
        )}

        <dl className="mt-8 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-text-muted">Estimated delivery</dt>
            <dd className="m-0 mt-0.5">
              {shipment.estDeliveryDate ? dayFormat.format(new Date(shipment.estDeliveryDate)) : "Not available yet"}
            </dd>
          </div>
          <div>
            <dt className="text-text-muted">Carrier</dt>
            <dd className="m-0 mt-0.5">{[shipment.carrier, shipment.service].filter(Boolean).join(" ") || "—"}</dd>
          </div>
          <div>
            <dt className="text-text-muted">Tracking number</dt>
            <dd className="m-0 mt-0.5 break-all">{shipment.trackingCode ?? "Not assigned yet"}</dd>
          </div>
        </dl>

        {shipment.trackingUrl?.startsWith("https://") && (
          <Button
            variant="outline-strong"
            size="lg"
            className="mt-5"
            render={<a href={shipment.trackingUrl} target="_blank" rel="noopener noreferrer" />}
          >
            Carrier tracking page
          </Button>
        )}

        <h3 className="mt-8 font-heading text-xl">Tracking history</h3>
        {shipment.events.length === 0 ? (
          <p className="mt-2 text-sm text-text-muted">No carrier scans yet. Updates appear here once the package is on its way.</p>
        ) : (
          <ul className="m-0 mt-4 list-none border-l border-border p-0">
            {shipment.events.map((event, i) => (
              <li key={`${event.at}-${i}`} className="relative pb-5 pl-6 last:pb-0">
                <span className={cn("absolute top-1.5 -left-[5px] size-2.5 rounded-full", i === 0 ? "bg-accent" : "bg-border-strong")} />
                <p className="text-sm">{event.message}</p>
                <p className="mt-0.5 text-xs text-text-muted">
                  {[event.at ? timeFormat.format(new Date(event.at)) : null, event.location].filter(Boolean).join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        )}

        <ul className="m-0 mt-8 flex list-none flex-col gap-4 border-t border-border p-0 pt-6">
          {shipment.items.map((item, i) => (
            <li key={i} className="flex items-center gap-4">
              <div className="relative h-20 w-16 shrink-0 overflow-hidden bg-bg-muted">
                {item.image && <Image src={item.image} alt={item.name} fill sizes="64px" className="object-cover" />}
              </div>
              <div>
                <p className="text-sm">{item.name}</p>
                <p className="mt-0.5 text-xs text-text-muted">
                  {withColor(item.size, item.color)} · Qty {item.quantity}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function OrderTrackingPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [data, setData] = useState<OrderTracking | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get<OrderTracking>(`/orders/${encodeURIComponent(orderNumber)}/tracking`)
      .then((res) => setData(res.data))
      .catch((err) => setError(err?.response?.data?.error || "Failed to load tracking"));
  }, [orderNumber]);

  const address = data?.shippingAddress;

  return (
    <AccountShell title="Track Order" description={`Order #${orderNumber}`}>
      <Link href={routes.orders} className="mb-6 inline-flex items-center gap-2 text-sm text-text-muted no-underline hover:text-accent">
        <ArrowLeftIcon className="size-4" /> Back to my orders
      </Link>

      {error ? (
        <p className="border border-dashed border-border-strong p-8 text-center text-text-muted">{error}</p>
      ) : !data ? (
        <div className="flex flex-col gap-5" aria-busy="true">
          <Skeleton className="h-64 w-full rounded-none" />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {data.status === "CANCELLED" || data.paymentStatus !== "PAID" || data.shipments.length === 0 ? (
            <p className="border border-dashed border-border-strong p-8 text-center text-text-muted">
              There&apos;s no tracking for this order.
            </p>
          ) : (
            data.shipments.map((s, i) => <Package key={s.id} shipment={s} index={i} total={data.shipments.length} />)
          )}

          {address && (
            <div className="border border-border p-6 text-sm">
              <p className="text-[11px] tracking-[0.18em] text-text-muted uppercase">Shipping to</p>
              <p className="mt-2 font-medium">{address.fullName}</p>
              <p className="text-text-muted">
                {[address.addressLine1, address.addressLine2, address.city, address.state].filter(Boolean).join(", ")}{" "}
                {address.postalCode}
              </p>
            </div>
          )}
        </div>
      )}
    </AccountShell>
  );
}
