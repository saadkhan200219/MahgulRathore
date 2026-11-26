import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { routes } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { JsonLd } from "@/components/seo/JsonLd";
import { BRAND_NAME, SITE_NAME, absoluteUrl, breadcrumbJsonLd, siteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  // Absolute: the template would repeat the brand ("About Mahgul Rathore | Mahgul Rathore").
  title: { absolute: `About ${BRAND_NAME} | ${SITE_NAME}` },
  description:
    "Mahgul Rathore (MahgulRathore) is a clothing label built around restraint — refined hoodies and sweatshirts, designed in-house in small runs.",
  alternates: { canonical: "/about" },
  openGraph: { url: "/about", type: "website" },
};

const aboutJsonLd = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  "@id": absoluteUrl("/about#webpage"),
  url: absoluteUrl("/about"),
  name: `About ${BRAND_NAME}`,
  about: { "@id": `${siteUrl()}/#organization` },
  isPartOf: { "@id": `${siteUrl()}/#website` },
};

export default function AboutPage() {
  return (
    <div>
      <JsonLd
        data={[
          aboutJsonLd,
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "About", path: "/about" },
          ]),
        ]}
      />
      {/* Opening */}
      <section className="grid grid-cols-1 md:min-h-[80vh] md:grid-cols-2">
        <div className="flex flex-col justify-center px-5 py-20 md:px-16 lg:px-24">
          <p className="mb-5 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase animate-fade-up">About Us</p>
          <h1 className="font-heading text-6xl leading-[0.95] font-medium md:text-7xl animate-fade-up [animation-delay:120ms]">
            About {BRAND_NAME}
          </h1>
          <div className="mt-8 h-px w-16 bg-accent animate-fade-in [animation-delay:300ms]" />
          <p className="mt-8 max-w-md text-lg leading-relaxed text-text-muted animate-fade-up [animation-delay:240ms]">
            {BRAND_NAME} ({SITE_NAME}) is a direct-to-consumer clothing label built around one idea: restraint.
          </p>
        </div>
        <div className="relative min-h-[60vh] overflow-hidden bg-bg-muted">
          <Image src="/brand-story-v2.jpg" alt="Mahgul Rathore — brand story" fill priority sizes="(min-width: 768px) 50vw, 100vw" className="object-cover animate-kenburns" />
        </div>
      </section>

      {/* Story */}
      <section className="mx-auto grid max-w-[var(--container-max)] grid-cols-1 items-center gap-12 px-5 py-24 md:grid-cols-12 md:gap-16 md:px-8 md:py-32">
        <Reveal className="md:col-span-5">
          <div className="relative aspect-[3/4] overflow-hidden bg-bg-muted">
            <Image src="/stories/details.jpg" alt="Construction details" fill sizes="(min-width: 768px) 40vw, 100vw" className="object-cover" />
          </div>
        </Reveal>
        <Reveal className="md:col-span-6 md:col-start-7" delay={120}>
          <p className="mb-3 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase">Our Approach</p>
          <h2 className="font-heading text-4xl leading-tight md:text-5xl">Black, white, and a single accent.</h2>
          <div className="mt-8 flex flex-col gap-5 leading-relaxed text-text-muted">
            <p>
              Every piece starts in black and white, with a single deliberate accent — a deep burgundy drawn from the rose in
              our mark — used sparingly, never as decoration for its own sake.
            </p>
            <p>
              We design in small runs, favor considered construction over trend cycles, and would rather ship fewer pieces done
              well than chase every season.
            </p>
          </div>
        </Reveal>
      </section>

      {/* Pull quote */}
      <section className="bg-bg-inverse px-5 py-28 text-center text-white md:py-36">
        <Reveal>
          <p className="mx-auto max-w-3xl font-heading text-4xl leading-tight italic md:text-6xl">
            Fewer pieces, done well.
          </p>
          <div className="mx-auto mt-10 h-px w-16 bg-accent-light" />
        </Reveal>
      </section>

      {/* Imagery */}
      <section className="mx-auto grid max-w-[var(--container-max)] grid-cols-2 gap-4 px-5 py-24 md:grid-cols-3 md:gap-6 md:px-8">
        {["/stories/basics.jpg", "/stories/layers.jpg", "/stories/street.jpg"].map((src, i) => (
          <Reveal key={src} delay={i * 100} className={i === 2 ? "col-span-2 md:col-span-1" : undefined}>
            <div className="group relative aspect-[3/4] overflow-hidden bg-bg-muted">
              <Image
                src={src}
                alt=""
                fill
                sizes="(min-width: 768px) 33vw, 50vw"
                className="object-cover transition-transform duration-1000 ease-out-expo group-hover:scale-105"
              />
            </div>
          </Reveal>
        ))}
      </section>

      {/* Next */}
      <section className="mx-auto max-w-2xl px-5 pb-24 text-center md:pb-32">
        <Reveal>
          <h2 className="font-heading text-4xl md:text-5xl">Get in touch</h2>
          <p className="mt-4 text-text-muted">Questions about a piece, an order, or working with us — we&apos;d love to hear from you.</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Button variant="default" size="xl" render={<Link href={routes.contact} />}>
              Contact Us
            </Button>
            <Button variant="outline-strong" size="xl" render={<Link href={routes.stories} />}>
              Read Our Stories
            </Button>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
