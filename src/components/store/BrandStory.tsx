import Link from "next/link";
import { ParallaxImage } from "@/components/ui/parallax-image";
import { Reveal } from "@/components/ui/reveal";
import { Button } from "@/components/ui/button";
import { routes } from "@/lib/navigation";

export function BrandStory() {
  return (
    <section className="bg-bg-subtle">
      <div className="mx-auto grid max-w-[var(--container-max)] grid-cols-1 items-center gap-12 px-5 py-20 md:grid-cols-12 md:gap-16 md:px-8 md:py-28">
        <div className="relative order-2 aspect-[4/5] w-full overflow-hidden bg-bg-muted md:order-1 md:col-span-6">
          <ParallaxImage
            src="/brand-story-v2.jpg"
            alt="Mahgul Rathore — the people and craft behind the brand"
            sizes="(max-width: 768px) 100vw, 50vw"
            strength={0.06}
          />
        </div>

        <Reveal className="order-1 md:order-2 md:col-span-5 md:col-start-8">
          <p className="mb-4 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase">Our Story</p>
          <h2 className="font-heading text-4xl leading-[1.05] font-medium md:text-6xl">Restraint, by Design</h2>
          <p className="mt-8 leading-relaxed text-text-muted">
            Mahgul Rathore started with one idea: say less, mean more. Every piece begins in black and
            white, with a single deliberate accent — a deep burgundy drawn from the rose in our mark —
            used sparingly, never as decoration for its own sake.
          </p>
          <p className="mt-4 leading-relaxed text-text-muted">
            We design in small runs and favor considered construction over trend cycles. Fewer
            pieces, done well, always.
          </p>
          <blockquote className="mt-10 border-l-2 border-accent pl-6 font-heading text-2xl leading-snug italic md:text-3xl">
            &ldquo;Fewer pieces, done well.&rdquo;
          </blockquote>
          <Button variant="outline-strong" size="xl" className="mt-10" render={<Link href={routes.about} />}>
            Discover Our Story
          </Button>
        </Reveal>
      </div>
    </section>
  );
}
