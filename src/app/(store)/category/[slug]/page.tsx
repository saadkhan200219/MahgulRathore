import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingView } from "@/components/store/listing/ListingView";
import { JsonLd } from "@/components/seo/JsonLd";
import { getCategoryBySlug, getNavCategories, listProducts, parseListingParams } from "@/lib/catalog";
import { breadcrumbJsonLd, listingMetadata } from "@/lib/seo";
import { categoryHref, routes } from "@/lib/navigation";

// Live catalog — never a build-time snapshot.
export const dynamic = "force-dynamic";

function describe(category: { name: string; description: string | null }) {
  return (
    category.description?.trim() ||
    `Shop ${category.name} by Mahgul Rathore — refined pieces designed in-house with intention, at the official MahgulRathore store.`
  );
}

export async function generateMetadata({ params, searchParams }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const category = await getCategoryBySlug(slug);
  if (!category) return {};
  return listingMetadata({
    path: categoryHref(category),
    title: category.parent ? `${category.name} — ${category.parent.name}` : category.name,
    description: describe(category),
    query,
    page: parseListingParams(query).page,
    image: category.imageUrl,
  });
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  // A main category also shows its sub-categories' products (see getCategoryScopeIds).
  const filters = { ...parseListingParams(query), categoryId: category.id, isNewArrival: false };
  const [result, categories] = await Promise.all([listProducts(filters), getNavCategories()]);
  if (result.pagination.total > 0 && filters.page > result.pagination.totalPages) notFound();

  const breadcrumbs = [
    { name: "Home", href: "/" },
    { name: "Shop", href: routes.shop },
    ...(category.parent ? [{ name: category.parent.name, href: categoryHref(category.parent) }] : []),
    { name: category.name, href: categoryHref(category) },
  ];

  // Quick links: a main category lists its sub-categories; a sub-category lists its siblings.
  const family = category.parent
    ? { root: category.parent, members: category.parent.children }
    : { root: category, members: category.children };
  const chips =
    family.members.length > 0
      ? [
          { name: `All ${family.root.name}`, href: categoryHref(family.root), active: family.root.slug === category.slug },
          ...family.members.map((c) => ({ name: c.name, href: categoryHref(c), active: c.slug === category.slug })),
        ]
      : undefined;

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(breadcrumbs.map((b) => ({ name: b.name, path: b.href })))} />
      <ListingView
        basePath={categoryHref(category)}
        query={query}
        eyebrow={category.parent ? category.parent.name : "Shop"}
        title={category.name}
        description={category.description}
        breadcrumbs={breadcrumbs}
        chips={chips}
        categories={categories}
        activeCategorySlug={category.slug}
        result={result}
      />
    </>
  );
}
