"use client";
import { Check, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Tabs } from "@/components/ui/Tabs";
import { cn } from "@/lib/cn";
import { PROBLEM_NOTE, PROBLEMS } from "@/lib/landing/content";
import { Em, Eyebrow, Heading, Reveal, Section } from "./primitives";
// "Why": three gaps in home rehab, each with a small diagram that switches between
// "without Rehat" and "with Rehat" so the reader sees what changes, not just reads it.
import { PhoneDock } from "./world/PhoneDock";
import { tellPhone } from "./world/phoneBus";

type Mode = "before" | "after";

function BlindArt({ on }: { on: boolean }) {
  // Clinic visit -> two weeks at home -> next visit. With Rehat the gap fills with sessions.
  const days = Array.from({ length: 12 }, (_, i) => i);
  return (
    <svg
      viewBox="0 0 320 110"
      className="w-full"
      role="img"
      aria-label="Garis waktu antara dua kunjungan klinik"
    >
      <line
        x1="40"
        y1="60"
        x2="280"
        y2="60"
        stroke="var(--color-border)"
        strokeWidth="2"
        strokeDasharray={on ? "0" : "4 6"}
      />
      {[40, 280].map((x) => (
        <g key={x}>
          <circle cx={x} cy="60" r="9" fill="var(--color-text)" />
          <text
            x={x}
            y="92"
            textAnchor="middle"
            className="fill-muted font-mono text-[9px]"
          >
            kunjungan
          </text>
        </g>
      ))}
      {days.map((d) => {
        const x = 62 + d * 18.5;
        const breach = d === 4 || d === 9;
        const skipped = d === 7;
        return (
          <motion.g
            key={d}
            initial={false}
            animate={{ opacity: on ? 1 : 0, y: on ? 0 : 8 }}
            transition={{ delay: on ? d * 0.04 : 0 }}
          >
            <rect
              x={x - 6}
              y={skipped ? 54 : 36}
              width="12"
              height={skipped ? 12 : 24}
              rx="3"
              fill={
                breach
                  ? "var(--color-danger)"
                  : skipped
                    ? "var(--color-surface-2)"
                    : "var(--color-primary)"
              }
              stroke={skipped ? "var(--color-border)" : "none"}
            />
          </motion.g>
        );
      })}
      <motion.text
        x="160"
        y="30"
        textAnchor="middle"
        initial={false}
        animate={{ opacity: on ? 0 : 1 }}
        className="fill-muted font-mono text-[10px]"
      >
        tidak terlihat
      </motion.text>
    </svg>
  );
}

function LimitArt({ on }: { on: boolean }) {
  const cx = 160;
  const cy = 96;
  const p = (a: number, r: number) => ({
    x: cx - r * Math.cos((a * Math.PI) / 180),
    y: cy - r * Math.sin((a * Math.PI) / 180),
  });
  const lim = p(110, 80);
  const arm = p(on ? 96 : 128, 72);
  return (
    <svg
      viewBox="0 0 320 110"
      className="w-full"
      role="img"
      aria-label="Busur sudut dengan garis batas terapis"
    >
      <path
        d={`M${p(0, 80).x},${cy} A80,80 0 0,1 ${p(180, 80).x},${cy}`}
        fill="none"
        stroke="var(--color-border)"
        strokeWidth="2"
      />
      <motion.line
        x1={cx}
        y1={cy}
        x2={lim.x}
        y2={lim.y}
        stroke="var(--color-danger)"
        strokeWidth="2"
        strokeDasharray="5 4"
        initial={false}
        animate={{ opacity: on ? 1 : 0.15 }}
      />
      <motion.line
        x1={cx}
        y1={cy}
        initial={false}
        animate={{ x2: arm.x, y2: arm.y }}
        transition={{ type: "spring", stiffness: 90, damping: 12 }}
        stroke={on ? "var(--color-primary)" : "var(--color-muted)"}
        strokeWidth="7"
        strokeLinecap="round"
      />
      <circle cx={cx} cy={cy} r="6" fill="var(--color-text)" />
      <motion.text
        x={lim.x - 4}
        y={lim.y - 8}
        textAnchor="end"
        initial={false}
        animate={{ opacity: on ? 1 : 0 }}
        className="fill-danger font-mono text-[10px]"
      >
        batas terapis
      </motion.text>
    </svg>
  );
}

