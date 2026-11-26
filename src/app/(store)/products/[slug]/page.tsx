import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRightIcon } from "lucide-react";
import { ProductGallery } from "@/components/store/product/ProductGallery";
import { ProductPurchasePanel } from "@/components/store/product/ProductPurchasePanel";
import { ProductCard } from "@/components/store/ProductCard";
import { SectionHeading } from "@/components/store/SectionHeading";
import { JsonLd } from "@/components/seo/JsonLd";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { getProductBySlug, listProducts, parseListingParams } from "@/lib/catalog";
import { absoluteUrl, BRAND_NAME, breadcrumbJsonLd, SITE_NAME, siteUrl } from "@/lib/seo";
import { categoryHref, routes } from "@/lib/navigation";
import { sortSizes } from "@/lib/constants/sizes";
import type { Product } from "@/lib/types/product";

// Live catalog — price/stock must never come from a build-time snapshot.
export const dynamic = "force-dynamic";

function plainExcerpt(text: string | undefined, max = 158): string | undefined {
  if (!text) return undefined;
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug); // cached — shared with the page render below
  if (!product) return {};

  const description =
    plainExcerpt(product.description) ??
    `Shop the ${product.name} from ${BRAND_NAME} (${SITE_NAME}) — designed in-house with intention.`;
  const path = `/products/${product.slug}`;

  return {
    title: product.category ? `${product.name} — ${product.category.name}` : product.name,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${product.name} | ${BRAND_NAME}`,
      description,
      url: path,
      images: product.images.slice(0, 4).map((url) => ({ url, alt: product.name })),
    },
    twitter: { card: "summary_large_image", title: product.name, description },
  };
}

/**
 * schema.org Product data so search engines can show price and availability in results.
 * Prices here are plain numeric strings ("65.00") with priceCurrency — that's the schema.org
 * format, NOT a display string; don't "fix" it to formatUsd ("USD 65.00"), which is only for UI.
 */
function productJsonLd(product: Product) {
  const url = absoluteUrl(`/products/${product.slug}`);
  const prices = product.variants.map((v) => Number(v.priceOverride ?? product.basePrice));
  const unique = Array.from(new Set(prices.length > 0 ? prices : [Number(product.basePrice)]));
  const inStock = product.variants.some((v) => v.stock > 0);
  const availability = inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
  const seller = { "@id": `${siteUrl()}/#organization` };

  const offers =
    unique.length > 1
      ? {
          "@type": "AggregateOffer",
          url,
          priceCurrency: "USD",
          lowPrice: Math.min(...unique).toFixed(2),
          highPrice: Math.max(...unique).toFixed(2),
          offerCount: product.variants.length,
          availability,
          seller,
        }
      : {
          "@type": "Offer",
          url,
          priceCurrency: "USD",
          price: unique[0].toFixed(2),
          availability,
          itemCondition: "https://schema.org/NewCondition",
          seller,
        };

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: product.name,
    url,
    image: product.images.map((img) => absoluteUrl(img)),
    ...(product.description ? { description: product.description } : {}),
    brand: { "@type": "Brand", name: SITE_NAME, alternateName: BRAND_NAME, url: siteUrl() },
    ...(product.category ? { category: product.category.name } : {}),
    ...(product.variants[0]?.sku ? { sku: product.variants[0].sku } : {}),
    offers,
  };
}

