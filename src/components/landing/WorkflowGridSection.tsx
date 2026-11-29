// Section #cara-kerja: 3 operational stages linking directly into /dashboard and /phone.
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { WORKFLOW_STAGES } from "@/lib/landing/content";

export function WorkflowGridSection() {
  return (
    <section
      id="cara-kerja"
      className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24"
    >
      <div className="grid gap-6 lg:grid-cols-2 lg:items-end">
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
            CARA KERJA
          </div>
          <h2 className="text-2xl font-semibold leading-[1.15] tracking-tight text-text sm:text-4xl">
            Dari pengaturan batas sampai evaluasi sesi.
          </h2>
        </div>
        <p className="text-base leading-relaxed text-muted">
          Setiap tahap langsung terhubung ke halaman kerja nyata di Rehat —
          tanpa alur tiruan, tanpa alat sensor tambahan.
        </p>
      </div>

      <div className="mt-10 grid gap-5 md:grid-cols-3">
        {WORKFLOW_STAGES.map((stage) => (
          <div
            key={stage.step}
            className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6"
          >
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.12em] text-primary tabular-nums">
                Tahap {stage.step}
              </div>
              <h3 className="mt-2 text-lg font-semibold text-text">
                {stage.title}
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-muted">
                {stage.items.map((item) => (
                  <li key={item} className="border-t border-border pt-2.5">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 pt-2">
              <Link
                href={stage.route}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface-2 px-4 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:bg-primary-soft/50"
              >
                <span>{stage.routeLabel}</span>
                <ArrowRight size={15} aria-hidden />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
