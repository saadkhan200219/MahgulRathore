import { Header } from "@/components/layout/store/Header";
import { Footer } from "@/components/layout/store/Footer";
import { CartDrawer } from "@/components/store/CartDrawer";
import { SearchOverlay } from "@/components/store/SearchOverlay";
import { getNavCategories } from "@/lib/catalog";
import type { NavCategory } from "@/lib/navigation";

// Reads the live category tree for the header mega menu and footer — must never be frozen at
// build time (project rule for anything reading the DB).
export const dynamic = "force-dynamic";

async function loadNavCategories(): Promise<NavCategory[]> {
  try {
    // Cached per request — shop/category pages reuse the same query for their filter sidebar.
    return await getNavCategories();
  } catch (err) {
    // A database hiccup must never take down every storefront page (About, FAQ…) — the header
    // and footer simply render without category links until the next request.
    console.error("Store layout: failed to load navigation categories", err);
    return [];
  }
}

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const categories = await loadNavCategories();

  return (
    // Sticky-footer column: the page is always at least one viewport tall and <main> takes the
    // space between header and footer. <main> owns the breathing room above the footer (pb-24);
    // a page whose root carries `data-fill-main` (e.g. the login/register split) instead becomes
    // a flex child that fills exactly the remaining viewport and meets the footer flush.
    <div className="flex min-h-dvh flex-col">
      <Header categories={categories} />
      <main
        id="main-content"
        className="flex-1 pb-24 has-[>[data-fill-main]]:flex has-[>[data-fill-main]]:flex-col has-[>[data-fill-main]]:pb-0"
      >
        {children}
      </main>
      <Footer categories={categories} />
      <CartDrawer />
      <SearchOverlay />
    </div>
  );
}
