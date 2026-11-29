"use client";
import { ArrowUpRight, Check, Clock } from "lucide-react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import Link from "next/link";
import { useRef } from "react";
import { cn } from "@/lib/cn";
import { ESCALATION, ROLES } from "@/lib/landing/content";
import { Em, Eyebrow, Heading, Reveal, Section } from "./primitives";
// The closed loop between therapist and home, the two roles, and the escalation ladder.
// The token on the ring follows scroll, so the loop is read in order: set -> exercise -> log
// -> review -> set again. Status labels on the ladder say what exists today and what is planned.
import { PhoneDock } from "./world/PhoneDock";

const STEPS = [
  { t: "Atur program + batas", who: "Terapis" },
  { t: "Latihan di rumah", who: "Pasien" },
  { t: "Kejadian + ringkasan", who: "HP → server" },
  { t: "Tinjau + sesuaikan", who: "Terapis" },
];
const R = 120;
const C = 160;

function Ring() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 85%", "end 25%"],
  });
  const p = useSpring(scrollYProgress, { stiffness: 80, damping: 20 });
  const ang = useTransform(p, [0, 1], [-Math.PI / 2, Math.PI * 1.5]);
  const cx = useTransform(ang, (a) => C + R * Math.cos(a));
  const cy = useTransform(ang, (a) => C + R * Math.sin(a));
  const dash = useTransform(p, (v) => `${v * 2 * Math.PI * R} 9999`);
  return (
    <div ref={ref} className="mx-auto w-full max-w-lg">
      {/* Wider than the ring itself so side labels (text-anchor start/end) are never clipped. */}
      <svg
        viewBox="-110 -6 540 336"
        className="w-full"
        role="img"
        aria-label="Lingkaran kerja: terapis atur batas, pasien latihan, kejadian tercatat, terapis meninjau"
      >
        <circle
          cx={C}
          cy={C}
          r={R}
          fill="none"
          stroke="var(--color-border)"
          strokeWidth="2"
        />
        <motion.circle
          cx={C}
          cy={C}
          r={R}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="3"
          strokeLinecap="round"
          style={{ strokeDasharray: dash }}
          transform={`rotate(-90 ${C} ${C})`}
        />
        {STEPS.map((s, i) => {
          const a = -Math.PI / 2 + (i / STEPS.length) * Math.PI * 2;
          const x = C + R * Math.cos(a);
          const y = C + R * Math.sin(a);
          const lx = C + (R + 4) * Math.cos(a);
          const ly = C + (R + 4) * Math.sin(a);
          const anchor =
            Math.abs(Math.cos(a)) < 0.2
              ? "middle"
              : Math.cos(a) > 0
                ? "start"
                : "end";
          const dy = Math.sin(a) < -0.5 ? -28 : Math.sin(a) > 0.5 ? 24 : 4;
          const dx = anchor === "start" ? 14 : anchor === "end" ? -14 : 0;
          return (
            <g key={s.t}>
              <circle
                cx={x}
                cy={y}
                r="8"
                fill="var(--color-surface)"
                stroke="var(--color-ink)"
                strokeWidth="2"
              />
              <text
                x={lx + dx}
                y={ly + dy}
                textAnchor={anchor}
                className="fill-text text-[12px] font-semibold"
              >
                {s.t}
              </text>
              <text
                x={lx + dx}
                y={ly + dy + 14}
                textAnchor={anchor}
                className="fill-muted font-mono text-[10px]"
              >
                {s.who}
              </text>
            </g>
          );
        })}
        <motion.circle r="11" fill="var(--color-accent)" style={{ cx, cy }} />
        <text
          x={C}
          y={C - 4}
          textAnchor="middle"
          className="fill-text font-display text-[20px] font-semibold"
        >
          Ulangi
        </text>
        <text
          x={C}
          y={C + 16}
          textAnchor="middle"
          className="fill-muted font-mono text-[10px]"
        >
          tiap kunjungan / tinjauan
        </text>
      </svg>
    </div>
  );
}

export function LoopSection() {
  return (
    <Section id="peran" className="py-20 sm:py-32">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <Reveal>
          <Eyebrow n="07">Siapa melakukan apa</Eyebrow>
          <Heading className="mt-4">
            Satu lingkaran. <Em>Terapis</Em> tetap memegang kendali.
          </Heading>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">
            Rehat tidak mengubah program sendiri dan tidak mendiagnosis. Data
            dari rumah kembali ke terapis, lalu terapis yang memutuskan langkah
            berikutnya.
          </p>
          <PhoneDock mode="peran" className="mt-8 hidden h-64 w-40 lg:block" />
        </Reveal>
        <Reveal delay={0.08}>
          <Ring />
        </Reveal>
      </div>

      <div className="mt-14 grid gap-4 md:grid-cols-2">
        {ROLES.map((r, i) => (
          <Reveal key={r.id} delay={i * 0.06}>
            <Link
              data-tilt
              href={r.href}
              className={cn(
                "group block h-full rounded-[1.4rem] border p-6 transition-colors sm:p-7",
                i === 0
                  ? "border-ink-line bg-ink text-on-ink hover:bg-ink-2"
                  : "border-border bg-surface hover:bg-surface-2",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div
                    className={cn(
                      "font-mono text-xs",
                      i === 0 ? "text-primary-on-ink/70" : "text-primary",
                    )}
                  >
                    {r.route}
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-semibold tracking-[-0.02em]">
                    {r.title}
                  </h3>
                </div>
                <ArrowUpRight
                  size={22}
                  aria-hidden
                  className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                />
              </div>
              <ul className="mt-5 space-y-2.5">
                {r.points.map((pt) => (
                  <li key={pt} className="flex gap-2.5 leading-snug">
                    <Check
                      size={18}
                      aria-hidden
                      className={cn(
                        "mt-0.5 shrink-0",
                        i === 0 ? "text-primary-on-ink" : "text-primary",
                      )}
                    />
                    <span className={i === 0 ? "text-white/85" : "text-muted"}>
                      {pt}
                    </span>
                  </li>
                ))}
              </ul>
            </Link>
          </Reveal>
        ))}
      </div>

      <Reveal className="mt-16">
        <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">
          Tangga eskalasi
        </h3>
        <p className="mt-2 max-w-2xl text-muted">
          Setiap langkah berbunyi &quot;berdasarkan batas yang diatur terapis
          Anda&quot;, bukan penilaian medis oleh aplikasi.
        </p>
      </Reveal>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ESCALATION.map((e, i) => {
          const live = e.status.startsWith("Berjalan");
          return (
            <Reveal key={e.level} delay={i * 0.05}>
              <div
                className="relative h-full overflow-hidden rounded-[1.2rem] border border-border bg-surface p-5"
                style={{ marginTop: `${i * 0}px` }}
              >
                <div
                  className="absolute inset-x-0 bottom-0 bg-primary/10"
                  style={{ height: `${(i + 1) * 12}%` }}
                  aria-hidden
                />
                <div className="relative">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-semibold text-primary">
                      {e.level}
                    </span>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
                        live
                          ? "bg-success-soft text-success"
                          : "bg-surface-2 text-muted",
                      )}
                    >
                      {live ? (
                        <Check size={12} aria-hidden />
                      ) : (
                        <Clock size={12} aria-hidden />
                      )}
                      {e.status}
                    </span>
                  </div>
                  <div className="mt-3 font-semibold">{e.title}</div>
                  <p className="mt-1 text-sm leading-relaxed text-muted">
                    {e.body}
                  </p>
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}
