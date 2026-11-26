import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { BRAND_NAME, DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_NAME, siteUrl, siteVerification } from "@/lib/seo";

// The brand fonts named in src/styles/theme.css. Their CSS variables are consumed there by
// --font-heading / --font-body; the classes go on <html> so :root can resolve them.
// Cormorant Garamond isn't a variable font, so next/font needs the weights listed explicitly.
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  // Every relative URL in page metadata (canonical, OpenGraph images) resolves against this —
  // SITE_URL is the same variable checkout uses for Stripe redirects.
  metadataBase: new URL(siteUrl()),
  title: {
    // Both spellings in the home title: "Mahgul Rathore" (how people search) and the one-word
    // wordmark. See BRAND_NAME in src/lib/seo.ts for why the spaced form matters.
    default: `${BRAND_NAME} — Hoodies & Sweatshirts | Official ${SITE_NAME} Store`,
    // Pages set just their own name ("Stories") and get "Stories | Mahgul Rathore".
    template: `%s | ${BRAND_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: BRAND_NAME, url: siteUrl() }],
  creator: BRAND_NAME,
  publisher: BRAND_NAME,
  formatDetection: { telephone: false, email: false, address: false },
  verification: siteVerification(),
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    images: [{ ...DEFAULT_OG_IMAGE, alt: `${BRAND_NAME} — hoodies and sweatshirts` }],
  },
  twitter: {
    card: "summary_large_image",
    images: [DEFAULT_OG_IMAGE.url],
  },
  icons: {
    icon: [
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
    shortcut: "/favicon.ico",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a", // brand black (--color-bg-inverse) — tints the mobile browser chrome
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${cormorant.variable} ${inter.variable}`}>
      <body className="antialiased">
        {/* Restores the login session in the background after a reload. Never blocks rendering. */}
        <AuthProvider>{children}</AuthProvider>
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
