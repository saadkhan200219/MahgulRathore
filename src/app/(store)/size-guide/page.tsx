import type { Metadata } from "next";
import Link from "next/link";
import { routes } from "@/lib/navigation";
import { SizeGuideTable, type SizeRow } from "@/components/store/SizeGuideTable";

export const metadata: Metadata = {
  title: "Size Guide",
  description:
    "Find your Mahgul Rathore size — the oversized hoodies and sweatshirts size chart with chest, shoulder, sleeve and length measurements in inches and centimetres.",
  alternates: { canonical: "/size-guide" },
};

const CHART_TITLE = "Oversized Hoodies and Sweatshirts Size Chart";

// Measurements in inches, exactly as supplied by the client.
const rows: SizeRow[] = [
  { size: "Small / Medium", chest: 24, shoulder: 26, sleeves: 25, length: 28 },
  { size: "Large / XLarge", chest: 25, shoulder: 27, sleeves: 26, length: 29 },
];

const HOW_TO_USE = [
  { title: "Chest", text: "The chest measurement of the garment, across the body." },
  { title: "Shoulder", text: "The shoulder measurement of the garment." },
  { title: "Sleeves", text: "The sleeve length of the garment." },
  { title: "Length", text: "The length of the garment, from top to bottom." },
];

export default function SizeGuidePage() {
  return (
    <div className="mx-auto max-w-[var(--container-max)] px-5 pt-14 pb-24 md:px-8 md:pt-20">
      <header className="max-w-2xl">
        <p className="mb-3 text-[11px] font-semibold tracking-[0.28em] text-accent uppercase">Fit</p>
        <h1 className="font-heading text-6xl leading-[0.95] font-medium md:text-7xl">Size Guide</h1>
        <p className="mt-6 text-lg leading-relaxed text-text-muted">
          {CHART_TITLE}. These are garment measurements — for the closest fit, compare them with a hoodie or sweatshirt you
          already own. If you fall between two sizes, we recommend sizing up for a more relaxed fit.
        </p>
      </header>

      <div className="mt-14 grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-16">
        <section className="lg:col-span-8">
          <SizeGuideTable rows={rows} title={CHART_TITLE} />
        </section>

        <aside className="lg:col-span-4">
          <h2 className="font-heading text-3xl">Reading the chart</h2>
          <ol className="m-0 mt-8 flex list-none flex-col gap-6 p-0">
            {HOW_TO_USE.map((step, i) => (
              <li key={step.title} className="flex gap-5">
                <span className="font-heading text-3xl leading-none text-accent">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <p className="text-[11px] font-semibold tracking-[0.2em] uppercase">{step.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-text-muted">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-10 border-t border-border pt-6 text-sm text-text-muted">
            Still unsure?{" "}
            <Link href={routes.contact} className="text-[var(--color-text)] underline underline-offset-4">
              Ask us
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}
