"use client";
// 4-stage lifecycle, #pertanyaan FAQ accordion, bottom CTA block, and honest medical footer.
import { ArrowRight, ChevronDown, Smartphone } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import {
  BOTTOM_CTA,
  FAQ_ITEMS,
  FOOTER_COPY,
  LIFECYCLE_STAGES,
} from "@/lib/landing/content";

export function LifecycleAndFaqSection() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);

  return (
    <>
      {/* 4-stage lifecycle */}
      <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-2xl space-y-2">
          <div className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
            SIKLUS SESI
          </div>
          <h2 className="text-2xl font-semibold leading-[1.15] tracking-tight text-text sm:text-4xl">
            Awal yang jelas. Akhir yang tercatat.
          </h2>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LIFECYCLE_STAGES.map((stage) => (
            <div
              key={stage.num}
              className="rounded-xl border border-border bg-surface p-5"
            >
              <div className="text-sm font-semibold tabular-nums text-primary">
                {stage.num}
              </div>
              <h3 className="mt-2 text-base font-semibold text-text">
                {stage.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                {stage.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section
        id="pertanyaan"
        className="mx-auto w-full max-w-4xl px-4 pb-16 sm:px-6 sm:pb-24"
      >
        <div className="space-y-2 text-center">
          <div className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
            PERTANYAAN UMUM
          </div>
          <h2 className="text-2xl font-semibold leading-[1.15] tracking-tight text-text sm:text-4xl">
            Sebelum Anda mulai.
          </h2>
        </div>

        <div className="mt-8 divide-y divide-border rounded-2xl border border-border bg-surface">
          {FAQ_ITEMS.map((item) => {
            const expanded = openId === item.id;
            return (
              <div key={item.id} className="px-5 py-1 sm:px-6">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenId(expanded ? null : item.id)}
                  className="flex min-h-14 w-full items-center justify-between gap-4 py-3 text-left text-base font-semibold text-text"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    size={18}
                    aria-hidden
                    className={`shrink-0 text-muted transition-transform duration-200 ${
                      expanded ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <p className="pb-4 text-sm leading-relaxed text-muted">
                        {item.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
        <div className="rounded-2xl border border-border bg-surface-tint px-6 py-12 text-center sm:px-12 sm:py-16">
          <h2 className="mx-auto max-w-2xl text-2xl font-semibold leading-[1.15] tracking-tight text-text sm:text-4xl">
            {BOTTOM_CTA.title}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-muted">
            {BOTTOM_CTA.subtitle}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={BOTTOM_CTA.primary.href}
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-base font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
            >
              <span>{BOTTOM_CTA.primary.label}</span>
              <ArrowRight size={18} aria-hidden />
            </Link>
            <Link
              href={BOTTOM_CTA.secondary.href}
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-surface px-5 text-base font-semibold text-text transition-colors hover:bg-surface-2"
            >
              <Smartphone size={18} aria-hidden />
              <span>{BOTTOM_CTA.secondary.label}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mx-auto flex w-full max-w-6xl flex-col gap-2 border-t border-border px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <span>{FOOTER_COPY.brand}</span>
        <span>{FOOTER_COPY.disclaimer}</span>
      </footer>
    </>
  );
}
