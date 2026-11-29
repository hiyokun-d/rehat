"use client";
// Hero container + interactive 3-step product preview card.
// Supports 3 visual compositions for /lab/landing-proto (?v=1|2|3), defaulting to "editorial".
import { ArrowRight, RotateCcw, Smartphone } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import {
  HERO_COPY,
  HERO_EXAMPLE_ENVELOPE,
  HERO_STEPS,
} from "@/lib/landing/content";
import { ArmGeometryDiagram } from "./ArmGeometryDiagram";
import { useStepper } from "./useStepper";

export type HeroVariant = "editorial" | "split" | "paper";

/** Subtle 0°-180° biomechanics protractor arcs unique to Rehat's hero surface. */
function ProtractorBackdrop({ light = false }: { light?: boolean }) {
  const stroke = light ? "var(--color-border)" : "var(--color-hero-subtle)";
  return (
    <svg
      aria-hidden
      viewBox="0 0 800 420"
      className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-full w-full max-w-4xl opacity-60"
      preserveAspectRatio="xMidYMin slice"
    >
      <circle
        cx="400"
        cy="390"
        r="210"
        fill="none"
        stroke={stroke}
        strokeWidth="1"
        strokeDasharray="4 6"
      />
      <circle
        cx="400"
        cy="390"
        r="310"
        fill="none"
        stroke={stroke}
        strokeWidth="1"
      />
      <line
        x1="400"
        y1="390"
        x2="650"
        y2="140"
        stroke={stroke}
        strokeWidth="1"
        strokeDasharray="3 5"
      />
      <line
        x1="400"
        y1="390"
        x2="150"
        y2="140"
        stroke={stroke}
        strokeWidth="1"
        strokeDasharray="3 5"
      />
    </svg>
  );
}

function HeroStepPanel({ index }: { index: number }) {
  const ex = HERO_EXAMPLE_ENVELOPE;
  if (index === 0) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
              Pengaturan terapis
            </div>
            <div className="text-lg font-semibold text-text">
              {ex.exerciseName}
            </div>
          </div>
          <Badge tone="warning">{ex.badge}</Badge>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <div className="rounded-(--radius-control) border border-border bg-surface-2 p-3">
            <div className="text-xs text-muted">Batas sudut</div>
            <div className="mt-0.5 text-xl font-semibold tabular-nums text-text">
              {ex.maxAngleDeg}°
            </div>
          </div>
          <div className="rounded-(--radius-control) border border-border bg-surface-2 p-3">
            <div className="text-xs text-muted">Kecepatan maks</div>
            <div className="mt-0.5 text-xl font-semibold tabular-nums text-text">
              {ex.maxVelDegPerS}°/s
            </div>
          </div>
          <div className="col-span-2 rounded-(--radius-control) border border-border bg-surface-2 p-3 sm:col-span-1">
            <div className="text-xs text-muted">Jeda & aksi</div>
            <div className="mt-0.5 text-sm font-semibold text-text">
              {ex.debounceMs} ms · {ex.actionLabel}
            </div>
          </div>
        </div>
        <p className="text-sm text-muted">
          Batas disimpan per pasien dan dikirim ke ponsel sebagai versi aktif.
        </p>
      </div>
    );
  }

  if (index === 1) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Pemantauan lokal di HP
          </span>
          <Badge tone="warning">{ex.badge}</Badge>
        </div>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <ArmGeometryDiagram
            exercise="shoulder-flexion"
            angleDeg={ex.sampleOverDeg}
            limitDeg={ex.maxAngleDeg}
            compact
          />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-semibold tabular-nums text-danger">
                {ex.sampleOverDeg}°
              </span>
              <span className="text-sm text-muted tabular-nums">
                / batas contoh {ex.maxAngleDeg}°
              </span>
            </div>
            <div className="inline-flex rounded-full bg-danger-soft px-3 py-1 text-sm font-medium text-danger">
              {ex.cueText}
            </div>
            <p className="text-sm text-muted">
              Keputusan jeda berjalan langsung di ponsel, tetap aman meski
              koneksi internet terputus.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Masuk ke dashboard perawat
          </div>
          <div className="text-lg font-semibold text-text">
            Ringkasan sesi · {ex.exerciseName}
          </div>
        </div>
        <Badge tone="warning">{ex.badge}</Badge>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-(--radius-control) border border-border bg-surface-2 p-3">
          <div className="text-xs text-muted">Repetisi</div>
          <div className="mt-0.5 text-xl font-semibold tabular-nums text-text">
            {ex.sessionReps}
          </div>
        </div>
        <div className="rounded-(--radius-control) border border-border bg-surface-2 p-3">
          <div className="text-xs text-muted">Sudut puncak</div>
          <div className="mt-0.5 text-xl font-semibold tabular-nums text-text">
            {ex.sampleOverDeg}°
          </div>
        </div>
        <div className="rounded-(--radius-control) border border-border bg-danger-soft p-3">
          <div className="text-xs text-danger">Lewat batas</div>
          <div className="mt-0.5 text-xl font-semibold tabular-nums text-danger">
            {ex.sessionBreaches} kali
          </div>
        </div>
      </div>
      <p className="text-sm text-muted">
        Server menyimpan ringkasan sesi dan kejadian batas saja — bukan rekaman
        mentah sensor.
      </p>
    </div>
  );
}

