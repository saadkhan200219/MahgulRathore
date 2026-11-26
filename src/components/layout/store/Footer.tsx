import Link from "next/link";
import Image from "next/image";
import { MailIcon } from "lucide-react";
import { InstagramGlyph, FacebookGlyph, YoutubeGlyph } from "@/components/icons/social-icons";
import { categoryHref, routes, type NavCategory } from "@/lib/navigation";

// TODO: replace "#" with the real profile URLs once the client provides them.
const socials = [
  { label: "Instagram", href: "#", icon: InstagramGlyph },
  { label: "Facebook", href: "#", icon: FacebookGlyph },
  { label: "YouTube", href: "#", icon: YoutubeGlyph },
];

const helpLinks = [
  { href: routes.contact, label: "Contact Us" },
  { href: routes.faq, label: "FAQ" },
  { href: routes.sizeGuide, label: "Size Guide" },
];

const brandLinks = [
  { href: routes.about, label: "About" },
  { href: routes.stories, label: "Stories" },
];

const accountLinks = [
  { href: routes.profile, label: "My Account" },
  { href: routes.orders, label: "My Orders" },
  { href: routes.addresses, label: "My Addresses" },
  { href: routes.cart, label: "Bag" },
];

function FooterColumn({ title, links }: { title: string; links: { href: string; label: string }[] }) {
  return (
    <div>
      <p className="mb-4 text-[11px] font-semibold tracking-[0.22em] text-[var(--color-text-inverse)] uppercase">{title}</p>
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {links.map((link) => (
          <li key={link.href + link.label}>
            <Link
              href={link.href}
              className="link-underline text-sm text-text-subtle no-underline transition-colors duration-300 hover:text-[var(--color-text-inverse)]"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer({ categories = [] }: { categories?: NavCategory[] }) {
  const shopLinks = [
    { href: routes.shop, label: "Shop All" },
    { href: routes.newArrivals, label: "New Arrivals" },
    ...categories.slice(0, 5).map((c) => ({ href: categoryHref(c), label: c.name })),
  ];

  return (
    <footer className="bg-bg-inverse text-[var(--color-text-inverse)]">
      <div className="mx-auto max-w-[var(--container-max)] px-5 pt-14 pb-8 md:px-8 md:pt-16">
        {/* Brand block + four link columns on one row (lg); brand on top, links 2×2 below on mobile. */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-4 lg:grid-cols-12">
          <div className="col-span-2 sm:col-span-4 lg:col-span-4">
            <Link href="/" className="inline-flex items-center gap-3 no-underline">
              <Image src="/logo-tight-crop.png" alt="" width={36} height={36} className="rounded-full" />
              <span className="font-heading text-2xl leading-none text-[var(--color-text-inverse)]">MahgulRathore</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-text-subtle">
              Hoodies and sweatshirts designed with intention — refined everyday pieces, cut to last and
              made to be worn.
            </p>
            <div className="mt-6 flex gap-2.5">
              {socials.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  aria-label={social.label}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex size-9 items-center justify-center rounded-full border border-white/20 text-[var(--color-text-inverse)] no-underline transition-all duration-300 hover:-translate-y-0.5 hover:border-accent hover:bg-accent"
                >
                  <social.icon className="size-3.5" />
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2 lg:col-start-6">
            <FooterColumn title="Shop" links={shopLinks} />
          </div>
          <div className="lg:col-span-2">
            <FooterColumn title="Help" links={helpLinks} />
          </div>
          <div className="lg:col-span-2">
            <FooterColumn title="The Brand" links={brandLinks} />
          </div>
          <div className="lg:col-span-2">
            <FooterColumn title="Account" links={accountLinks} />
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs tracking-wide text-text-subtle">
            © {new Date().getFullYear()} MAHGUL LLC. All rights reserved.
          </p>
          <a
            href="mailto:Mahgulrathore@MahgulRathore.com"
            className="flex items-center gap-2 text-xs tracking-wide text-text-subtle no-underline transition-colors hover:text-[var(--color-text-inverse)]"
          >
            <MailIcon className="size-3.5" />
            Mahgulrathore@MahgulRathore.com
          </a>
        </div>
      </div>
    </footer>
  );
}
