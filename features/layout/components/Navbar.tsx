"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { faBars, faLayerGroup, faXmark } from "@fortawesome/free-solid-svg-icons";

import { siteConfig } from "@/config/site";
import { Icon } from "@/features/icons/Icon";
import { cn } from "@/lib/cn";

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="border-line bg-paper/90 sticky top-0 z-40 border-b backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link
          href="/"
          className="font-display flex items-center gap-2 text-xl font-extrabold"
        >
          <span className="bg-brand grid size-8 place-items-center rounded-lg text-white">
            <Icon icon={faLayerGroup} className="size-4" />
          </span>
          {siteConfig.name}
        </Link>

        <ul className="hidden items-center gap-1 md:flex">
          {siteConfig.nav.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={cn(
                  "rounded-lg px-4 py-2 text-sm font-semibold transition-colors",
                  isActive(item.href)
                    ? "bg-brand/10 text-brand"
                    : "text-ink-soft hover:bg-surface hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-3 md:flex">
          <Link href="/login" className="text-sm font-semibold hover:underline">
            Log in
          </Link>
          <Link href="/signup" className="btn-brand">
            Start free
          </Link>
        </div>

        <button
          type="button"
          className="border-line bg-surface grid size-10 place-items-center rounded-lg border md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          <Icon icon={open ? faXmark : faBars} className="size-5" />
        </button>
      </nav>

      {open && (
        <div
          id="mobile-menu"
          className="border-line bg-paper border-t px-5 pb-5 md:hidden"
        >
          <ul className="flex flex-col gap-1 pt-3">
            {siteConfig.nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "block rounded-lg px-3 py-3 text-base font-semibold",
                    isActive(item.href) ? "bg-brand/10 text-brand" : "text-ink-soft",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="border-line rounded-xl border px-5 py-3 text-center font-semibold"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              onClick={() => setOpen(false)}
              className="btn-brand text-center"
            >
              Start free
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
