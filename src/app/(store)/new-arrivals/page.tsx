import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingView } from "@/components/store/listing/ListingView";
import { JsonLd } from "@/components/seo/JsonLd";
import { listProducts, parseListingParams } from "@/lib/catalog";
import { breadcrumbJsonLd, listingMetadata } from "@/lib/seo";
import { routes } from "@/lib/navigation";

// Live catalog — never a build-time snapshot.
export const dynamic = "force-dynamic";

const DESCRIPTION = "The latest Mahgul Rathore pieces — new hoodies and sweatshirts, just landed at the official MahgulRathore store.";

export async function generateMetadata({ searchParams }: PageProps<"/new-arrivals">): Promise<Metadata> {
  const query = await searchParams;
  return listingMetadata({
    path: routes.newArrivals,
    title: "New Arrivals",
    description: DESCRIPTION,
    query,
    page: parseListingParams(query).page,
  });
}

export default async function NewArrivalsPage({ searchParams }: PageProps<"/new-arrivals">) {
  const query = await searchParams;
  const filters = { ...parseListingParams(query), isNewArrival: true, categoryId: undefined };
  const result = await listProducts(filters);
  if (result.pagination.total > 0 && filters.page > result.pagination.totalPages) notFound();

  const breadcrumbs = [
    { name: "Home", href: "/" },
    { name: "New Arrivals", href: routes.newArrivals },
  ];

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(breadcrumbs.map((b) => ({ name: b.name, path: b.href })))} />
      <ListingView
        basePath={routes.newArrivals}
        query={query}
        eyebrow="Just Landed"
        title="New Arrivals"
        description="The latest pieces — considered, wearable, made to last."
        breadcrumbs={breadcrumbs}
        categories={null}
        result={result}
      />
    </>
  );
}
