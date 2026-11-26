"use client";

import { useEffect } from "react";
import axios from "axios";
import { useAuthStore } from "@/store/authStore";

type StoredUser = { id: string; email: string; name: string; role: "ADMIN" | "CUSTOMER" };

/**
 * Restores the login session after a full page reload (the auth store isn't persisted).
 *
 * Deliberately NON-blocking: children render immediately on the server and the client, so every
 * page's server HTML stays complete (critical for SEO) — the session is restored in the
 * background. The cached user from localStorage is shown right away so the header doesn't flash
 * "Login" for someone who is signed in; the refresh call then confirms (or clears) it.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    let cancelled = false;

    let cachedUser: StoredUser | null = null;
    try {
      const raw = localStorage.getItem("user");
      cachedUser = raw ? (JSON.parse(raw) as StoredUser) : null;
    } catch {
      cachedUser = null;
    }
    // Anonymous visitor (login always caches the user via setAuth) — nothing to restore, so skip
    // the network round trip on every page view.
    if (!cachedUser) {
      useAuthStore.getState().setChecked();
      return;
    }

    if (!useAuthStore.getState().user) {
      useAuthStore.setState({ user: cachedUser });
    }

    // Snapshot the token so a login that completes while this refresh is in flight is never
    // wiped out by this (older) request failing.
    const tokenAtStart = useAuthStore.getState().accessToken;

    const restore = async () => {
      try {
        const res = await axios.post<{ accessToken: string }>("/api/auth/refresh", {}, { withCredentials: true });
        const accessToken = res.data.accessToken;

        // Authoritative user record (the cached copy may be stale, e.g. after a name change).
        const me = await axios.get<StoredUser>("/api/users/me", {
          headers: { Authorization: `Bearer ${accessToken}` },
          withCredentials: true,
        });

        if (cancelled) return;
        if (useAuthStore.getState().accessToken !== tokenAtStart) {
          useAuthStore.getState().setChecked();
          return;
        }
        useAuthStore.getState().setAuth(
          { id: me.data.id, email: me.data.email, name: me.data.name, role: me.data.role },
          accessToken
        );
      } catch {
        if (cancelled) return;
        if (useAuthStore.getState().accessToken !== tokenAtStart) {
          // A newer login already happened while this refresh was in flight — keep it.
          useAuthStore.getState().setChecked();
          return;
        }
        useAuthStore.getState().clearAuth();
      }
    };

    restore();
    return () => {
      cancelled = true;
    };
  }, []);

  return <>{children}</>;
}
