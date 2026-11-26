import { ShoppingBagIcon, CheckIcon } from "lucide-react";
import { ShieldCheckGlyph, SparkleGlyph } from "@/components/icons/misc-icons";
import { cn } from "@/lib/utils";

// Brand highlights only — no shipping, returns or other policy promises here.
// Those are the client's decision and are not published on the site yet.
const props = [
  {
    icon: ShoppingBagIcon,
    title: "Hoodies & Sweatshirts",
    description: "Everyday pieces, ready to wear",
  },
  {
    icon: SparkleGlyph,
    title: "Original Designs",
    description: "Designed in-house",
  },
  {
    icon: ShieldCheckGlyph,
    title: "Secure Checkout",
    description: "Your information stays protected",
  },
  {
    icon: CheckIcon,
    title: "Considered Quality",
    description: "Built to last",
  },
];

export function ValueProps() {
  return (
    <section className="border-b border-border bg-[var(--color-bg)]">
      <div className="mx-auto grid max-w-[var(--container-max)] grid-cols-2 md:grid-cols-4 md:divide-x md:divide-border">
        {props.map((prop, i) => (
          <div
            key={prop.title}
            // Mobile is a 2x2 grid with a cross of hairlines; desktop is one row split by dividers.
            className={cn(
              "group flex flex-col items-center gap-4 border-border px-4 py-10 text-center md:py-12",
              // Kept on desktop too: it doubles as the divider after items 1 and 3. (Overriding it
              // with md:border-r-0 would beat divide-x's low-specificity rule and drop dividers.)
              i % 2 === 0 && "border-r",
              i < 2 && "border-b md:border-b-0"
            )}
          >
            <span className="flex size-12 items-center justify-center rounded-full border border-border text-accent transition-all duration-500 ease-out-expo group-hover:-translate-y-1 group-hover:border-accent">
              <prop.icon className="size-5" strokeWidth={1.5} />
            </span>
            <div>
              <p className="text-[11px] font-semibold tracking-[0.22em] uppercase">{prop.title}</p>
              <p className="mt-1.5 text-sm text-text-muted">{prop.description}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
