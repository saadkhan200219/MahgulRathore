import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The storefront's one section-title pattern: small uppercase eyebrow, large serif title, optional
 * "view all" link. Using it everywhere is what makes separate sections read as one brand.
 */
export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  align = "between",
  as: Tag = "h2",
  className,
  inverse = false,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: { href: string; label: string };
  align?: "between" | "center";
  as?: "h1" | "h2";
  className?: string;
  inverse?: boolean;
}) {
  const centered = align === "center";

  return (
    <div
      className={cn(
        "mb-10 flex flex-col gap-5 md:mb-14",
        centered ? "items-center text-center" : "md:flex-row md:items-end md:justify-between",
        className
      )}
    >
      <div className={cn("max-w-2xl", centered && "mx-auto")}>
        {eyebrow && (
          <p className={cn("mb-3 text-[11px] font-semibold tracking-[0.28em] uppercase", inverse ? "text-text-subtle" : "text-accent")}>
            {eyebrow}
          </p>
        )}
        <Tag
          className={cn(
            "font-heading text-4xl leading-[1.05] font-medium tracking-[-0.01em] md:text-5xl",
            inverse ? "text-white" : "text-[var(--color-text)]"
          )}
        >
          {title}
        </Tag>
        {description && (
          <p className={cn("mt-4 leading-relaxed", inverse ? "text-text-subtle" : "text-text-muted")}>{description}</p>
        )}
      </div>

      {action && (
        <Link
          href={action.href}
          className={cn(
            "group inline-flex shrink-0 items-center gap-2 text-xs font-semibold tracking-[0.18em] uppercase no-underline",
            inverse ? "text-white" : "text-[var(--color-text)]"
          )}
        >
          <span className="link-underline pb-1">{action.label}</span>
          <ArrowRightIcon className="size-4 transition-transform duration-300 ease-out-expo group-hover:translate-x-1" />
        </Link>
      )}
    </div>
  );
}