function NoiseArt({ on }: { on: boolean }) {
  const pts = Array.from({ length: 64 }, (_, i) => {
    const x = 20 + i * 4.4;
    const y =
      55 +
      Math.sin(i * 0.9) * 18 +
      Math.sin(i * 2.7) * 9 +
      Math.cos(i * 5.1) * 6;
    // Round: Math.sin/cos can differ by a last bit between the server's and the browser's V8,
    // which would make the points string a hydration mismatch.
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  const bars = [
    { l: "sesi", v: 5, c: "var(--color-primary)" },
    { l: "lewat batas", v: 1, c: "var(--color-danger)" },
    { l: "ditunda", v: 1, c: "var(--color-warning)" },
  ];
  return (
    <svg
      viewBox="0 0 320 110"
      className="w-full"
      role="img"
      aria-label="Data mentah berubah menjadi ringkasan"
    >
      {/* Plain SVG + CSS transform: Motion rewrote the points attribute differently on the
          server and the client (hydration mismatch), so keep points static and animate the
          transform instead. */}
      <polyline
        points={pts}
        fill="none"
        stroke="var(--color-muted)"
        strokeWidth="1.2"
        style={{
          opacity: on ? 0 : 0.8,
          transform: on ? "scaleY(0.2)" : "scaleY(1)",
          transformOrigin: "50% 55px",
          transformBox: "fill-box",
          transition: "opacity 0.3s ease, transform 0.3s ease",
        }}
      />
      {bars.map((b, i) => (
        <motion.g
          key={b.l}
          initial={false}
          animate={{ opacity: on ? 1 : 0 }}
          transition={{ delay: on ? 0.15 + i * 0.08 : 0 }}
        >
          <text
            x={40 + i * 95}
            y="34"
            className="fill-text font-mono text-[22px]"
          >
            {b.v}
          </text>
          <rect
            x={40 + i * 95}
            y="48"
            width={18 + b.v * 12}
            height="8"
            rx="4"
            fill={b.c}
          />
          <text
            x={40 + i * 95}
            y="76"
            className="fill-muted font-mono text-[9px]"
          >
            {b.l}
          </text>
        </motion.g>
      ))}
    </svg>
  );
}

const ART = { blind: BlindArt, limit: LimitArt, noise: NoiseArt } as const;

export function ProblemSection() {
  const [mode, setMode] = useState<Mode>("before");
  const on = mode === "after";
  useEffect(() => tellPhone({ problem: mode }), [mode]);
  return (
    <Section id="masalah" className="py-20 sm:py-32">
      <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Reveal>
            <Eyebrow n="01">Masalah</Eyebrow>
            <Heading className="mt-5">
              Latihan pindah ke rumah. <Em>Pengawasannya</Em> tertinggal di
              klinik.
            </Heading>
            {/* The companion phone sits beside the controls (not under them) so the whole
                sticky column fits on short laptop screens. */}
            <div className="mt-6 flex items-start justify-between gap-6">
              <div>
                <p className="max-w-md text-lg leading-relaxed text-muted">
                  Tiga celah yang kami rancang untuk ditutup. Bandingkan
                  keduanya.
                </p>
                <div className="mt-5">
                  <Tabs
                    items={[
                      { id: "before", label: "Tanpa Rehat" },
                      { id: "after", label: "Dengan Rehat" },
                    ]}
                    value={mode}
                    onChange={setMode}
                  />
                </div>
                <p className="mt-5 max-w-sm font-mono text-xs leading-relaxed text-muted">
                  {PROBLEM_NOTE}
                </p>
              </div>
              <PhoneDock
                mode="masalah"
                className="hidden h-48 w-24 shrink-0 lg:block"
              />
            </div>
          </Reveal>
        </div>
        <div className="space-y-5">
          {PROBLEMS.map((p, i) => {
            const Art = ART[p.id];
            return (
              <Reveal key={p.id} delay={i * 0.06}>
                <article
                  data-tilt
                  className={cn(
                    "group rounded-[1.4rem] border p-6 backdrop-blur-sm transition-[box-shadow,border-color,background-color] duration-300 hover:shadow-(--shadow-card) sm:p-7",
                    on
                      ? "border-primary/30 bg-surface"
                      : "border-border bg-surface/90",
                  )}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-xs uppercase tracking-[0.14em] text-muted">
                      <span className="tabular-nums">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span aria-hidden> · </span>
                      {p.kicker}
                    </span>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.1em]",
                        on
                          ? "bg-primary-soft text-primary-hover"
                          : "bg-surface-2 text-muted",
                      )}
                    >
                      {on ? (
                        <Check size={12} aria-hidden />
                      ) : (
                        <X size={12} aria-hidden />
                      )}
                      {on ? "Dengan Rehat" : "Tanpa Rehat"}
                    </span>
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-semibold leading-tight tracking-[-0.02em]">
                    {p.title}
                  </h3>
                  <div
                    data-on={on}
                    className={cn(
                      "problem-art my-5 rounded-xl p-3 transition-colors duration-300",
                      on ? "bg-primary-soft/40" : "bg-bg/70",
                    )}
                  >
                    {/* Only the drawing dims; the words stay at full contrast. */}
                    <div
                      className={cn(
                        "transition-opacity duration-300",
                        on ? "opacity-100" : "problem-art-dim",
                      )}
                    >
                      <Art on={on} />
                    </div>
                  </div>
                  <p className="leading-relaxed text-muted">{p.body}</p>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </Section>
  );
}
