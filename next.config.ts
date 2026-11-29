import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @easypost/api pulls in superagent -> formidable, which loads its plugins via
  // require(path.join(__dirname, "plugins", `${name}.js`)) — a dynamic require Turbopack can't
  // statically resolve into the bundle. Excluding it from bundling makes Next call Node's own
  // require() for it at runtime instead, which resolves that pattern fine (it's only ever used
  // server-side — API routes / webhooks — never in client code, so this is safe).
  serverExternalPackages: ["@easypost/api"],
  // Don't advertise the framework in an X-Powered-By header.
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // The site is HTTPS-only: browsers remember that for a year and never try plain http.
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          // No other site may embed these pages in a frame (stops clickjacking).
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
    ];
  },
  images: {
    // Optimizer ON: serves resized AVIF/WebP per device instead of full 2000px originals — the
    // biggest single Core Web Vitals win for an image-heavy store. It was switched off earlier
    // while uploaded images were 400ing; the real cause (public/ only being served as of the last
    // build) was fixed by the /uploads rewrite below, which the optimizer's internal fetch uses.
    // Rollback if uploaded images ever break: put back `unoptimized: true` here and rebuild.
    //
    // Deliberately NO `localPatterns`: setting it would block every local path not listed
    // (logo, hero slides, brand-story, stories images).
    formats: ["image/avif", "image/webp"],
  },
  async rewrites() {
    return [
      {
        // Every existing product already has image URLs stored as
        // /uploads/products/<file> — this keeps that URL shape working by
        // transparently routing it to the dynamic file-serving route instead
        // of Next's static `public/` handling, which only serves files that
        // existed at the last `pnpm build` (not ones uploaded at runtime).
        source: "/uploads/products/:filename",
        destination: "/api/files/products/:filename",
      },
    ];
  },
};

export default nextConfig;
