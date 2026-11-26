"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ChevronDownIcon,
  LogOutIcon,
  MapPinIcon,
  MenuIcon,
  PackageIcon,
  SearchIcon,
  ShoppingBagIcon,
  UserIcon,
  ArrowRightIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "@/store/authStore";
import { useCartStore } from "@/store/cartStore";
import { useUiStore } from "@/store/uiStore";
import { apiClient } from "@/lib/api/client";
import { useHasHydrated } from "@/lib/use-has-hydrated";
import { categoryHref, routes, type NavCategory } from "@/lib/navigation";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

// Brand-only messages. Never put shipping/returns/policy promises here — the client hasn't
// decided those (see project memory).
const ANNOUNCEMENTS = ["New season — hoodies & sweatshirts, designed in-house", "Made with intention. Made to be worn."];

const secondaryLinks = [
  { href: routes.newArrivals, label: "New Arrivals" },
  { href: routes.stories, label: "Stories" },
  { href: routes.about, label: "About" },
  { href: routes.contact, label: "Contact" },
];

const navItemClass =
  "link-underline py-1 text-[11px] font-medium tracking-[0.22em] text-[var(--color-text-inverse)] uppercase no-underline";

function AnnouncementBar() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setIndex((i) => (i + 1) % ANNOUNCEMENTS.length), 5000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="bg-accent text-white">
      <div className="relative mx-auto flex h-9 max-w-[var(--container-max)] items-center justify-center overflow-hidden px-4">
        {ANNOUNCEMENTS.map((message, i) => (
          <p
            key={message}
            aria-hidden={i !== index}
            className={cn(
              "absolute inset-x-4 text-center text-[11px] tracking-[0.18em] uppercase transition-all duration-700 ease-out-expo",
              i === index ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
            )}
          >
            {message}
          </p>
        ))}
      </div>
    </div>
  );
}

