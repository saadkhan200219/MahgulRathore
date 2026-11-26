"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOutIcon, MapPinIcon, PackageIcon, UserIcon } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import { useAuthStore } from "@/store/authStore";
import { routes } from "@/lib/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const NAV = [
  { href: routes.profile, label: "Profile", icon: UserIcon },
  { href: routes.orders, label: "Orders", icon: PackageIcon },
  { href: routes.addresses, label: "Addresses", icon: MapPinIcon },
];

/**
 * Shared frame for the account pages (/profile, /orders, /addresses): greeting header, section
 * navigation (sidebar on desktop, scrollable tabs on mobile) and logout.
 *
 * Waits for AuthProvider to finish restoring the session (`checked`) before deciding the visitor
 * isn't logged in — so a signed-in customer reloading this page is never bounced to login.
 */
export function AccountShell({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const checked = useAuthStore((s) => s.checked);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  useEffect(() => {
    if (checked && !user) router.replace(`${routes.login}?redirect=${encodeURIComponent(pathname)}`);
  }, [checked, user, router, pathname]);

  const handleLogout = async () => {
    try {
      await apiClient.post("/auth/logout");
    } catch {
      // Clear the local session regardless, so the UI reflects the customer's intent.
    }
    clearAuth();
    toast.success("Logged out");
    router.push("/");
  };

  return (
    <div className="mx-auto max-w-[var(--container-max)] px-5 pt-10 pb-8 md:px-8 md:pt-14">
      <header className="mb-10 md:mb-14">
        <p className="mb-3 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase">My Account</p>
        {user ? (
          <h1 className="font-heading text-4xl leading-[1.05] font-medium md:text-6xl">
            {pathname === routes.profile ? `Hello, ${user.name.split(" ")[0]}` : title}
          </h1>
        ) : (
          <Skeleton className="h-12 w-64 md:h-16" />
        )}
        {description && <p className="mt-4 max-w-xl text-text-muted">{description}</p>}
      </header>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-16">
        <nav aria-label="Account" className="lg:col-span-3">
          <ul className="no-scrollbar -mx-5 m-0 flex list-none gap-2 overflow-x-auto px-5 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0">
            {NAV.map((item) => {
              const active = pathname === item.href;
              return (
                <li key={item.href} className="shrink-0">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-full border px-5 py-2.5 text-sm no-underline transition-colors duration-200 lg:rounded-none lg:border-0 lg:border-l-2 lg:px-4 lg:py-3",
                      active
                        ? "border-primary bg-primary text-white lg:border-accent lg:bg-bg-subtle lg:font-medium lg:text-[var(--color-text)]"
                        : "border-border text-text-muted hover:text-[var(--color-text)] lg:border-transparent lg:hover:bg-bg-subtle"
                    )}
                  >
                    <item.icon className="size-4" strokeWidth={1.5} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
            <li className="shrink-0 lg:mt-4 lg:border-t lg:border-border lg:pt-4">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full cursor-pointer items-center gap-3 rounded-full border border-border bg-transparent px-5 py-2.5 text-left text-sm text-text-muted transition-colors hover:text-[var(--color-text)] lg:rounded-none lg:border-0 lg:px-4 lg:py-3 lg:hover:bg-bg-subtle"
              >
                <LogOutIcon className="size-4" strokeWidth={1.5} />
                Log out
              </button>
            </li>
          </ul>
        </nav>

        <div className="min-w-0 lg:col-span-9">
          {user ? children : (
            <div className="flex flex-col gap-4" aria-busy="true">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
