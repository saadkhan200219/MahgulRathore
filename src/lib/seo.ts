import type { Metadata } from "next";
import { hasListingFilters, type ListingQuery } from "@/lib/listing-url";

// Shared SEO helpers: absolute URLs and schema.org JSON-LD builders. Server-side use only
// (reads SITE_URL, which is not exposed to the browser).

/** The wordmark / logo spelling (one word). Used for og:site_name, the app name and the logo. */
export const SITE_NAME = "MahgulRathore";
/**
 * The name as people actually TYPE it into Google — two words. Search engines treat
 * "MahgulRathore" as a single word, so a search for "Mahgul Rathore" only matches pages that
 * also contain the spaced form. It therefore goes into every <title> (via the root template),
 * the home H1, key descriptions, visible copy and the JSON-LD alternateName.
 */
export const BRAND_NAME = "Mahgul Rathore";
/** Every spelling we want Google to associate with this site (schema.org alternateName). */
export const BRAND_ALTERNATE_NAMES = [BRAND_NAME, "Mahgul Rathore Clothing", "mahgulrathore.com"];
export const SITE_DESCRIPTION =
  "Mahgul Rathore (MahgulRathore) — refined hoodies and sweatshirts, designed in-house with intention. Shop the official Mahgul Rathore online store.";
export const CONTACT_EMAIL = "hello@mahgulrathore.com";
/** Default share image — landscape, close to the 1.91:1 ratio Google/Facebook/X expect. */
export const DEFAULT_OG_IMAGE = { url: "/hero/slide-1.jpg", width: 1376, height: 768 };

/**
 * Official social profile URLs. They feed schema.org `sameAs`, which is one of the strongest
 * signals Google uses to tie a brand-name search to its website (and build a knowledge panel).
 * Add each URL here as soon as the profile exists — leave out placeholders ("#").
 */
export const SOCIAL_PROFILES: string[] = [];

/**
 * Search-engine ownership verification meta tags, read from the server environment so the
 * codes never live in git. Only needed if you verify with the "HTML tag" method — DNS
 * verification (recommended) needs nothing here. Values are the `content` part only.
 *   GOOGLE_SITE_VERIFICATION=abc123   (Google Search Console)
 *   BING_SITE_VERIFICATION=XYZ789     (Bing Webmaster Tools, also powers Yahoo/DuckDuckGo)
 */
export function siteVerification(): Metadata["verification"] {
  const google = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  const bing = process.env.BING_SITE_VERIFICATION?.trim();
  if (!google && !bing) return undefined;
  return {
    ...(google ? { google } : {}),
    ...(bing ? { other: { "msvalidate.01": bing } } : {}),
  };
}

/** Canonical origin, no trailing slash. SITE_URL is the same variable checkout already uses. */
export function siteUrl(): string {
  return (process.env.SITE_URL || "https://mahgulrathore.com").replace(/\/+$/, "");
}

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    // OnlineStore is schema.org's (and Google's recommended) Organization subtype for shops.
    "@type": "OnlineStore",
    "@id": `${siteUrl()}/#organization`,
    name: SITE_NAME,
    alternateName: BRAND_ALTERNATE_NAMES,
    description: SITE_DESCRIPTION,
    url: siteUrl(),
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl("/logo-tight-crop.png"),
      width: 862,
      height: 862,
    },
    image: absoluteUrl(DEFAULT_OG_IMAGE.url),
    email: CONTACT_EMAIL,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      email: CONTACT_EMAIL,
      availableLanguage: ["English"],
    },
    ...(SOCIAL_PROFILES.length > 0 ? { sameAs: SOCIAL_PROFILES } : {}),
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl()}/#website`,
    // name + alternateName drive the "site name" Google shows above each search result.
    name: SITE_NAME,
    alternateName: BRAND_ALTERNATE_NAMES,
    url: siteUrl(),
    inLanguage: "en-US",
    publisher: { "@id": `${siteUrl()}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${siteUrl()}/products?search={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/**
 * Metadata for a product listing (shop, category, new arrivals) implementing the indexing
 * strategy for e-commerce faceted navigation:
 *  - the plain listing and its paginated pages (?page=2) are indexable and self-canonical;
 *  - any filtered/sorted/searched view (?sizes=M, ?sort=price_asc, ?search=…) is
 *    `noindex, follow` with its canonical pointing at the unfiltered listing — so search engines
 *    still follow its product links but never index thousands of near-duplicate filter pages.
 */
export function listingMetadata({
  path,
  title,
  description,
  query,
  page,
  image,
}: {
  path: string;
  title: string;
  description: string;
  query: ListingQuery;
  page: number;
  image?: string | null;
}): Metadata {
  const filtered = hasListingFilters(query);
  const canonical = !filtered && page > 1 ? `${path}?page=${page}` : path;
  const pagedTitle = page > 1 ? `${title} — Page ${page}` : title;

  return {
    title: pagedTitle,
    description,
    alternates: { canonical },
    robots: filtered ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      title: `${pagedTitle} | ${BRAND_NAME}`,
      description,
      url: canonical,
      ...(image ? { images: [{ url: image, alt: title }] } : {}),
    },
  };
}
