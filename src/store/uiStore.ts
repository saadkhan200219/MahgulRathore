import { create } from "zustand";

// Storefront UI state shared across components that don't share a parent — e.g. the product
// page's "Add to cart" opening the header's cart drawer. Not persisted.
interface UiState {
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  openCart: () => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
}

export const useUiStore = create<UiState>((set) => ({
  cartOpen: false,
  setCartOpen: (open) => set({ cartOpen: open }),
  openCart: () => set({ cartOpen: true }),
  searchOpen: false,
  setSearchOpen: (open) => set({ searchOpen: open }),
}));