function HeroFlowCard({ compact = false }: { compact?: boolean }) {
  const { state, select, replay } = useStepper(HERO_STEPS.length, 3600, {
    autoPlay: true,
    loop: true,
  });

  return (
    <div
      className={
        compact
          ? "w-full rounded-xl border border-border bg-surface p-4 text-left shadow-(--shadow-card)"
          : "mx-auto w-full max-w-4xl rounded-xl border border-border bg-surface text-left shadow-(--shadow-card)"
      }
    >
      <div
        className={
          compact
            ? "grid gap-4"
            : "grid md:grid-cols-[240px_1fr]"
        }
      >
        {/* Left rail / step selector */}
        <div
          className={
            compact
              ? "grid grid-cols-3 gap-1.5 border-b border-border pb-3"
              : "flex flex-col gap-1.5 border-b border-border p-3 md:border-r md:border-b-0"
          }
        >
          {HERO_STEPS.map((s, idx) => {
            const active = state.index === idx;
            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={active}
                onClick={() => select(idx)}
                className={`min-h-11 rounded-(--radius-control) px-3 py-2 text-left transition-colors ${
                  active
                    ? "bg-primary-soft text-primary-hover"
                    : "text-muted hover:bg-surface-2 hover:text-text"
                }`}
              >
                <div className="text-xs font-semibold tabular-nums">
                  {s.stepLabel}
                </div>
                <div className="text-sm font-semibold text-text">{s.title}</div>
                {!compact && (
                  <div className="mt-0.5 hidden text-xs text-muted md:block">
                    {s.summary}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Right dynamic preview */}
        <div className="flex flex-col justify-between p-4 sm:p-5">
          <AnimatePresence mode="wait">
            <motion.div
              key={state.index}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <HeroStepPanel index={state.index} />
            </motion.div>
          </AnimatePresence>

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-3">
            <div className="flex items-center gap-1.5" aria-hidden>
              {HERO_STEPS.map((s, idx) => (
                <span
                  key={s.id}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === state.index
                      ? "w-6 bg-primary"
                      : "w-2 bg-border"
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={replay}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-text"
            >
              <RotateCcw size={13} aria-hidden />
              <span>Putar ulang</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HeroSection({ variant = "editorial" }: { variant?: HeroVariant }) {
  const isPaper = variant === "paper";
  const isSplit = variant === "split";

  const containerCls = isPaper
    ? "relative overflow-hidden rounded-2xl border border-border bg-surface px-5 py-12 text-text shadow-(--shadow-card) sm:px-10 sm:py-16"
    : "relative overflow-hidden rounded-2xl bg-hero px-5 py-14 text-primary-fg sm:px-10 sm:py-20";

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
      <div className={containerCls}>
        <ProtractorBackdrop light={isPaper} />

        {isSplit ? (
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-5 text-left">
              <div className="inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-primary-soft">
                {HERO_COPY.eyebrow}
              </div>
              <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
                {HERO_COPY.title}
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
                {HERO_COPY.subtitle}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={HERO_COPY.primaryCta.href}
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-surface px-6 text-base font-semibold text-hero transition-colors hover:bg-primary-soft"
                >
                  <span>{HERO_COPY.primaryCta.label}</span>
                  <ArrowRight size={18} aria-hidden />
                </Link>
                <Link
                  href={HERO_COPY.secondaryCta.href}
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/25 px-5 text-base font-semibold text-primary-fg transition-colors hover:bg-white/10"
                >
                  <Smartphone size={18} aria-hidden />
                  <span>{HERO_COPY.secondaryCta.label}</span>
                </Link>
              </div>
              <p className="text-sm text-white/75">{HERO_COPY.workflowLine}</p>
            </div>
            <HeroFlowCard compact />
          </div>
        ) : (
          <div className="relative space-y-10">
            <div className="mx-auto max-w-3xl space-y-5 text-center">
              <div
                className={
                  isPaper
                    ? "inline-flex rounded-full border border-border bg-surface-tint px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-primary-hover"
                    : "inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-primary-soft"
                }
              >
                {HERO_COPY.eyebrow}
              </div>
              <h1 className="text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
                {HERO_COPY.title}
              </h1>
              <p
                className={
                  isPaper
                    ? "mx-auto max-w-2xl text-base leading-relaxed text-muted sm:text-lg"
                    : "mx-auto max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg"
                }
              >
                {HERO_COPY.subtitle}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <Link
                  href={HERO_COPY.primaryCta.href}
                  className={
                    isPaper
                      ? "inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-base font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
                      : "inline-flex min-h-12 items-center gap-2 rounded-full bg-surface px-6 text-base font-semibold text-hero transition-colors hover:bg-primary-soft"
                  }
                >
                  <span>{HERO_COPY.primaryCta.label}</span>
                  <ArrowRight size={18} aria-hidden />
                </Link>
                <Link
                  href={HERO_COPY.secondaryCta.href}
                  className={
                    isPaper
                      ? "inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-surface px-5 text-base font-semibold text-text transition-colors hover:bg-surface-2"
                      : "inline-flex min-h-12 items-center gap-2 rounded-full border border-white/25 px-5 text-base font-semibold text-primary-fg transition-colors hover:bg-white/10"
                  }
                >
                  <Smartphone size={18} aria-hidden />
                  <span>{HERO_COPY.secondaryCta.label}</span>
                </Link>
              </div>
              <p
                className={
                  isPaper
                    ? "text-sm text-muted"
                    : "text-sm text-white/75"
                }
              >
                {HERO_COPY.workflowLine}
              </p>
            </div>

            {isPaper ? (
              <div className="mx-auto max-w-4xl rounded-2xl bg-hero p-4 sm:p-6">
                <HeroFlowCard />
              </div>
            ) : (
              <HeroFlowCard />
            )}
          </div>
        )}
      </div>
    </section>
  );
}
