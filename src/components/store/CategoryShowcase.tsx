"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDownIcon } from "lucide-react";
import { SectionHeading } from "@/components/store/SectionHeading";
import { categoryHref, routes } from "@/lib/navigation";

interface SubCategory {
  id: string;
  name: string;
  slug: string;
}

interface CategoryEntry {
  id: string;
  name: string;
  slug: string;
  imageUrl?: string | null;
  children: SubCategory[];
}

interface CategoryShowcaseProps {
  categories: CategoryEntry[];
}

export function CategoryShowcase({ categories }: CategoryShowcaseProps) {
  // Only one card's dropdown open at a time — keeps the row calm instead of cluttered.
  const [openId, setOpenId] = useState<string | null>(null);

  if (categories.length === 0) return null;

  return (
    <section className="mx-auto max-w-[var(--container-max)] px-5 py-20 md:px-8 md:py-28">
      <SectionHeading
        eyebrow="Browse"
        title="Shop by Category"
        align="center"
        action={{ href: routes.shop, label: "View All Products" }}
      />

      <div className="flex flex-wrap justify-center gap-x-6 gap-y-10">
        {categories.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
            isOpen={openId === category.id}
            onToggle={() => setOpenId((current) => (current === category.id ? null : category.id))}
            onClose={() => setOpenId((current) => (current === category.id ? null : current))}
          />
        ))}
      </div>
    </section>
  );
}

function CategoryCard({
  category,
  isOpen,
  onToggle,
  onClose,
}: {
  category: CategoryEntry;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const hasSubcategories = category.children.length > 0;

  // Close on an outside click or Escape — standard dropdown manners.
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) onClose();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <div ref={containerRef} className="relative w-[136px] shrink-0 sm:w-[152px]">
      <Link
        href={categoryHref(category)}
        className="group block overflow-hidden rounded-xl no-underline"
      >
        <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-bg-muted ring-1 ring-border transition-shadow duration-200 group-hover:shadow-md">
          {category.imageUrl && (
            <Image
              src={category.imageUrl}
              alt={category.name}
              fill
              sizes="152px"
              // imageUrl is free text in admin — an external URL would fail the optimizer's
              // host check, so only optimize local paths.
              unoptimized={!category.imageUrl.startsWith("/")}
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          )}
          <div className="absolute inset-0 bg-black/0 transition-colors duration-200 group-hover:bg-black/5" />
        </div>
      </Link>

      <div className="mt-2.5 flex items-center justify-between gap-1">
        <Link
          href={categoryHref(category)}
          className="min-w-0 truncate text-sm font-semibold no-underline hover:text-accent"
        >
          {category.name}
        </Link>
        {hasSubcategories && (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={isOpen}
            aria-label={`${category.name} subcategories`}
            className={`flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-text-muted transition-colors hover:bg-bg-subtle hover:text-primary ${
              isOpen ? "bg-bg-subtle text-primary" : ""
            }`}
          >
            <ChevronDownIcon
              className={`size-4 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
            />
          </button>
        )}
      </div>

      {hasSubcategories && isOpen && (
        <div
          data-open
          className="absolute left-0 right-0 top-full z-[var(--z-dropdown)] mt-2 overflow-hidden rounded-lg border border-border bg-[var(--color-bg)] py-1.5 shadow-lg data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95"
        >
          <Link
            href={categoryHref(category)}
            onClick={onClose}
            className="block px-3.5 py-2 text-sm font-semibold no-underline hover:bg-bg-subtle hover:text-accent"
          >
            All {category.name}
          </Link>
          <div className="mx-3.5 my-1 h-px bg-border" />
          {category.children.map((sub) => (
            <Link
              key={sub.id}
              href={categoryHref(sub)}
              onClick={onClose}
              className="block truncate px-3.5 py-2 text-sm no-underline text-text-muted hover:bg-bg-subtle hover:text-accent"
            >
              {sub.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
