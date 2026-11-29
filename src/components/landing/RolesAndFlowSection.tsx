"use client";
// Section #peran: 2 roles (Terapis/Perawat & Pasien) + interactive 3-step "Putar alur" walkthrough.
import { ArrowRight, Check, Play, Stethoscope, User } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { ROLES, WALKTHROUGH_STEPS } from "@/lib/landing/content";
import { useStepper } from "./useStepper";

export function RolesAndFlowSection() {
  const { state, select, replay } = useStepper(WALKTHROUGH_STEPS.length, 3200, {
    autoPlay: false,
    loop: false,
  });
  const activeStep = WALKTHROUGH_STEPS[state.index] ?? WALKTHROUGH_STEPS[0];

  return (
    <section
      id="peran"
      className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24"
    >
      <div className="grid gap-6 lg:grid-cols-2 lg:items-end">
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
            UNTUK SIAPA
          </div>
          <h2 className="text-2xl font-semibold leading-[1.15] tracking-tight text-text sm:text-4xl">
            Dua peran. Satu lingkaran pantau.
          </h2>
        </div>
        <p className="text-base leading-relaxed text-muted">
          Pasien berlatih di rumah tanpa harus paham angka teknis, sementara
          kendali batas klinis dan evaluasi tetap berada di tangan terapis atau
          perawat.
        </p>
      </div>

      {/* 2 Role cards */}
      <div className="mt-10 grid gap-5 md:grid-cols-2">
        {ROLES.map((role) => {
          const Icon = role.id === "therapist" ? Stethoscope : User;
          return (
            <div
              key={role.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6"
            >
              <div>
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary-hover">
                    <Icon size={20} aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold text-text">
                      {role.title}
                    </h3>
                    <p className="text-sm text-muted">{role.subtitle}</p>
                  </div>
                </div>
                <ul className="mt-5 space-y-2.5">
                  {role.points.map((pt) => (
                    <li
                      key={pt}
                      className="flex items-start gap-2.5 text-sm leading-relaxed text-text"
                    >
                      <Check
                        size={16}
                        className="mt-0.5 shrink-0 text-primary"
                        aria-hidden
                      />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6 border-t border-border pt-4">
                <Link
                  href={role.href}
                  className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:text-primary-hover"
                >
                  <span>{role.ctaLabel}</span>
                  <ArrowRight size={16} aria-hidden />
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive "Putar alur" walkthrough */}
      <div className="mt-10 rounded-2xl border border-border bg-surface p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
              SIMULASI KOORDINASI
            </div>
            <h3 className="mt-1 text-xl font-semibold text-text">
              Satu rencana, sampai evaluasi di dashboard.
            </h3>
          </div>
          <button
            type="button"
            onClick={replay}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface-2 px-4 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:bg-primary-soft/50"
          >
            <Play size={15} aria-hidden />
            <span>{state.playing ? "Memutar..." : "Putar alur"}</span>
          </button>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.05fr]">
          <div className="space-y-2.5">
            {WALKTHROUGH_STEPS.map((st, idx) => {
              const active = state.index === idx;
              return (
                <button
                  key={st.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => select(idx)}
                  className={`flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-colors ${
                    active
                      ? "border-primary bg-primary-soft/45"
                      : "border-border bg-surface hover:bg-surface-2"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                      active
                        ? "bg-primary text-primary-fg"
                        : "bg-surface-2 text-muted"
                    }`}
                  >
                    {st.stepNumber}
                  </span>
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                      {st.actor}
                    </div>
                    <div className="text-base font-semibold text-text">
                      {st.title}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-border bg-surface-2 p-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeStep.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
                className="space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.1em] text-primary">
                    {activeStep.screenLabel}
                  </span>
                  <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-text border border-border">
                    {activeStep.statusLabel}
                  </span>
                </div>
                <h4 className="text-lg font-semibold text-text">
                  {activeStep.title}
                </h4>
                <p className="text-sm leading-relaxed text-muted">
                  {activeStep.detail}
                </p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-6 flex items-center justify-between border-t border-border pt-3 text-xs text-muted">
              <span>Pelaku: {activeStep.actor}</span>
              <span className="tabular-nums">
                Langkah {state.index + 1} / {WALKTHROUGH_STEPS.length}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
