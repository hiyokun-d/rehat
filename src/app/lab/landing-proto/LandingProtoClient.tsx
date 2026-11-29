"use client";
// THROWAWAY UI PROTOTYPE (/lab/landing-proto?v=1|2|3): compare 3 hero/layout variants using
// the same deep modules in src/lib/landing/ and src/components/landing/.
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { HeroVariant } from "@/components/landing/HeroSection";
import { LandingPage } from "@/components/landing/LandingPage";

const VARIANTS: { id: string; key: HeroVariant; label: string }[] = [
  { id: "1", key: "editorial", label: "V1 · Deep-Teal Arc" },
  { id: "2", key: "split", label: "V2 · Clinical Split 16:9" },
  { id: "3", key: "paper", label: "V3 · Calm Paper" },
];

export function LandingProtoClient() {
  const params = useSearchParams();
  const router = useRouter();
  const raw = params.get("v") ?? "1";
  const current = VARIANTS.find((v) => v.id === raw) ?? VARIANTS[0];

  const switchTo = (id: string) => {
    const next = new URLSearchParams(params.toString());
    next.set("v", id);
    router.replace(`/lab/landing-proto?${next.toString()}`, { scroll: false });
  };

  return (
    <div className="pb-20">
      <LandingPage variant={current.key} />

      {/* Floating prototype switcher bar */}
      <div className="fixed inset-x-0 bottom-4 z-50 mx-auto flex w-fit max-w-[95vw] flex-wrap items-center gap-1.5 rounded-full border border-border bg-surface/95 p-1.5 shadow-(--shadow-card)">
        <span className="px-2.5 text-xs font-semibold uppercase tracking-wider text-warning">
          PROTOTYPE
        </span>
        {VARIANTS.map((v) => {
          const active = v.id === current.id;
          return (
            <button
              key={v.id}
              type="button"
              aria-pressed={active}
              onClick={() => switchTo(v.id)}
              className={`min-h-9 rounded-full px-3 text-xs font-semibold transition-colors ${
                active
                  ? "bg-primary text-primary-fg"
                  : "text-muted hover:bg-surface-2 hover:text-text"
              }`}
            >
              {v.label}
            </button>
          );
        })}
        <Link
          href="/"
          className="min-h-9 inline-flex items-center rounded-full border border-border px-3 text-xs font-semibold text-text hover:bg-surface-2"
        >
          Lihat /
        </Link>
      </div>
    </div>
  );
}
