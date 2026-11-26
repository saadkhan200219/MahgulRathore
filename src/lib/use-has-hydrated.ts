"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * `false` during server rendering and the first client render, `true` after hydration.
 *
 * Use it to gate UI that depends on browser-only persisted state (the zustand cart in
 * localStorage) so the server HTML and the first client render match — e.g. the header cart
 * badge, the cart page and the cart drawer show a skeleton/zero, then the real count.
 *
 * Deliberately NOT done by adding `skipHydration` to cartStore: /checkout relies on the cart being
 * loaded synchronously on the client (it redirects to /cart when it looks empty on mount).
 */
export function useHasHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
