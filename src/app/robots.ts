import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

/**
 * /robots.txt
 *
 * Only /admin and /api are blocked from crawling. Cart, checkout, login and account pages are
 * deliberately NOT listed here: they carry a `noindex` meta tag instead, and a crawler can only
 * see that tag on a page it's allowed to fetch — blocking them here would hide the noindex and
 * could leave the bare URLs indexed. /_next/ is never blocked (Google needs the CSS/JS to render).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
