"use client";
// Principles, what we have and have not measured, the papers behind the page, FAQ and the end.
import { BookOpen } from "lucide-react";
import { useState } from "react";
import { Disclosure } from "@/components/ui/Disclosure";
import { cn } from "@/lib/cn";
import {
  FAQ_ITEMS,
  FOOTER_COPY,
  PRINCIPLES,
  REFERENCES,
  VALIDATION_METRICS,
} from "@/lib/landing/content";
import { DeviceCtas } from "./DeviceCtas";
import { Em, Eyebrow, Heading, Reveal, Section } from "./primitives";
import { PhoneDock } from "./world/PhoneDock";

export function TrustSection() {
  // References are read one at a time by default. The numbered chips are the "check the others"
  // control and "Semua" keeps the full list available for anyone who wants the overview.
  const [activeRef, setActiveRef] = useState<string>(REFERENCES[0].id);
  const showAll = activeRef === "all";
  const shown = showAll
    ? REFERENCES
    : REFERENCES.filter((r) => r.id === activeRef);
  return (
    <>
      <Section id="prinsip" className="py-20 sm:py-28">
        <div className="grid items-end gap-6 lg:grid-cols-[1fr_8rem]">
          <Reveal>
            <Eyebrow n="08">Prinsip yang tidak kami tawar</Eyebrow>
            <Heading className="mt-4 max-w-3xl">
              Jujur soal apa yang <Em>bisa</Em> dan belum bisa.
            </Heading>
          </Reveal>
          <PhoneDock mode="prinsip" className="hidden h-48 lg:block" />
        </div>
        <div className="mt-10 grid gap-px overflow-hidden rounded-[1.4rem] border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {PRINCIPLES.map((p, i) => (
            <Reveal key={p.title} delay={i * 0.05} className="h-full">
              <div className="h-full bg-surface p-6">
                <div className="font-mono text-xs text-primary">0{i + 1}</div>
                <div className="mt-3 font-display text-xl font-semibold leading-snug tracking-[-0.015em]">
                  {p.title}
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {p.body}
                </p>
              </div>
            </Reveal>
          ))}
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          <Reveal>
            <div
              data-tilt
              className="h-full rounded-[1.4rem] border border-ink-line bg-ink p-6 text-on-ink"
            >
              <h3 className="font-display text-xl font-semibold">
                Yang akan kami ukur sendiri
              </h3>
              <p className="mt-1 text-sm text-white/60">
                Teman tim sehat, repetisi benar dan sengaja lewat batas,
                dibandingkan dengan video. Hasilnya belum ada.
              </p>
              <table className="mt-4 w-full text-left text-sm">
                <tbody>
                  {VALIDATION_METRICS.map((m) => (
                    <tr key={m.name} className="border-t border-white/10">
                      <td className="py-2 pr-2">{m.name}</td>
                      <td className="py-2 pr-2 font-mono text-xs text-primary-on-ink/80">
                        {m.formula}
                      </td>
                      <td className="py-2 text-right text-xs text-warning-on-ink">
                        {m.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-white/50">
                Uji pada orang sehat tidak membuktikan apa pun untuk pasien
                stroke.
              </p>
            </div>
          </Reveal>
          <Reveal delay={0.06}>
            <div
              data-tilt
              className="h-full rounded-[1.4rem] border border-border bg-surface p-6"
            >
              <h3 className="flex items-center gap-2 font-display text-xl font-semibold">
                <BookOpen size={20} aria-hidden className="text-primary" />
                Rujukan di balik halaman ini
              </h3>
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={showAll}
                  onClick={() => setActiveRef("all")}
                  className={cn(
                    "min-h-8 rounded-full border px-2.5 font-mono text-[0.7rem] transition-colors",
                    showAll
                      ? "border-primary bg-primary text-primary-fg"
                      : "border-border bg-surface text-muted hover:text-text",
                  )}
                >
                  Semua
                </button>
                {REFERENCES.map((r, i) => {
                  const on = activeRef === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      aria-pressed={on}
                      aria-label={`Rujukan ${i + 1}`}
                      onClick={() => setActiveRef(r.id)}
                      className={cn(
                        "min-h-8 rounded-full border px-2.5 font-mono text-[0.7rem] tabular-nums transition-colors",
                        on
                          ? "border-primary bg-primary text-primary-fg"
                          : "border-border bg-surface text-muted hover:text-text",
                      )}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </button>
                  );
                })}
                <span className="ml-auto font-mono text-[0.7rem] text-muted">
                  {showAll
                    ? `${REFERENCES.length} rujukan`
                    : `1 / ${REFERENCES.length}`}
                </span>
              </div>
              <ol className="mt-4 space-y-3">
                {shown.map((r) => (
                  <li key={r.id} className="text-sm leading-relaxed">
                    <div className="text-text">{r.cite}</div>
                    <div className="mt-0.5 flex flex-wrap gap-x-3 font-mono text-[0.7rem] text-muted">
                      {r.doi && <span>doi:{r.doi}</span>}
                      <span>{r.usedFor}</span>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </Reveal>
        </div>
      </Section>

      <Section id="pertanyaan" className="py-16 sm:py-24">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <Eyebrow n="09">Pertanyaan</Eyebrow>
            <Heading className="mt-4">Yang biasanya ditanyakan.</Heading>
          </Reveal>
          <div className="space-y-3">
            {FAQ_ITEMS.map((f) => (
              <Disclosure key={f.id} title={f.question}>
                <p className="leading-relaxed text-muted">{f.answer}</p>
              </Disclosure>
            ))}
          </div>
        </div>
      </Section>

      <Section className="pb-10">
        <Reveal>
          <div className="relative overflow-hidden rounded-[1.8rem] bg-ink px-6 py-14 text-center text-on-ink sm:px-12 sm:py-20">
            <Heading className="mx-auto max-w-3xl text-white">
              Mulai dari satu pasien dan <Em>satu ponsel</Em>.
            </Heading>
            <div className="mt-8 flex justify-center">
              <DeviceCtas dark />
            </div>
          </div>
        </Reveal>
        <footer className="mt-8 flex flex-col gap-2 border-t border-border pt-6 text-sm text-muted sm:flex-row sm:justify-between">
          <span>{FOOTER_COPY.line}</span>
          <span className="max-w-xl sm:text-right">
            {FOOTER_COPY.disclaimer}
          </span>
        </footer>
      </Section>
    </>
  );
}
