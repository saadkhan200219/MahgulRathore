"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { LockIcon, MinusIcon, PlusIcon, ShoppingBagIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { useCartStore } from "@/store/cartStore";
import { useAuthStore } from "@/store/authStore";
import { useHasHydrated } from "@/lib/use-has-hydrated";
import { formatUsd } from "@/lib/money";
import { routes } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { withColor } from "@/lib/variant-label";

export default function CartPage() {
  const router = useRouter();
  const hydrated = useHasHydrated();
  const items = useCartStore((s) => s.items);
  const setQuantity = useCartStore((s) => s.setQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const user = useAuthStore((s) => s.user);
  const authChecked = useAuthStore((s) => s.checked);

  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);

  const handleCheckout = () => {
    // No guest checkout. If the session is still being restored after a reload, go straight to
    // /checkout — the server-side guard (proxy.ts) sends anyone not logged in to /login anyway.
    if (authChecked && !user) {
      router.push(`${routes.login}?redirect=${routes.checkout}`);
      return;
    }
    router.push(routes.checkout);
  };

  // The cart lives in this browser's storage — wait for it before deciding it's empty.
  if (!hydrated) {
    return (
      <div className="mx-auto max-w-[var(--container-max)] px-5 pt-10 pb-8 md:px-8 md:pt-14" aria-busy="true">
        <Skeleton className="h-14 w-56" />
        <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="flex flex-col gap-6 lg:col-span-8">
            <Skeleton className="h-36 w-full rounded-none" />
            <Skeleton className="h-36 w-full rounded-none" />
          </div>
          <Skeleton className="h-64 w-full rounded-none lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center px-5 py-28 text-center md:py-36">
        <div className="flex size-20 items-center justify-center rounded-full bg-bg-muted">
          <ShoppingBagIcon className="size-8 text-text-muted" strokeWidth={1.25} />
        </div>
        <h1 className="mt-8 font-heading text-5xl font-medium">Your bag is empty</h1>
        <p className="mt-4 text-text-muted">Looks like you haven&apos;t added anything yet. Pieces you add will wait here for you.</p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button variant="default" size="xl" render={<Link href={routes.newArrivals} />}>
            Shop New Arrivals
          </Button>
          <Button variant="outline-strong" size="xl" render={<Link href={routes.shop} />}>
            Browse All
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[var(--container-max)] px-5 pt-10 pb-8 md:px-8 md:pt-14">
      <header className="mb-10 md:mb-14">
        <p className="mb-3 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase">Your Bag</p>
        <h1 className="font-heading text-5xl leading-[1] font-medium md:text-6xl">
          Shopping Bag <span className="align-middle font-body text-lg text-text-muted">({count})</span>
        </h1>
      </header>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        <ul className="m-0 list-none divide-y divide-border border-y border-border p-0 lg:col-span-8">
          {items.map((item) => {
            const atMax = item.quantity >= item.stock;
            return (
              <li key={item.variantId} className="flex gap-5 py-7 sm:gap-7">
                <Link href={`/products/${item.slug}`} className="relative h-40 w-30 shrink-0 overflow-hidden bg-bg-muted sm:h-48 sm:w-36">
                  {item.image && (
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      sizes="144px"
                      className="object-cover transition-transform duration-700 ease-out-expo hover:scale-105"
                    />
                  )}
                </Link>

                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <Link href={`/products/${item.slug}`} className="font-heading text-2xl leading-tight text-[var(--color-text)] no-underline hover:text-accent">
                        {item.name}
                      </Link>
                      <p className="mt-2 text-xs tracking-[0.14em] text-text-muted uppercase">
                        Size {withColor(item.size, item.color)}
                      </p>
                      <p className="mt-2 text-sm text-text-muted">{formatUsd(item.price)} each</p>
                    </div>
                    <p className="shrink-0 font-medium">{formatUsd(Number(item.price) * item.quantity)}</p>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-5">
                    <div>
                      <div className="flex items-center border border-border">
                        <button
                          type="button"
                          onClick={() => setQuantity(item.variantId, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="flex size-10 cursor-pointer items-center justify-center border-none bg-transparent text-[var(--color-text)] hover:bg-bg-subtle"
                        >
                          <MinusIcon className="size-3.5" />
                        </button>
                        <span className="min-w-10 text-center text-sm tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (atMax) {
                              toast.error(`Only ${item.stock} in stock`);
                              return;
                            }
                            setQuantity(item.variantId, item.quantity + 1);
                          }}
                          disabled={atMax}
                          aria-label="Increase quantity"
                          className="flex size-10 cursor-pointer items-center justify-center border-none bg-transparent text-[var(--color-text)] hover:bg-bg-subtle disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <PlusIcon className="size-3.5" />
                        </button>
                      </div>
                      {atMax && <p className="mt-1.5 text-xs text-text-muted">Max {item.stock} available</p>}
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.variantId)}
                      className="flex cursor-pointer items-center gap-1.5 border-none bg-transparent p-0 text-xs tracking-[0.12em] text-text-muted uppercase transition-colors hover:text-[var(--color-text)]"
                    >
                      <Trash2Icon className="size-3.5" strokeWidth={1.5} />
                      Remove
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <aside className="lg:col-span-4">
          <div className="border border-border bg-bg-subtle p-7 lg:sticky lg:top-24">
            <h2 className="font-heading text-2xl">Order Summary</h2>
            <dl className="mt-6 flex flex-col gap-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-text-muted">Subtotal ({count} {count === 1 ? "item" : "items"})</dt>
                <dd className="m-0">{formatUsd(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Shipping</dt>
                <dd className="m-0 text-text-muted">Calculated at checkout</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-text-muted">Tax</dt>
                <dd className="m-0 text-text-muted">Calculated at payment</dd>
              </div>
            </dl>
            <div className="mt-6 flex items-baseline justify-between border-t border-border pt-6">
              <span className="text-xs tracking-[0.18em] uppercase">Estimated Total</span>
              <span className="font-heading text-3xl">{formatUsd(subtotal)}</span>
            </div>
            <Button variant="default" size="xl" className="mt-7 w-full" onClick={handleCheckout}>
              <LockIcon className="size-3.5" />
              Proceed to Checkout
            </Button>
            <Link href={routes.shop} className="mt-4 block text-center text-xs tracking-[0.14em] text-text-muted uppercase underline-offset-4 hover:text-[var(--color-text)] hover:underline">
              Continue Shopping
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
