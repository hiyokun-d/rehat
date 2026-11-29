"use client";
// Interactive 2-exercise showcase ("Satu HP, dua latihan lengan") replacing TERMA's diorama/IoT.
import { Smartphone } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import {
  EXAMPLE_BADGE_TEXT,
  EXERCISE_SHOWCASE,
  SENSOR_FACTS,
} from "@/lib/landing/content";
import { ArmGeometryDiagram } from "./ArmGeometryDiagram";

export function ExerciseShowcase() {
  const [selectedId, setSelectedId] =
    useState<(typeof EXERCISE_SHOWCASE)[number]["id"]>("shoulder-flexion");
  const current =
    EXERCISE_SHOWCASE.find((e) => e.id === selectedId) ?? EXERCISE_SHOWCASE[0];

  return (
    <section
      id="latihan"
      className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-24"
    >
      <div className="mx-auto max-w-3xl space-y-3 text-center">
        <div className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
          TANPA ALAT TAMBAHAN
        </div>
        <h2 className="text-2xl font-semibold leading-[1.15] tracking-tight text-text sm:text-4xl">
          Satu ponsel di rumah. Dua latihan lengan terukur.
        </h2>
        <p className="text-base leading-relaxed text-muted sm:text-lg">
          Memanfaatkan akselerometer dan giroskop bawaan ponsel untuk mengukur
          kemiringan terhadap gravitasi — tanpa kamera wajib, tanpa perangkat IoT
          tambahan.
        </p>
      </div>

      {/* 2-tab switcher */}
      <div className="mt-10 rounded-2xl border border-border bg-surface p-5 sm:p-8">
        <div
          role="tablist"
          aria-label="Pilihan latihan berbasis sensor ponsel"
          className="grid gap-2 sm:grid-cols-2"
        >
          {EXERCISE_SHOWCASE.map((ex) => {
            const active = ex.id === current.id;
            return (
              <button
                key={ex.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedId(ex.id)}
                className={`min-h-12 rounded-xl border px-4 py-3 text-left transition-colors ${
                  active
                    ? "border-primary bg-primary-soft/60 text-text"
                    : "border-border bg-surface-2 text-muted hover:text-text"
                }`}
              >
                <div className="text-xs font-semibold uppercase tracking-[0.1em] text-primary">
                  {ex.id === "shoulder-flexion" ? "Latihan 01" : "Latihan 02"}
                </div>
                <div className="text-base font-semibold text-text">
                  {ex.tabLabel}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid items-center gap-8 border-t border-border pt-6 lg:grid-cols-[240px_1fr]">
          <div className="flex flex-col items-center rounded-xl border border-border bg-surface-2 p-5">
            <ArmGeometryDiagram
              exercise={current.id}
              angleDeg={current.examplePeakDeg}
              limitDeg={current.exampleLimitDeg}
            />
            <div className="mt-3 text-center">
              <div className="text-2xl font-semibold tabular-nums text-text">
                {current.examplePeakDeg}°
              </div>
              <div className="text-xs text-muted tabular-nums">
                batas contoh {current.exampleLimitDeg}°
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-semibold text-text">
                {current.title}
              </h3>
              <Badge tone="warning">{EXAMPLE_BADGE_TEXT}</Badge>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-(--radius-control) border border-border p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-primary">
                  <Smartphone size={14} aria-hidden />
                  <span>Posisi ponsel</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-text">
                  {current.placement}
                </p>
              </div>
              <div className="rounded-(--radius-control) border border-border p-3.5">
                <div className="text-xs font-semibold uppercase tracking-[0.08em] text-primary">
                  Yang diukur
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-text">
                  {current.measured}
                </p>
              </div>
            </div>

            <p className="text-sm text-muted">{current.constraintNote}</p>
          </div>
        </div>
      </div>

      {/* 3 honest sensor facts */}
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {SENSOR_FACTS.map((fact) => (
          <div
            key={fact.title}
            className="rounded-xl border border-border bg-surface p-5"
          >
            <h3 className="text-base font-semibold text-text">{fact.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              {fact.body}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
