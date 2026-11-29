// Asymmetric split section ("Bukan sekadar angka. Ada alasan di balik setiap peringatan.")
// on a --color-surface-tint container, explicitly reflecting AGENTS.md hard rules.
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import {
  ILLUSTRATIVE_PATIENT_CARD,
  TRANSPARENCY_PRINCIPLES,
} from "@/lib/landing/content";

export function TransparencySection() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-border bg-surface-tint p-6 sm:p-10 lg:p-12">
        <div className="grid items-start gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left editorial explanation */}
          <div className="space-y-6">
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
                TRANSPARANSI & KESELAMATAN
              </div>
              <h2 className="text-2xl font-semibold leading-[1.15] tracking-tight text-text sm:text-4xl">
                Bukan sekadar angka. Ada alasan di balik setiap peringatan.
              </h2>
            </div>

            <div className="space-y-4">
              {TRANSPARENCY_PRINCIPLES.map((p) => (
                <div
                  key={p.title}
                  className="border-t border-primary/15 pt-4 first:border-t-0 first:pt-0"
                >
                  <h3 className="text-base font-semibold text-text">
                    {p.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {p.body}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Right illustrative patient card */}
          <div className="rounded-xl border border-border bg-surface p-6 shadow-(--shadow-card)">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <h3 className="text-lg font-semibold text-text">
                {ILLUSTRATIVE_PATIENT_CARD.patientLabel}
              </h3>
              <Badge tone="warning">{ILLUSTRATIVE_PATIENT_CARD.badge}</Badge>
            </div>

            <dl className="mt-4 divide-y divide-border">
              {ILLUSTRATIVE_PATIENT_CARD.rows.map((row) => (
                <div
                  key={row.label}
                  className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                    {row.label}
                  </dt>
                  <dd className="text-sm font-medium tabular-nums text-text sm:text-right">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 border-t border-border pt-4">
              <Link
                href="/dashboard"
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:text-primary-hover"
              >
                <span>Buka dashboard perawat</span>
                <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
