import Link from "next/link";
import { SearchIcon } from "lucide-react";
import { routes } from "@/lib/navigation";
import { Button } from "@/components/ui/button";

// Branded 404, rendered inside the store shell (header/footer). Used by notFound() anywhere under
// (store) — missing products/categories, /shipping-returns — and by the [...missing] catch-all
// for unmatched URLs. Next adds the noindex meta tag automatically for 404 responses.
export default function StoreNotFound() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center px-5 py-24 text-center md:py-36">
      <p className="font-heading text-[7rem] leading-none text-[var(--color-border-strong)] md:text-[10rem] animate-fade-in">404</p>
      <p className="mt-2 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase">Page Not Found</p>
      <h1 className="mt-4 font-heading text-4xl leading-tight font-medium md:text-5xl animate-fade-up">
        We couldn&apos;t find that page
      </h1>
      <p className="mt-4 max-w-md text-text-muted">
        The link may be broken, or the page may have moved. Try a search, or continue browsing below.
      </p>

      {/* Plain GET form — works without JavaScript. */}
      <form action={routes.shop} method="get" role="search" className="mt-10 flex w-full max-w-md border border-border-strong focus-within:border-primary">
        <label htmlFor="notfound-search" className="sr-only">
          Search products
        </label>
        <input
          id="notfound-search"
          name="search"
          type="search"
          placeholder="Search products"
          className="h-12 min-w-0 flex-1 border-none bg-transparent px-4 text-sm text-[var(--color-text)] outline-none placeholder:text-text-muted"
        />
        <button
          type="submit"
          aria-label="Search"
          className="flex w-12 cursor-pointer items-center justify-center border-none bg-primary text-white transition-colors hover:bg-primary-hover"
        >
          <SearchIcon className="size-4" />
        </button>
      </form>

      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Button variant="default" size="xl" render={<Link href={routes.newArrivals} />}>
          Shop New Arrivals
        </Button>
        <Button variant="outline-strong" size="xl" render={<Link href={routes.home} />}>
          Back to Home
        </Button>
      </div>
    </div>
  );
}