function MegaMenu({
  categories,
  onNavigate,
  onMouseEnter,
  onMouseLeave,
}: {
  categories: NavCategory[];
  onNavigate: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}) {
  const feature = categories.find((c) => c.imageUrl);
  const featureImage = feature?.imageUrl ?? "/hero/slide-2.jpg";

  return (
    <div
      id="mega-menu"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="absolute inset-x-0 top-full hidden border-t border-white/10 bg-[var(--color-bg)] text-[var(--color-text)] shadow-[var(--shadow-lg)] animate-in fade-in-0 slide-in-from-top-2 duration-300 lg:block"
    >
      <div className="mx-auto grid max-w-[var(--container-max)] grid-cols-12 gap-12 px-8 py-12">
        <div className="col-span-8 grid grid-cols-3 gap-x-10 gap-y-10">
          {categories.map((main) => (
            <div key={main.id}>
              <Link
                href={categoryHref(main)}
                onClick={onNavigate}
                className="link-underline font-heading text-2xl text-[var(--color-text)] no-underline"
              >
                {main.name}
              </Link>
              {main.children.length > 0 && (
                <ul className="m-0 mt-4 flex list-none flex-col gap-2.5 p-0">
                  {main.children.map((sub) => (
                    <li key={sub.id}>
                      <Link
                        href={categoryHref(sub)}
                        onClick={onNavigate}
                        className="text-sm text-text-muted no-underline transition-colors duration-200 hover:text-[var(--color-text)]"
                      >
                        {sub.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          <div>
            <p className="text-[11px] font-semibold tracking-[0.22em] text-text-muted uppercase">Discover</p>
            <ul className="m-0 mt-4 flex list-none flex-col gap-2.5 p-0">
              <li>
                <Link href={routes.shop} onClick={onNavigate} className="text-sm text-[var(--color-text)] no-underline hover:text-accent">
                  Shop All
                </Link>
              </li>
              <li>
                <Link href={routes.newArrivals} onClick={onNavigate} className="text-sm text-[var(--color-text)] no-underline hover:text-accent">
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link href={routes.stories} onClick={onNavigate} className="text-sm text-[var(--color-text)] no-underline hover:text-accent">
                  Stories
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <Link
          href={feature ? categoryHref(feature) : routes.newArrivals}
          onClick={onNavigate}
          className="group col-span-4 block no-underline"
        >
          <div className="relative aspect-[4/3] overflow-hidden bg-bg-muted">
            <Image
              src={featureImage}
              alt={feature ? feature.name : "New arrivals"}
              fill
              sizes="(max-width: 1400px) 30vw, 420px"
              unoptimized={!featureImage.startsWith("/")}
              className="object-cover transition-transform duration-[1200ms] ease-out-expo group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-linear-to-t from-black/55 via-black/0 to-black/0" />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-6 text-white">
              <span className="font-heading text-2xl">{feature ? `Shop ${feature.name}` : "New Arrivals"}</span>
              <ArrowRightIcon className="size-5 transition-transform duration-300 group-hover:translate-x-1" />
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}

function AccountMenu() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handleLogout = async () => {
    setOpen(false);
    try {
      await apiClient.post("/auth/logout");
    } catch {
      // Even if the server call fails, clear the local session so the UI reflects the intent.
    }
    clearAuth();
    toast.success("Logged out");
    router.push("/");
  };

  if (!user) {
    return (
      <Link
        href={routes.login}
        aria-label="Log in"
        className="flex size-10 items-center justify-center rounded-full text-[var(--color-text-inverse)] no-underline transition-colors hover:bg-white/10"
      >
        <UserIcon className="size-[19px]" strokeWidth={1.5} />
      </Link>
    );
  }

  const items = [
    { href: routes.profile, label: "My Account", icon: UserIcon },
    { href: routes.orders, label: "Orders", icon: PackageIcon },
    { href: routes.addresses, label: "Addresses", icon: MapPinIcon },
  ];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex h-10 cursor-pointer items-center gap-1.5 rounded-full border-none bg-transparent px-3 text-[var(--color-text-inverse)] transition-colors hover:bg-white/10"
      >
        <UserIcon className="size-[19px]" strokeWidth={1.5} />
        <span className="hidden text-xs tracking-wide xl:inline">{user.name.split(" ")[0]}</span>
        <ChevronDownIcon className={cn("hidden size-3.5 transition-transform duration-300 xl:block", open && "rotate-180")} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 mt-3 w-60 overflow-hidden border border-border bg-[var(--color-bg)] text-[var(--color-text)] shadow-[var(--shadow-lg)] animate-in fade-in-0 zoom-in-95 slide-in-from-top-1 duration-200"
        >
          <div className="border-b border-border px-5 py-4">
            <p className="text-[11px] tracking-[0.18em] text-text-muted uppercase">Signed in as</p>
            <p className="mt-1 truncate text-sm font-medium">{user.name}</p>
          </div>
          <ul className="m-0 list-none p-1.5">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 text-sm text-[var(--color-text)] no-underline transition-colors hover:bg-bg-subtle"
                >
                  <item.icon className="size-4 text-text-muted" strokeWidth={1.5} />
                  {item.label}
                </Link>
              </li>
            ))}
            <li className="mt-1 border-t border-border pt-1">
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex w-full cursor-pointer items-center gap-3 border-none bg-transparent px-3.5 py-2.5 text-left text-sm text-[var(--color-text)] transition-colors hover:bg-bg-subtle"
              >
                <LogOutIcon className="size-4 text-text-muted" strokeWidth={1.5} />
                Log out
              </button>
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}

function MobileMenu({
  open,
  onOpenChange,
  categories,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: NavCategory[];
}) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const [expanded, setExpanded] = useState<string | null>(null);
  const close = () => onOpenChange(false);

  const handleLogout = async () => {
    close();
    try {
      await apiClient.post("/auth/logout");
    } catch {
      // see AccountMenu
    }
    clearAuth();
    toast.success("Logged out");
    router.push("/");
  };

  const rowClass =
    "flex w-full items-center justify-between border-b border-border py-4 text-left text-[13px] font-medium tracking-[0.16em] text-[var(--color-text)] uppercase no-underline";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[88%] max-w-sm">
        <div className="flex items-center gap-3 border-b border-border px-6 py-5">
          <Image src="/logo-tight-crop.png" alt="" width={34} height={34} className="rounded-full" />
          <SheetTitle className="text-xl">MahgulRathore</SheetTitle>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-8">
          <button
            type="button"
            onClick={() => {
              close();
              setSearchOpen(true);
            }}
            className="mt-5 flex w-full cursor-pointer items-center gap-3 border border-border bg-bg-subtle px-4 py-3 text-left text-sm text-text-muted"
          >
            <SearchIcon className="size-4" />
            Search products
          </button>

          <nav aria-label="Mobile" className="mt-4">
            <Link href={routes.shop} onClick={close} className={rowClass}>
              Shop All
              <ArrowRightIcon className="size-4 text-text-muted" />
            </Link>

            {categories.map((main) => (
              <div key={main.id} className="border-b border-border">
                <div className="flex items-center justify-between">
                  <Link
                    href={categoryHref(main)}
                    onClick={close}
                    className="flex-1 py-4 text-[13px] font-medium tracking-[0.16em] text-[var(--color-text)] uppercase no-underline"
                  >
                    {main.name}
                  </Link>
                  {main.children.length > 0 && (
                    <button
                      type="button"
                      aria-label={`${main.name} sub-categories`}
                      aria-expanded={expanded === main.id}
                      onClick={() => setExpanded((cur) => (cur === main.id ? null : main.id))}
                      className="flex size-10 cursor-pointer items-center justify-center border-none bg-transparent text-[var(--color-text)]"
                    >
                      <ChevronDownIcon
                        className={cn("size-4 transition-transform duration-300", expanded === main.id && "rotate-180")}
                      />
                    </button>
                  )}
                </div>
                {expanded === main.id && (
                  <ul className="m-0 list-none animate-in fade-in-0 slide-in-from-top-1 p-0 pb-4 pl-3 duration-300">
                    {main.children.map((sub) => (
                      <li key={sub.id}>
                        <Link
                          href={categoryHref(sub)}
                          onClick={close}
                          className="block py-2 text-sm text-text-muted no-underline hover:text-[var(--color-text)]"
                        >
                          {sub.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}

            {secondaryLinks.map((link) => (
              <Link key={link.href} href={link.href} onClick={close} className={rowClass}>
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="mt-8">
            <p className="text-[11px] tracking-[0.2em] text-text-muted uppercase">Account</p>
            {user ? (
              <div className="mt-3 flex flex-col">
                <p className="mb-2 text-sm">Hi, {user.name.split(" ")[0]}</p>
                <Link href={routes.profile} onClick={close} className="py-2 text-sm text-[var(--color-text)] no-underline">
                  My Account
                </Link>
                <Link href={routes.orders} onClick={close} className="py-2 text-sm text-[var(--color-text)] no-underline">
                  Orders
                </Link>
                <Link href={routes.addresses} onClick={close} className="py-2 text-sm text-[var(--color-text)] no-underline">
                  Addresses
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="cursor-pointer border-none bg-transparent p-0 py-2 text-left text-sm text-text-muted"
                >
                  Log out
                </button>
              </div>
            ) : (
              <div className="mt-3 flex gap-3">
                <Link
                  href={routes.login}
                  onClick={close}
                  className="flex-1 bg-primary py-3 text-center text-xs font-semibold tracking-[0.16em] text-white uppercase no-underline"
                >
                  Log in
                </Link>
                <Link
                  href={routes.register}
                  onClick={close}
                  className="flex-1 border border-primary py-3 text-center text-xs font-semibold tracking-[0.16em] text-primary uppercase no-underline"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function Header({ categories }: { categories: NavCategory[] }) {
  const pathname = usePathname();
  const hydrated = useHasHydrated();
  const cartCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));
  const openCart = useUiStore((s) => s.openCart);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);

  const [scrolled, setScrolled] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Any navigation closes the menus.
  useEffect(() => {
    setMegaOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!megaOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMegaOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [megaOpen]);

  const openMega = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    if (categories.length > 0) setMegaOpen(true);
  };
  const scheduleCloseMega = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setMegaOpen(false), 140);
  };

  const iconButton =
    "relative flex size-10 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-[var(--color-text-inverse)] transition-colors hover:bg-white/10";

  return (
    <>
      <AnnouncementBar />
      <header
        className={cn(
          "sticky top-0 z-[var(--z-sticky-header)] bg-bg-inverse text-[var(--color-text-inverse)] transition-shadow duration-500",
          scrolled && "shadow-[0_10px_30px_rgba(0,0,0,0.28)]"
        )}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:text-primary"
        >
          Skip to content
        </a>

        <div
          className={cn(
            "mx-auto grid max-w-[var(--container-max)] grid-cols-[1fr_auto_1fr] items-center px-3 transition-[height] duration-500 ease-out-expo md:px-8",
            scrolled ? "h-16" : "h-20"
          )}
        >
          {/* Left: mobile menu button / desktop navigation */}
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className={cn(iconButton, "lg:hidden")}
            >
              <MenuIcon className="size-[21px]" strokeWidth={1.5} />
            </button>

            <nav aria-label="Main" className="hidden items-center gap-8 lg:flex">
              <div onMouseEnter={openMega} onMouseLeave={scheduleCloseMega}>
                <Link
                  href={routes.shop}
                  className={cn(navItemClass, "inline-flex items-center gap-1")}
                  aria-expanded={categories.length > 0 ? megaOpen : undefined}
                  aria-controls={categories.length > 0 ? "mega-menu" : undefined}
                  onFocus={openMega}
                  aria-current={pathname === routes.shop ? "page" : undefined}
                >
                  Shop
                  {categories.length > 0 && (
                    <ChevronDownIcon className={cn("size-3 transition-transform duration-300", megaOpen && "rotate-180")} />
                  )}
                </Link>
              </div>
              {secondaryLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={navItemClass}
                  aria-current={pathname === link.href ? "page" : undefined}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          {/* Center: logo */}
          <Link href="/" aria-label="MahgulRathore — home" className="flex items-center gap-2.5 no-underline">
            <Image
              src="/logo-tight-crop.png"
              alt=""
              width={40}
              height={40}
              priority
              className={cn("rounded-full transition-all duration-500 ease-out-expo", scrolled ? "size-8" : "size-10")}
            />
            <span className="font-heading text-xl tracking-[0.06em] text-[var(--color-text-inverse)] sm:text-[1.7rem]">
              MahgulRathore
            </span>
          </Link>

          {/* Right: search, account, cart */}
          <div className="flex items-center justify-end gap-0.5 sm:gap-1">
            <button type="button" onClick={() => setSearchOpen(true)} aria-label="Search products" className={iconButton}>
              <SearchIcon className="size-[19px]" strokeWidth={1.5} />
            </button>
            <div className="hidden sm:block">
              <AccountMenu />
            </div>
            <button
              type="button"
              onClick={openCart}
              aria-label={`Open cart${hydrated && cartCount > 0 ? `, ${cartCount} item${cartCount === 1 ? "" : "s"}` : ""}`}
              className={iconButton}
            >
              <ShoppingBagIcon className="size-[19px]" strokeWidth={1.5} />
              {hydrated && cartCount > 0 && (
                <span
                  key={cartCount}
                  className="absolute top-0.5 right-0.5 flex h-[18px] min-w-[18px] animate-in zoom-in-50 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white duration-300"
                >
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {megaOpen && categories.length > 0 && (
          <MegaMenu
            categories={categories}
            onNavigate={() => setMegaOpen(false)}
            onMouseEnter={openMega}
            onMouseLeave={scheduleCloseMega}
          />
        )}
      </header>

      <MobileMenu open={mobileOpen} onOpenChange={setMobileOpen} categories={categories} />
    </>
  );
}
