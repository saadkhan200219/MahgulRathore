"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import clsx from "clsx";

const links = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/inventory", label: "Inventory" },
  { href: "/admin/warehouses", label: "Warehouses" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/messages", label: "Messages" },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const clearAuth = useAuthStore((s) => s.clearAuth);

  const handleLogout = async () => {
    try {
      await apiClient.post("/auth/logout");
      clearAuth();
      toast.success("Logged out");
      router.push("/login");
    } catch {
      toast.error("Logout failed");
    }
  };

  return (
    <aside className="flex h-screen w-60 shrink-0 flex-col gap-2 overflow-y-auto bg-[var(--color-bg-inverse)] p-6 text-[var(--color-text-inverse)]">
      <h2 className="font-heading text-2xl mb-6">
        MahgulRathore
      </h2>

      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className={clsx(
            "rounded-[var(--radius-md)] px-4 py-3 no-underline [transition:var(--transition-fast)]",
            pathname.startsWith(link.href)
              ? "bg-[var(--color-text-inverse)] text-[var(--color-bg-inverse)]"
              : "bg-transparent text-[var(--color-text-inverse)]"
          )}
        >
          {link.label}
        </Link>
      ))}

      <button
        onClick={handleLogout}
        className="mt-auto cursor-pointer rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-transparent px-4 py-3 text-[var(--color-text-inverse)]"
      >
        Logout
      </button>
    </aside>
  );
}
