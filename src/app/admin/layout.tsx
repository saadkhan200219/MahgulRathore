import type { Metadata } from "next";
import { AdminSidebar } from "@/components/layout/admin/AdminSidebar";

// Never index the admin area (it is also disallowed in robots.txt and login-protected).
export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen">
      <AdminSidebar />
      {/* Sidebar is h-screen and never scrolls with the page — only this pane does,
          so the nav stays put no matter how long a table/list gets. */}
      <main className="min-w-0 flex-1 overflow-y-auto bg-bg-subtle p-8">
        {/* Constrained so content doesn't stretch edge-to-edge on large/desktop monitors */}
        <div className="mx-auto max-w-[1400px]">{children}</div>
      </main>
    </div>
  );
}
