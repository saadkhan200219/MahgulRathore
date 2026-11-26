import { create } from "zustand";

interface User {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "CUSTOMER";
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  /**
   * True once AuthProvider has finished trying to restore the session after a page load.
   * Account pages wait for this before deciding "not logged in → go to login"; otherwise they'd
   * redirect a logged-in customer in the split second before their session is restored.
   */
  checked: boolean;
  setAuth: (user: User, accessToken: string) => void;
  clearAuth: () => void;
  setChecked: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  checked: false,
  setAuth: (user, accessToken) => {
    localStorage.setItem("user", JSON.stringify(user));
    set({ user, accessToken, checked: true });
  },
  clearAuth: () => {
    localStorage.removeItem("user");
    set({ user: null, accessToken: null, checked: true });
  },
  setChecked: () => set({ checked: true }),
}));