async function getRelated(product: Product): Promise<Product[]> {
  const base = parseListingParams(new URLSearchParams());
  const related: Product[] = [];

  if (product.categoryId) {
    const sameCategory = await listProducts({ ...base, categoryId: product.categoryId, limit: 5 }, { facets: false });
    related.push(...sameCategory.products.filter((p) => p.id !== product.id));
  }
  // Top up with the latest pieces so the section is never half empty.
  if (related.length < 4) {
    const latest = await listProducts({ ...base, limit: 8 }, { facets: false });
    for (const p of latest.products) {
      if (related.length >= 4) break;
      if (p.id !== product.id && !related.some((r) => r.id === p.id)) related.push(p);
    }
  }
  return related.slice(0, 4);
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  // A real 404 (not a "not found" message on a 200 page) for missing or inactive products.
  if (!product) notFound();

  const related = await getRelated(product);

  const breadcrumbs = [
    { name: "Home", href: "/" },
    { name: "Shop", href: routes.shop },
    ...(product.category?.parent
      ? [{ name: product.category.parent.name, href: categoryHref(product.category.parent) }]
      : []),
    ...(product.category ? [{ name: product.category.name, href: categoryHref(product.category) }] : []),
    { name: product.name, href: `/products/${product.slug}` },
  ];

  const availableSizes = sortSizes(Array.from(new Set(product.variants.map((v) => v.size))));
  // Blank = no specific colour — then there is nothing to list.
  const availableColors = Array.from(new Set(product.variants.map((v) => v.color.trim()).filter(Boolean)));

  return (
    <div className="pb-28 md:pb-0">
      <JsonLd
        data={[
          productJsonLd(product),
          breadcrumbJsonLd(breadcrumbs.map((b) => ({ name: b.name, path: b.href }))),
        ]}
      />

      <div className="mx-auto max-w-[var(--container-max)] px-5 pt-6 md:px-8 md:pt-8">
        <nav aria-label="Breadcrumb" className="mb-6 md:mb-8">
          <ol className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0 text-xs tracking-wide text-text-muted">
            {breadcrumbs.map((crumb, i) => {
              const last = i === breadcrumbs.length - 1;
              return (
                <li key={crumb.href} className="flex items-center gap-1.5">
                  {last ? (
                    <span aria-current="page" className="max-w-[16rem] truncate text-[var(--color-text)]">
                      {crumb.name}
                    </span>
                  ) : (
                    <>
                      <Link href={crumb.href} className="text-text-muted no-underline transition-colors hover:text-[var(--color-text)]">
                        {crumb.name}
                      </Link>
                      <ChevronRightIcon className="size-3 text-text-subtle" />
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="grid grid-cols-1 gap-10 md:grid-cols-12 md:gap-12 lg:gap-16">
          <div className="md:col-span-7">
            <ProductGallery key={product.id} images={product.images} name={product.name} />
          </div>

          <div className="md:col-span-5">
            <div className="md:sticky md:top-24">
              <ProductPurchasePanel key={product.id} product={product} />

              <Accordion multiple={false} defaultValue={["description"]} className="mt-10 border-t border-border">
                {product.description && (
                  <AccordionItem value="description" className="border-b border-border">
                    <AccordionTrigger className="py-5 text-[11px] font-semibold tracking-[0.22em] uppercase hover:no-underline">
                      Description
                    </AccordionTrigger>
                    <AccordionContent>
                      <p className="pb-2 leading-relaxed whitespace-pre-line text-text-muted">{product.description}</p>
                    </AccordionContent>
                  </AccordionItem>
                )}
                <AccordionItem value="details" className="border-b border-border">
                  <AccordionTrigger className="py-5 text-[11px] font-semibold tracking-[0.22em] uppercase hover:no-underline">
                    Details
                  </AccordionTrigger>
                  <AccordionContent>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 pb-2 text-sm">
                      {product.category && (
                        <>
                          <dt className="text-text-muted">Category</dt>
                          <dd className="m-0">
                            <Link href={categoryHref(product.category)} className="text-[var(--color-text)] underline-offset-4 hover:underline">
                              {product.category.name}
                            </Link>
                          </dd>
                        </>
                      )}
                      {availableSizes.length > 0 && (
                        <>
                          <dt className="text-text-muted">Sizes</dt>
                          <dd className="m-0">{availableSizes.join(", ")}</dd>
                        </>
                      )}
                      {availableColors.length > 0 && (
                        <>
                          <dt className="text-text-muted">Colors</dt>
                          <dd className="m-0">{availableColors.join(", ")}</dd>
                        </>
                      )}
                    </dl>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mx-auto mt-24 max-w-[var(--container-max)] px-5 md:mt-32 md:px-8">
          <SectionHeading eyebrow="Complete the Look" title="You May Also Like" action={{ href: routes.shop, label: "Shop All" }} />
          <ul className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-12 p-0 md:grid-cols-4 md:gap-x-6">
            {related.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
