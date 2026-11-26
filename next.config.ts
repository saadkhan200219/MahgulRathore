import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @easypost/api pulls in superagent -> formidable, which loads its plugins via
  // require(path.join(__dirname, "plugins", `${name}.js`)) — a dynamic require Turbopack can't
  // statically resolve into the bundle. Excluding it from bundling makes Next call Node's own
  // require() for it at runtime instead, which resolves that pattern fine (it's only ever used
  // server-side — API routes / webhooks — never in client code, so this is safe).
  serverExternalPackages: ["@easypost/api"],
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
