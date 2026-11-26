import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { NewsletterSignup } from "@/components/store/NewsletterSignup";
import { chapters, moodBoard } from "@/lib/stories";

export const metadata: Metadata = {
  title: "Stories", // root layout's template appends " | Mahgul Rathore"
  description: "Notes on design, everyday clothes, and the details we care about.",
};

export default function StoriesPage() {
  return (
    <>
      {/* Hero — text panel beside a tall editorial photo (stacks on mobile) */}
      <section className="grid min-h-[85vh] grid-cols-1 md:grid-cols-2">
        <div className="order-2 flex flex-col justify-center bg-bg-inverse px-8 py-20 text-white md:order-1 md:px-16 lg:px-24">
          <p className="mb-6 text-sm font-semibold tracking-[0.25em] text-white/60">THE JOURNAL</p>
          <h1 className="mb-6 font-heading text-7xl leading-none md:text-8xl">Stories</h1>
          <div className="mb-8 h-px w-16 bg-accent-light" />
          <p className="mb-10 max-w-md text-lg leading-relaxed text-[var(--color-text-subtle)]">
            Notes on design, everyday clothes, and the small details we care about.
          </p>
          <div className="flex flex-wrap gap-4">
            <a
              href="#chapters"
              className="bg-accent px-8 py-3.5 text-sm tracking-wider text-white no-underline transition-colors hover:bg-accent-light"
            >
              READ THE STORIES
            </a>
            <Link
              href="/products"
              className="border border-white/40 px-8 py-3.5 text-sm tracking-wider text-white no-underline transition-colors hover:bg-white hover:text-[var(--color-bg-inverse)]"
            >
              SHOP THE COLLECTION
            </Link>
          </div>
        </div>

        <div className="relative order-1 min-h-[60vh] bg-bg-muted md:order-2">
          <Image
            src="/stories/hero.jpg"
            alt="A man in a black leather jacket leaning against a stone wall, in black and white"
            fill
            priority
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover object-top"
          />
        </div>
      </section>

      {/* Intro */}
      <section className="mx-auto max-w-3xl px-8 py-24 text-center">
        <p className="font-heading text-2xl leading-relaxed md:text-4xl md:leading-snug">
          Clothes are never just clothes. They are the small decisions we make every morning —
          and we think those decisions deserve to be made well.
        </p>
      </section>

      {/* Chapters */}
      <section id="chapters" className="mx-auto max-w-[var(--container-max)] scroll-mt-24 px-8 pb-12">
        <div className="flex flex-col gap-24 md:gap-32">
          {chapters.map((chapter, index) => {
            const reversed = index % 2 === 1;
            return (
              <article
                key={chapter.number}
                className="grid grid-cols-1 items-center gap-10 md:grid-cols-2 md:gap-20"
              >
                <div className={reversed ? "md:order-2" : ""}>
                  <div
                    className={`relative w-full overflow-hidden bg-bg-muted ${
                      chapter.orientation === "landscape" ? "aspect-[3/2]" : "aspect-[4/5]"
                    }`}
                  >
                    <Image
                      src={chapter.image}
                      alt={chapter.alt}
                      fill
                      sizes="(min-width: 768px) 50vw, 100vw"
                      className={`object-cover transition-transform duration-700 hover:scale-105 ${
                        chapter.focus === "top" ? "object-top" : "object-center"
                      }`}
                    />
                  </div>
                </div>

                <div className={reversed ? "md:order-1" : ""}>
                  <p className="mb-2 font-heading text-7xl leading-none text-[var(--color-border-strong)] md:text-8xl">
                    {chapter.number}
                  </p>
                  <p className="mb-3 text-sm font-semibold tracking-[0.2em] text-accent">
                    {chapter.eyebrow}
                  </p>
                  <h2 className="mb-6 font-heading text-4xl md:text-5xl">{chapter.title}</h2>
                  <div className="flex max-w-md flex-col gap-4">
                    {chapter.body.map((paragraph) => (
                      <p key={paragraph} className="leading-relaxed text-text-muted">
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Pull quote */}
      <section className="mt-24 bg-bg-inverse px-8 py-28 text-center text-white">
        <p className="mx-auto max-w-3xl font-heading text-4xl leading-tight md:text-6xl">
          Say less.
          <br />
          Mean more.
        </p>
        <div className="mx-auto mt-10 h-px w-16 bg-accent-light" />
      </section>

      {/* Mood board */}
      <section className="mx-auto max-w-[var(--container-max)] px-8 py-24">
        <div className="mb-12 text-center">
          <p className="mb-3 text-sm font-semibold tracking-[0.2em] text-accent">INSPIRATION</p>
          <h2 className="font-heading text-4xl md:text-5xl">The Mood</h2>
        </div>

        <div className="columns-2 gap-4 md:columns-3 md:gap-6">
          {moodBoard.map((image) => (
            <div key={image.src} className="mb-4 break-inside-avoid overflow-hidden bg-bg-muted md:mb-6">
              <Image
                src={image.src}
                alt={image.alt}
                width={image.width}
                height={image.height}
                sizes="(min-width: 768px) 33vw, 50vw"
                className="h-auto w-full transition-transform duration-700 hover:scale-105"
              />
            </div>
          ))}
        </div>

        <p className="mt-10 text-center text-xs text-text-muted">
          Mood photography from Pexels contributors, shown for inspiration. These images do not
          show MahgulRathore pieces.
        </p>
      </section>

      {/* Closing call to action */}
      <section className="border-t border-border px-8 py-24 text-center">
        <h2 className="mb-4 font-heading text-4xl md:text-5xl">See the pieces</h2>
        <p className="mx-auto mb-10 max-w-md text-text-muted">
          Every story here starts with something you can actually wear.
        </p>
        <Link
          href="/products"
          className="inline-block bg-primary px-10 py-4 text-sm tracking-wider text-white no-underline transition-colors hover:bg-primary-hover"
        >
          SHOP THE COLLECTION
        </Link>
      </section>

      <NewsletterSignup />
    </>
  );
}
