import Link from "next/link";
import { faStar } from "@fortawesome/free-solid-svg-icons";

import { siteConfig } from "@/config/site";
import { Icon } from "@/features/icons/Icon";

const product = [
  { label: "Features", href: "/#features" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Pricing", href: "/#pricing" },
  { label: "FAQ", href: "/#faq" },
];
const company = [
  { label: "About", href: "/about" },
  { label: "Blog", href: "/blog" },
  { label: "Showcase", href: "/p" },
  { label: "Contact", href: "/contact" },
  { label: "Log in", href: "/login" },
];

export function Footer() {
  return (
    <footer className="bg-ink overflow-hidden text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 pt-16 pb-10 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <p className="font-display text-2xl font-extrabold">
            {siteConfig.name} <Icon icon={faStar} className="text-lime ml-1 size-4" />
          </p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/65">
            {siteConfig.description}
          </p>
          <Link href="/signup" className="btn-brand mt-6">
            Start free trial
          </Link>
        </div>
        <FooterColumn title="Product" links={product} />
        <FooterColumn title="Company" links={company} />
      </div>
      <div className="border-t border-white/10 py-5 text-center text-sm text-white/50">
        © {new Date().getFullYear()} {siteConfig.name}. All rights reserved.
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: ReadonlyArray<{ label: string; href: string }>;
}) {
  return (
    <div>
      <p className="text-lime text-sm font-bold">{title}</p>
      <ul className="mt-3 space-y-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="text-sm text-white/70 transition-colors hover:text-white"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
