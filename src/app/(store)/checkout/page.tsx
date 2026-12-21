"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { CheckIcon, LockIcon, PlusIcon, TruckIcon } from "lucide-react";
import { toast } from "sonner";
import { useCartStore } from "@/store/cartStore";
import { apiClient } from "@/lib/api/client";
import { fetchShippingQuote, createCheckoutSession, fetchTaxEstimate, type TaxEstimate } from "@/lib/api/checkout";
import { formatUsd, formatCentsUsd } from "@/lib/money";
import { routes } from "@/lib/navigation";
import type { ShippingQuoteSummary } from "@/lib/types/shipping";
import type { SavedAddress } from "@/lib/types/address";
import { AddressForm } from "@/components/store/account/AddressForm";
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { withColor } from "@/lib/variant-label";

const STEPS = ["Bag", "Shipping", "Payment"] as const;

// Every value below is driven by the cart the customer already built and the address they pick
// here — nothing about price, warehouse, or shipping cost is ever decided on this page; it's all
// recomputed server-side (POST /api/checkout/shipping-quote, POST /api/checkout/session).
export default function CheckoutPage() {
  const router = useRouter();
  const items = useCartStore((s) => s.items);

  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(true);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
  const [quote, setQuote] = useState<ShippingQuoteSummary | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [tax, setTax] = useState<TaxEstimate | null>(null);
  const [taxing, setTaxing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  // On a full page load the persisted cart is restored from localStorage only after hydration, so
  // the first render (and its effects) sees an empty cart. Wait for the client before deciding the
  // cart is empty — otherwise a refresh bounces the customer back to /cart.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const cartItems = useMemo(() => items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })), [items]);
  const subtotalCents = Math.round(items.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100);
  const count = items.reduce((sum, i) => sum + i.quantity, 0);

  useEffect(() => {
    if (!mounted) return;
    if (items.length === 0) {
      router.replace("/cart");
      return;
    }
    apiClient
      .get<SavedAddress[]>("/addresses")
      .then((res) => {
        setAddresses(res.data);
        const preferred = res.data.find((a) => a.isDefaultShipping) ?? res.data[0];
        if (preferred) setSelectedAddressId(preferred.id);
      })
      .catch(() => toast.error("Failed to load your addresses"))
      .finally(() => setLoadingAddresses(false));
    // Runs once, when the client is ready — the cart-emptiness redirect shouldn't re-trigger on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  useEffect(() => {
    if (!selectedAddressId) return;
    setQuote(null);
    setQuoteError(null);
    setQuoting(true);
    fetchShippingQuote(selectedAddressId, cartItems)
      .then(setQuote)
      .catch((err) => setQuoteError(err?.response?.data?.error || "Failed to calculate shipping"))
      .finally(() => setQuoting(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAddressId]);

  // Preview of the sales tax for this address, once the shipping quote exists. Purely
  // informational — the amount actually charged is always computed by Stripe on the payment page.
  // A failure just leaves the "calculated at payment" fallback; it never blocks checkout.
  useEffect(() => {
    setTax(null);
    if (!quote) return;
    let cancelled = false;
    setTaxing(true);
    fetchTaxEstimate(quote.quoteId, cartItems)
      .then((res) => !cancelled && setTax(res))
      .catch(() => !cancelled && setTax({ available: false }))
      .finally(() => !cancelled && setTaxing(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quote]);

  const handlePay = async () => {
    if (!selectedAddressId || !quote) return;
    setSubmitting(true);
    try {
      const { url } = await createCheckoutSession(selectedAddressId, quote.quoteId, cartItems);
      window.location.href = url;
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to start checkout");
      setSubmitting(false);
    }
  };

  // A newly added address is appended and selected — which re-runs the shipping-quote effect.
  const handleAddressSaved = (saved: SavedAddress) => {
    setAddOpen(false);
    setAddresses((current) => [...current.filter((a) => a.id !== saved.id), saved]);
    setSelectedAddressId(saved.id);
  };

  if (!mounted || items.length === 0) return null; // waiting for the cart, or redirecting

  const currentStep = 1; // Shipping — Bag is done, Payment happens on Stripe's page.

  return (
    <div className="mx-auto max-w-[var(--container-max)] px-5 pt-10 pb-8 md:px-8 md:pt-14">
      <header className="mb-10 md:mb-14">
        <p className="mb-3 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase">Secure Checkout</p>
        <h1 className="font-heading text-5xl leading-[1] font-medium md:text-6xl">Checkout</h1>

        <ol className="m-0 mt-8 flex list-none items-center gap-3 p-0 text-xs tracking-[0.16em] uppercase">
          {STEPS.map((step, i) => {
            const done = i < currentStep;
            const active = i === currentStep;
            return (
              <li key={step} className="flex items-center gap-3">
                <span className={cn("flex items-center gap-2", active ? "font-semibold text-[var(--color-text)]" : "text-text-muted")}>
                  <span
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full border text-[10px]",
                      done ? "border-primary bg-primary text-white" : active ? "border-primary text-[var(--color-text)]" : "border-border-strong"
                    )}
                  >
                    {done ? <CheckIcon className="size-3" /> : i + 1}
                  </span>
                  {i === 0 ? <Link href={routes.cart} className="text-inherit no-underline hover:underline">{step}</Link> : step}
                </span>
                {i < STEPS.length - 1 && <span className="h-px w-8 bg-border-strong md:w-14" />}
              </li>
            );
          })}
        </ol>
      </header>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7">
          {/* Address */}
          <section>
            <div className="mb-5 flex items-end justify-between">
              <h2 className="font-heading text-3xl">Shipping Address</h2>
              {addresses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="flex cursor-pointer items-center gap-1.5 border-none bg-transparent p-0 text-xs tracking-[0.14em] text-[var(--color-text)] uppercase underline-offset-4 hover:underline"
                >
                  <PlusIcon className="size-3.5" />
                  Add new
                </button>
              )}
            </div>

            {loadingAddresses ? (
              <div className="flex flex-col gap-3" aria-busy="true">
                <Skeleton className="h-28 w-full rounded-none" />
                <Skeleton className="h-28 w-full rounded-none" />
              </div>
            ) : addresses.length === 0 ? (
              <div className="flex flex-col items-center border border-dashed border-border-strong px-6 py-12 text-center">
                <p className="font-heading text-2xl">Where should we send it?</p>
                <p className="mt-2 text-sm text-text-muted">Add a shipping address to see your delivery options.</p>
                <Button variant="default" size="xl" className="mt-6" onClick={() => setAddOpen(true)}>
                  Add an Address
                </Button>
              </div>
            ) : (
              <div role="radiogroup" aria-label="Shipping address" className="flex flex-col gap-3">
                {addresses.map((a) => {
                  const selected = selectedAddressId === a.id;
                  return (
                    <label
                      key={a.id}
                      className={cn(
                        "flex cursor-pointer items-start gap-4 border p-5 transition-all duration-200",
                        selected ? "border-primary bg-bg-subtle shadow-[var(--shadow-sm)]" : "border-border hover:border-border-strong"
                      )}
                    >
                      <input
                        type="radio"
                        name="address"
                        checked={selected}
                        onChange={() => setSelectedAddressId(a.id)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                          selected ? "border-primary" : "border-border-strong"
                        )}
                      >
                        <span className={cn("size-2.5 rounded-full bg-primary transition-transform duration-200", selected ? "scale-100" : "scale-0")} />
                      </span>
                      <span className="min-w-0 text-sm leading-relaxed">
                        <span className="flex items-center gap-2">
                          <span className="text-[11px] font-semibold tracking-[0.18em] uppercase">{a.label}</span>
                          {a.isDefaultShipping && <span className="text-xs text-text-muted">· Default</span>}
                        </span>
                        <span className="mt-1 block font-medium">{a.fullName}</span>
                        <span className="block text-text-muted">
                          {a.addressLine1}
                          {a.addressLine2 ? `, ${a.addressLine2}` : ""}, {a.city}
                          {a.state ? `, ${a.state}` : ""} {a.postalCode || ""}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </section>

          {/* Shipping method */}
          <section className="mt-12">
            <h2 className="mb-5 font-heading text-3xl">Delivery</h2>
            {quoting ? (
              <div className="border border-border p-5" aria-busy="true">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="mt-3 h-4 w-64" />
              </div>
            ) : quoteError ? (
              <p className="border border-error/30 bg-error/5 p-5 text-sm text-error">{quoteError}</p>
            ) : quote ? (
              <div className="border border-primary bg-bg-subtle p-5 animate-in fade-in-0 duration-300">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <TruckIcon className="mt-0.5 size-5 shrink-0" strokeWidth={1.5} />
                    <div className="text-sm">
                      <p className="font-medium">{quote.legs.length > 1 ? `Ships in ${quote.legs.length} packages` : "Standard delivery"}</p>
                      {quote.legs.map((leg, i) => (
                        <p key={i} className="mt-1 text-text-muted">
                          {quote.legs.length > 1 ? `Package ${i + 1}: ` : ""}
                          From {leg.warehouseName} via {leg.carrier} {leg.service}
                          {leg.estDeliveryDays ? ` — about ${leg.estDeliveryDays} business day${leg.estDeliveryDays === 1 ? "" : "s"}` : ""}
                        </p>
                      ))}
                    </div>
                  </div>
                  <p className="shrink-0 font-medium">{formatCentsUsd(quote.totalShippingCents)}</p>
                </div>
              </div>
            ) : (
              <p className="border border-dashed border-border-strong p-5 text-sm text-text-muted">
                Choose a shipping address to see delivery options.
              </p>
            )}
          </section>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-5">
          <div className="border border-border bg-bg-subtle p-7 lg:sticky lg:top-24">
            <h2 className="font-heading text-2xl">
              Order Summary <span className="font-body text-sm text-text-muted">({count})</span>
            </h2>

            {/* pt-2: the quantity badge hangs 8px above each thumbnail, and an overflow-y-auto list
                would otherwise clip it on the first row. */}
            <ul className="m-0 mt-4 flex max-h-72 list-none flex-col gap-4 overflow-y-auto p-0 pt-2 pr-1">
              {items.map((item) => (
                <li key={item.variantId} className="flex items-center gap-4">
                  <div className="relative h-20 w-16 shrink-0 bg-bg-muted">
                    {item.image && <Image src={item.image} alt={item.name} fill sizes="64px" className="object-cover" />}
                    <span className="absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-white">
                      {item.quantity}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{item.name}</p>
                    <p className="mt-0.5 text-xs text-text-muted">
                      {withColor(item.size, item.color)}
                    </p>
                  </div>
                  <p className="text-sm">{formatUsd(Number(item.price) * item.quantity)}</p>
                </li>
              ))}
            </ul>

            <dl className="mt-6 flex flex-col gap-3 border-t border-border pt-6 text-sm">
              <div className="flex justify-between">
                <dt className="text-text-muted">Subtotal</dt>
                <dd className="m-0">{formatUsd(subtotalCents / 100)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Shipping</dt>
                <dd className="m-0">{quote ? formatCentsUsd(quote.totalShippingCents) : quoting ? "Calculating…" : "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Estimated tax</dt>
                <dd className="m-0">
                  {tax?.available ? formatCentsUsd(tax.totalTaxCents) : taxing ? "Calculating…" : quote ? "Calculated at payment" : "—"}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex items-baseline justify-between border-t border-border pt-6">
              <span className="text-xs tracking-[0.18em] uppercase">{tax?.available ? "Total" : "Total before tax"}</span>
              <span className="font-heading text-3xl">
                {!quote ? "—" : tax?.available ? formatCentsUsd(tax.totalCents) : formatUsd((subtotalCents + quote.totalShippingCents) / 100)}
              </span>
            </div>

            <Button
              variant="default"
              size="xl"
              className="mt-7 w-full"
              onClick={handlePay}
              disabled={!selectedAddressId || !quote || submitting}
            >
              <LockIcon className="size-3.5" />
              {submitting ? "Redirecting to payment…" : "Proceed to Payment"}
            </Button>
            <p className="mt-4 text-center text-xs text-text-muted">Tax is calculated by Stripe from your shipping address; the final amount is confirmed on the payment page.</p>
          </div>
        </aside>
      </div>

      <Sheet open={addOpen} onOpenChange={setAddOpen}>
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>New Address</SheetTitle>
          </SheetHeader>
          <SheetBody>
            {addOpen && (
              <AddressForm
                defaultShippingByDefault={addresses.length === 0}
                onCancel={() => setAddOpen(false)}
                onSaved={handleAddressSaved}
              />
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
    </div>
  );
}
