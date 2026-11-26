import type { Metadata } from "next";

// Metadata for a client-rendered page ("use client" pages can't export metadata themselves).
// Plain title — the root layout's template appends " | Mahgul Rathore".
export const metadata: Metadata = {
  title: "Contact Us",
  description: "Contact Mahgul Rathore — questions about a piece, an order, or anything else. Email hello@mahgulrathore.com or send us a message.",
  alternates: { canonical: "/contact" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
