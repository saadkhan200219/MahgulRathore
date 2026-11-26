import type { Metadata } from "next";

// Metadata for a client-rendered page ("use client" pages can't export metadata themselves).
// Plain title — the root layout's template appends " | Mahgul Rathore".
export const metadata: Metadata = {
  title: "Create Account",
  // Personal/transactional page — keep it out of search results (links may still be followed).
  robots: { index: false, follow: true },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
