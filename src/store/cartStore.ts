import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface CartItem {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  image?: string;
  size: string;
  color: string;
  price: number; // price at time of adding
  stock: number; // stock at time of adding — caps quantity client-side; the real check happens again at checkout
  quantity: number;
}

interface CartState {
  items: CartItem[];
  /** Returns the quantity actually added, which may be less than requested if capped by stock. */
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => number;
  removeItem: (variantId: string) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  clearCart: () => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (item, quantity = 1) => {
        const existing = get().items.find((i) => i.variantId === item.variantId);
        const currentQty = existing?.quantity ?? 0;
        const maxAddable = Math.max(0, item.stock - currentQty);
        const toAdd = Math.min(quantity, maxAddable);

        if (toAdd <= 0) return 0;

        set((state) => {
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.variantId === item.variantId
                  ? { ...i, stock: item.stock, quantity: i.quantity + toAdd }
                  : i
              ),
            };
          }
          return { items: [...state.items, { ...item, quantity: toAdd }] };
        });

        return toAdd;
      },

      removeItem: (variantId) =>
        set((state) => ({
          items: state.items.filter((i) => i.variantId !== variantId),
        })),

      setQuantity: (variantId, quantity) =>
        set((state) => ({
          items:
            quantity <= 0
              ? state.items.filter((i) => i.variantId !== variantId)
              : state.items.map((i) =>
                  i.variantId === variantId
                    ? { ...i, quantity: Math.min(quantity, i.stock) }
                    : i
                ),
        })),

      clearCart: () => set({ items: [] }),
    }),
    { name: "cart" }
  )
);
