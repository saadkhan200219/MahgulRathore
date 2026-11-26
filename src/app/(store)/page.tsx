import type { Metadata } from "next";
import { HeroCarousel } from "@/components/store/HeroCarousel";
import { MarqueeBanner } from "@/components/store/MarqueeBanner";
import { ValueProps } from "@/components/store/ValueProps";
import { FeaturedCarousel } from "@/components/store/FeaturedCarousel";
import { CategoryShowcase } from "@/components/store/CategoryShowcase";
import { ProductGridSection } from "@/components/store/ProductGridSection";
import { EditorialBanners } from "@/components/store/EditorialBanners";
import { BrandStory } from "@/components/store/BrandStory";
import { NewsletterSignup } from "@/components/store/NewsletterSignup";
import { JsonLd } from "@/components/seo/JsonLd";
import { prisma } from "@/lib/prisma";
import { serializeProduct } from "@/lib/serialize-product";
import { routes } from "@/lib/navigation";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo";

// Only counts stock sitting in an active warehouse — never let a customer-facing page suggest
// something is buyable when its only stock is in a deactivated warehouse.
const activeStockInclude = { stockEntries: { where: { warehouse: { isActive: true } }, select: { quantity: true } } } as const;

// This page reads live product data straight from the database. Without this,
// Next prerenders it once at `pnpm build` and serves that frozen snapshot
// forever — so products/prices edited afterwards never show up.
export const dynamic = "force-dynamic";

// Title/description come from the root layout defaults (they carry both brand spellings).
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { url: "/" },
};

export default async function HomePage() {
  const [featured, newArrivals, latest, categories] = await Promise.all([
    prisma.product.findMany({
      where: { status: "active", isFeatured: true },
      include: { category: true, variants: { include: activeStockInclude } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.product.findMany({
      where: { status: "active", isNewArrival: true },
      include: { category: true, variants: { include: activeStockInclude } },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.product.findMany({
      where: { status: "active" },
      include: { category: true, variants: { include: activeStockInclude } },
      orderBy: { createdAt: "desc" },
      take: 12, // 3 rows x 4 columns on desktop
    }),
    prisma.category.findMany({
      // Main categories, each with its active sub-categories — CategoryShowcase renders the
      // sub-categories in a dropdown on the card instead of a separate row/page.
      where: { isActive: true, parentId: null },
      include: { children: { where: { isActive: true }, orderBy: { name: "asc" } } },
      orderBy: { name: "asc" },
      take: 20,
    }),
  ]);

  return (
    <>
      {/* Tells search engines who the brand is and that the site has a product search. */}
      <JsonLd data={[organizationJsonLd(), websiteJsonLd()]} />

      <HeroCarousel />
      <MarqueeBanner />
      <ValueProps />
      <FeaturedCarousel products={featured.map(serializeProduct)} />
      <CategoryShowcase categories={categories} />
      <EditorialBanners />
      <ProductGridSection
        eyebrow="Just Landed"
        title="New Arrivals"
        products={newArrivals.map(serializeProduct)}
        viewAllHref={routes.newArrivals}
        viewAllLabel="View New Arrivals"
      />
      <BrandStory />
      <ProductGridSection
        eyebrow="The Collection"
        title="Our Products"
        products={latest.map(serializeProduct)}
        viewAllHref={routes.shop}
        viewAllLabel="Shop All Products"
      />
      <NewsletterSignup />
    </>
  );
}
