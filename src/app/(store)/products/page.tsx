import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ListingView } from "@/components/store/listing/ListingView";
import { JsonLd } from "@/components/seo/JsonLd";
import { prisma } from "@/lib/prisma";
import { getNavCategories, listProducts, parseListingParams, readParam } from "@/lib/catalog";
import { listingHref, type ListingQuery } from "@/lib/listing-url";
import { breadcrumbJsonLd, listingMetadata } from "@/lib/seo";
import { categoryHref, routes } from "@/lib/navigation";

// Live catalog — never a build-time snapshot.
export const dynamic = "force-dynamic";

const DESCRIPTION =
  "Shop every Mahgul Rathore piece — refined hoodies and sweatshirts, designed in-house with intention. The official MahgulRathore online store.";

export async function generateMetadata({ searchParams }: PageProps<"/products">): Promise<Metadata> {
  const query = await searchParams;
  const search = readParam(query, "search");
  return listingMetadata({
    path: routes.shop,
    title: search ? `Search: ${search}` : "Shop All",
    description: DESCRIPTION,
    query,
    page: parseListingParams(query).page,
  });
}

/**
 * Old URL shapes from before category pages existed — permanently redirected (308) to the new
 * clean URLs so bookmarks, shared links and search engines all move to one canonical address:
 *   /products?categoryId=<id>   ->  /category/<slug>
 *   /products?isNewArrival=true ->  /new-arrivals
 * Any other filters (size, sort, page…) carry over. An unknown/inactive category id is dropped.
 */
async function redirectLegacyParams(query: ListingQuery) {
  const categoryId = readParam(query, "categoryId");
  const isNewArrival = readParam(query, "isNewArrival");
  if (categoryId === undefined && isNewArrival === undefined) return;

  const rest: ListingQuery = { ...query };
  delete rest.categoryId;
  delete rest.isNewArrival;
  const keepPage = { page: readParam(query, "page") ?? null };

  if (isNewArrival === "true") permanentRedirect(listingHref(routes.newArrivals, rest, keepPage));

  if (categoryId) {
    const category = await prisma.category.findUnique({
      where: { id: categoryId },
      select: { slug: true, isActive: true, parent: { select: { isActive: true } } },
    });
    if (category?.isActive && (!category.parent || category.parent.isActive)) {
      permanentRedirect(listingHref(categoryHref(category), rest, keepPage));
    }
  }

  permanentRedirect(listingHref(routes.shop, rest, keepPage));
}

export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const query = await searchParams;
  await redirectLegacyParams(query);

  const filters = parseListingParams(query);
  const [result, categories] = await Promise.all([listProducts(filters), getNavCategories()]);

  // A page number past the end is a real 404, not an empty "page 7 of 2".
  if (result.pagination.total > 0 && filters.page > result.pagination.totalPages) notFound();

  const breadcrumbs = [
    { name: "Home", href: "/" },
    { name: "Shop", href: routes.shop },
  ];

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(breadcrumbs.map((b) => ({ name: b.name, path: b.href })))} />
      <ListingView
        basePath={routes.shop}
        query={query}
        eyebrow={filters.search ? "Search" : "The Collection"}
        title={filters.search ? "Search Results" : "Shop All"}
        description="Every piece in the collection — refined hoodies and sweatshirts, designed in-house."
        breadcrumbs={breadcrumbs}
        chips={categories.map((c) => ({ name: c.name, href: categoryHref(c), active: false }))}
        categories={categories}
        result={result}
      />
    </>
  );
}
