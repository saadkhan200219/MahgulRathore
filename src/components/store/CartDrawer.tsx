"use client";

import { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { MinusIcon, PlusIcon, ShoppingBagIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { useCartStore } from "@/store/cartStore";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";
import { useHasHydrated } from "@/lib/use-has-hydrated";
import { formatUsd } from "@/lib/money";
import { routes } from "@/lib/navigation";
import { Sheet, SheetBody, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { withColor } from "@/lib/variant-label";

/**
 * Slide-out bag. Opened from the header bag icon and right after a successful "Add to cart".
 * Uses the same cartStore actions (and stock caps) as the /cart page, and the same login gate
 * for checkout — no separate cart logic.
 */
export function CartDrawer() {
  const router = useRouter();
  const pathname = usePathname();
  const hydrated = useHasHydrated();
  const open = useUiStore((s) => s.cartOpen);
  const setOpen = useUiStore((s) => s.setCartOpen);
  const items = useCartStore((s) => s.items);
  const setQuantity = useCartStore((s) => s.setQuantity);
  const removeItem = useCartStore((s) => s.removeItem);
  const user = useAuthStore((s) => s.user);
  const authChecked = useAuthStore((s) => s.checked);

  useEffect(() => {
    setOpen(false);
  }, [pathname, setOpen]);

  const count = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0);

  const goToCheckout = () => {
    setOpen(false);
    // If the session is still being restored, go to /checkout — proxy.ts guards it server-side.
    router.push(authChecked && !user ? `${routes.login}?redirect=${routes.checkout}` : routes.checkout);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>
            Your Bag{hydrated && count > 0 ? <span className="ml-2 font-body text-sm text-text-muted">({count})</span> : null}
          </SheetTitle>
        </SheetHeader>

        {!hydrated || items.length === 0 ? (
          <SheetBody className="flex flex-col items-center justify-center text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-bg-muted">
              <ShoppingBagIcon className="size-7 text-text-muted" strokeWidth={1.25} />
            </div>
            <p className="mt-6 font-heading text-2xl">Your bag is empty</p>
            <p className="mt-2 max-w-[16rem] text-sm text-text-muted">Pieces you add will wait here for you.</p>
            <Button
              variant="default"
              size="xl"
              className="mt-8"
              render={<Link href={routes.newArrivals} onClick={() => setOpen(false)} />}
            >
              Shop New Arrivals
            </Button>
          </SheetBody>
        ) : (
          <>
            <SheetBody className="px-0 py-0">
              <ul className="m-0 list-none divide-y divide-border p-0">
                {items.map((item) => {
                  const atMax = item.quantity >= item.stock;
                  return (
                    <li key={item.variantId} className="flex gap-4 px-6 py-5 animate-in fade-in-0 duration-300">
                      <Link
                        href={`/products/${item.slug}`}
                        onClick={() => setOpen(false)}
                        className="relative h-[120px] w-[90px] shrink-0 overflow-hidden bg-bg-muted"
                      >
                        {item.image && <Image src={item.image} alt={item.name} fill sizes="90px" className="object-cover" />}
                      </Link>

                      <div className="flex min-w-0 flex-1 flex-col">
                        <div className="flex items-start justify-between gap-3">
                          <Link
                            href={`/products/${item.slug}`}
                            onClick={() => setOpen(false)}
                            className="text-sm leading-snug text-[var(--color-text)] no-underline hover:text-accent"
                          >
                            {item.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeItem(item.variantId)}
                            aria-label={`Remove ${item.name}`}
                            className="-mt-1 -mr-1 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-text-muted transition-colors hover:bg-bg-muted hover:text-[var(--color-text)]"
                          >
                            <Trash2Icon className="size-4" strokeWidth={1.5} />
                          </button>
                        </div>
                        <p className="mt-1 text-xs tracking-wide text-text-muted">
                          {withColor(item.size, item.color)}
                        </p>

                        <div className="mt-auto flex items-center justify-between pt-3">
                          <div className="flex items-center border border-border">
                            <button
                              type="button"
                              onClick={() => setQuantity(item.variantId, item.quantity - 1)}
                              aria-label="Decrease quantity"
                              className="flex size-8 cursor-pointer items-center justify-center border-none bg-transparent text-[var(--color-text)] hover:bg-bg-subtle"
                            >
                              <MinusIcon className="size-3.5" />
                            </button>
                            <span className="min-w-8 text-center text-sm tabular-nums">{item.quantity}</span>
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
                              className="flex size-8 cursor-pointer items-center justify-center border-none bg-transparent text-[var(--color-text)] hover:bg-bg-subtle disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <PlusIcon className="size-3.5" />
                            </button>
                          </div>
                          <p className="text-sm font-medium">{formatUsd(Number(item.price) * item.quantity)}</p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </SheetBody>

            <SheetFooter className="flex flex-col gap-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs tracking-[0.18em] text-text-muted uppercase">Subtotal</span>
                <span className="font-heading text-2xl">{formatUsd(subtotal)}</span>
              </div>
              <p className="-mt-2 text-xs text-text-muted">Shipping and taxes are calculated at checkout.</p>
              <Button variant="default" size="xl" className="w-full" onClick={goToCheckout}>
                Checkout
              </Button>
              <Button
                variant="outline-strong"
                size="xl"
                className="w-full"
                render={<Link href={routes.cart} onClick={() => setOpen(false)} />}
              >
                View Bag
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
