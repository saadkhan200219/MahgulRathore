import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/seo";
import { categoryHref, routes } from "@/lib/navigation";

// Built from the live catalog on each request, so new products/categories appear immediately
// (never a build-time snapshot — project rule for anything reading the DB).
export const dynamic = "force-dynamic";

/**
 * /sitemap.xml — every page we WANT indexed, and nothing else: no filtered/sorted variants, no
 * cart/checkout/account pages, no admin. Only active categories (with an active parent) and
 * active products are listed.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // lastmod must reflect a REAL content change — a timestamp that moves on every request teaches
  // Google to ignore our lastmod entirely. The catalog pages change when a product does.
  const staticPages = (catalogUpdatedAt?: Date): MetadataRoute.Sitemap => [
    { url: absoluteUrl("/"), lastModified: catalogUpdatedAt, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl(routes.shop), lastModified: catalogUpdatedAt, changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl(routes.newArrivals), lastModified: catalogUpdatedAt, changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl(routes.stories), changeFrequency: "monthly", priority: 0.5 },
    { url: absoluteUrl(routes.about), changeFrequency: "yearly", priority: 0.4 },
    { url: absoluteUrl(routes.contact), changeFrequency: "yearly", priority: 0.3 },
    { url: absoluteUrl(routes.faq), changeFrequency: "monthly", priority: 0.3 },
    { url: absoluteUrl(routes.sizeGuide), changeFrequency: "yearly", priority: 0.3 },
  ];

  try {
    const [categories, products] = await Promise.all([
      prisma.category.findMany({
        where: { isActive: true, OR: [{ parentId: null }, { parent: { isActive: true } }] },
        select: { slug: true, updatedAt: true },
      }),
      prisma.product.findMany({
        where: { status: "active" },
        select: { slug: true, updatedAt: true, images: true },
        orderBy: { updatedAt: "desc" },
      }),
    ]);

    return [
      ...staticPages(products[0]?.updatedAt), // newest first
      ...categories.map((c) => ({
        url: absoluteUrl(categoryHref(c)),
        lastModified: c.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.8,
      })),
      ...products.map((p) => ({
        url: absoluteUrl(`/products/${p.slug}`),
        lastModified: p.updatedAt,
        changeFrequency: "weekly" as const,
        priority: 0.7,
        // Google Image sitemap extension — helps product photos appear in image search.
        images: p.images.slice(0, 5).map((img) => absoluteUrl(img)),
      })),
    ];
  } catch (err) {
    // Never fail the whole sitemap because of a DB hiccup — the static pages are still valid.
    console.error("sitemap: failed to load catalog", err);
    return staticPages();
  }
}
