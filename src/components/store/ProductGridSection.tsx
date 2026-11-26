import type { Product } from "@/lib/types/product";
import { ProductCard } from "@/components/store/ProductCard";
import { SectionHeading } from "@/components/store/SectionHeading";
import { Reveal } from "@/components/ui/reveal";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface ProductGridSectionProps {
  title: string;
  eyebrow?: string;
  products: Product[];
  viewAllHref?: string;
  viewAllLabel?: string;
}

export function ProductGridSection({
  title,
  eyebrow,
  products,
  viewAllHref,
  viewAllLabel = "View All",
}: ProductGridSectionProps) {
  if (products.length === 0) return null;

  return (
    <section className="mx-auto max-w-[var(--container-max)] px-5 py-20 md:px-8 md:py-28">
      <Reveal>
        <SectionHeading
          eyebrow={eyebrow}
          title={title}
          action={viewAllHref ? { href: viewAllHref, label: viewAllLabel } : undefined}
        />
      </Reveal>

      <div className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
        {products.map((p, i) => (
          // Stagger within a row (4 per row on desktop) so cards cascade in rather than pop.
          <Reveal key={p.id} delay={(i % 4) * 90}>
            <ProductCard product={p} />
          </Reveal>
        ))}
      </div>

      {viewAllHref && (
        <div className="mt-16 flex justify-center">
          <Button variant="outline-strong" size="xl" render={<Link href={viewAllHref} />}>
            {viewAllLabel}
          </Button>
        </div>
      )}
    </section>
  );
}
