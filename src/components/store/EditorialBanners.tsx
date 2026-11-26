import Link from "next/link";
import Image from "next/image";
import { ArrowRightIcon } from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import { routes } from "@/lib/navigation";

// Two large editorial tiles. Copy is brand-only (no product, price or policy claims) since the
// imagery is campaign/mood photography, not specific products.
const banners = [
  {
    image: "/hero/slide-2.jpg",
    alt: "New season campaign",
    eyebrow: "Just Landed",
    title: "New Arrivals",
    cta: "Shop Now",
    href: routes.newArrivals,
  },
  {
    image: "/stories/hero.jpg",
    alt: "From the MahgulRathore journal",
    eyebrow: "The Journal",
    title: "Stories",
    cta: "Read More",
    href: routes.stories,
  },
];

export function EditorialBanners() {
  return (
    <section className="mx-auto max-w-[var(--container-max)] px-5 md:px-8">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
        {banners.map((banner, i) => (
          <Reveal key={banner.title} delay={i * 120}>
            <Link href={banner.href} className="group relative block aspect-[4/5] overflow-hidden bg-bg-inverse no-underline md:aspect-[5/6]">
              <Image
                src={banner.image}
                alt={banner.alt}
                fill
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover opacity-90 transition-transform duration-[1600ms] ease-out-expo group-hover:scale-[1.06]"
              />
              <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-8 text-white md:p-12">
                <p className="text-[11px] font-semibold tracking-[0.3em] text-white/75 uppercase">{banner.eyebrow}</p>
                <h3 className="mt-3 font-heading text-5xl leading-none font-medium md:text-6xl">{banner.title}</h3>
                <span className="mt-6 inline-flex items-center gap-2 text-xs font-semibold tracking-[0.2em] uppercase">
                  <span className="link-underline pb-1 [background-size:100%_1px] group-hover:[background-size:0%_1px]">{banner.cta}</span>
                  <ArrowRightIcon className="size-4 transition-transform duration-300 ease-out-expo group-hover:translate-x-1.5" />
                </span>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
