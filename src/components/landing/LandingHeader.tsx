// Static, non-sticky top bar (~76 px) matching the calm editorial rhythm in docs/LANDING-PAGE.md.
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { BrandMark } from "@/components/ui/Screen";
import { HEADER_CTA, HEADER_NAV } from "@/lib/landing/content";

export function LandingHeader() {
  return (
    <header className="mx-auto flex min-h-19 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
      <Link
        href="/"
        className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-text"
      >
        <BrandMark size={32} />
        <span>Rehat</span>
      </Link>

      <nav
        aria-label="Navigasi halaman"
        className="hidden items-center gap-7 text-sm font-medium text-muted md:flex"
      >
        {HEADER_NAV.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="transition-colors hover:text-text"
          >
            {item.label}
          </a>
        ))}
      </nav>

      <Link
        href={HEADER_CTA.href}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:bg-surface-2"
      >
        <span>{HEADER_CTA.label}</span>
        <ArrowRight size={16} aria-hidden />
      </Link>
    </header>
  );
}
