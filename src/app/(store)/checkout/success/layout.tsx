import type { Metadata } from "next";

// Order confirmation — personal, never indexed. (Inherits noindex from checkout/layout.tsx too.)
export const metadata: Metadata = {
  title: "Order Confirmed",
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
