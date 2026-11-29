"use client";
// The rules the product lives by, as a bento grid: one big card for the rule that matters most
// (limits come from the therapist), smaller cards for the rest, and the escalation ladder as a
// full-width strip. Each card has a small flat animation that shows the rule instead of only
// saying it. Animations loop slowly and stop for reduced motion (MotionRoot).
import { CloudUpload, Pause, Signal, Smartphone } from "lucide-react";
import { motion, useInView, useReducedMotionConfig } from "motion/react";
import { useRef } from "react";
import { cn } from "@/lib/cn";
import { DEMO_ENVELOPE, ESCALATION, PRINCIPLES } from "@/lib/landing/content";
import {
  Eyebrow,
  Glass,
  Heading,
  IllustrativeTag,
  Reveal,
  Section,
} from "./kit";

const LOOP = { repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" } as const;

/**
 * Endless loops run only while the drawing is on screen, and never in lite / reduced motion.
 * Before this they ran all the time, offscreen too (measured: a big part of the landing page's
 * idle CPU on a throttled phone).
 */
function useLoop<T extends Element>() {
  const ref = useRef<T>(null);
  const seen = useInView(ref, { margin: "80px" });
  const reduce = useReducedMotionConfig();
  return [ref, seen && !reduce] as const;
}

/**
 * Shoulder flexion seen from the side: a seated person, arm hanging down (0°), rising forward
 * (90° = level) and up. A phone is strapped to the upper arm (screen, camera dot, strap) so it
 * is recognisable as a phone. Red line = the therapist's limit; the red wedge = over the limit.
 * Flat SVG, rotate only.
 */
function LimitArt() {
  const [ref, live] = useLoop<SVGSVGElement>();
  const reduce = !live;
  const lim = DEMO_ENVELOPE.maxAngleDeg;
  const P = { x: 92, y: 110 }; // shoulder
  const L = 84; // arm length
  // θ = 0 hangs straight down, 90 points forward (right), 180 straight up.
  const pt = (deg: number, r: number) => {
    const a = (deg * Math.PI) / 180;
    return { x: P.x + r * Math.sin(a), y: P.y + r * Math.cos(a) };
  };
  const R = L + 16;
  const p0 = pt(0, R);
  const pl = pt(lim, R + 6);
  const pEnd = pt(165, R);
  const wedgeEnd = pt(165, R + 6);
  return (
    <svg ref={ref} viewBox="0 0 240 226" className="h-full w-full" aria-hidden>
      <title>Lengan dengan HP terikat, naik melewati batas terapis</title>
      {/* over-the-limit zone */}
      <path
        d={`M${P.x},${P.y} L${pl.x},${pl.y} A${R + 6},${R + 6} 0 0 0 ${wedgeEnd.x},${wedgeEnd.y} Z`}
        className="fill-danger/15"
      />
      {/* range of motion */}
      <path
        d={`M${p0.x},${p0.y} A${R},${R} 0 0 0 ${pEnd.x},${pEnd.y}`}
        fill="none"
        strokeDasharray="2 6"
        strokeLinecap="round"
        className="stroke-muted/50"
        strokeWidth={2}
      />
      <line
        x1={P.x}
        y1={P.y}
        x2={pl.x}
        y2={pl.y}
        strokeWidth={3}
        strokeLinecap="round"
        className="stroke-danger"
      />
      <text
        x={pl.x}
        y={pl.y + 18}
        textAnchor="end"
        className="fill-danger text-[12px] font-semibold"
      >
        batas {lim}°
      </text>
      <text
        x={pt(130, R - 26).x}
        y={pt(130, R - 26).y}
        textAnchor="middle"
        className="fill-danger text-[10px] font-semibold"
      >
        lewat batas
      </text>

      {/* person, side view, seated: head, neck, torso, thigh */}
      <g className="fill-text/85">
        <circle cx={P.x - 6} cy={P.y - 44} r={17} />
        <rect x={P.x - 12} y={P.y - 30} width={12} height={14} rx={4} />
        <rect x={P.x - 26} y={P.y - 18} width={38} height={88} rx={16} />
        <rect x={P.x - 26} y={P.y + 52} width={78} height={22} rx={11} />
      </g>

      {/* arm + phone. motion resolves an SVG transform origin against the element's own bbox,
          so the arm is drawn from (0,0) in a translated group: bbox x-centre and top = shoulder.
          Negative rotate = counter-clockwise on screen: down -> forward -> up. */}
      <g transform={`translate(${P.x} ${P.y})`}>
        <motion.g
          style={{ originX: 0.5, originY: 0 }}
          initial={{ rotate: 0 }}
          animate={
            reduce ? { rotate: -60 } : { rotate: [-8, -70, -108, -70, -8] }
          }
          transition={reduce ? { duration: 0.6 } : { duration: 5, ...LOOP }}
        >
          <line
            x1={0}
            y1={0}
            x2={0}
            y2={L}
            strokeWidth={18}
            strokeLinecap="round"
            className="stroke-primary"
          />
          {/* strap */}
          <rect
            x={-13}
            y={30}
            width={26}
            height={8}
            rx={3}
            className="fill-text/40"
          />
          {/* phone: body, screen, camera dot */}
          <rect
            x={-12}
            y={14}
            width={24}
            height={42}
            rx={5}
            className="fill-text"
          />
          <rect
            x={-9}
            y={20}
            width={18}
            height={31}
            rx={2.5}
            className="fill-series-1"
          />
          <circle cx={0} cy={17} r={1.4} className="fill-surface" />
          <path
            d="M-6 38 L-2 38 L0 33 L3 43 L5 38 L7 38"
            fill="none"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-white"
          />
        </motion.g>
      </g>
      <circle cx={P.x} cy={P.y} r={10} className="fill-text" />
    </svg>
  );
}

function SignalArt() {
  const [ref, live] = useLoop<HTMLDivElement>();
  const t = live ? { duration: 4, ...LOOP } : { duration: 0.3 };
  return (
    <div ref={ref} className="flex items-center gap-4" aria-hidden>
      <motion.span
        className="grid size-12 place-items-center rounded-2xl bg-success-soft text-success"
        animate={live ? { opacity: [1, 1, 0.25, 0.25, 1] } : { opacity: 1 }}
        transition={t}
      >
        <Signal size={22} />
      </motion.span>
      <span className="h-px flex-1 bg-border" />
      <motion.span
        className="grid size-12 place-items-center rounded-2xl bg-warning-soft text-warning"
        animate={
          live
            ? { scale: [0.8, 0.8, 1, 1, 0.8], opacity: [0.3, 0.3, 1, 1, 0.3] }
            : { scale: 1, opacity: 1 }
        }
        transition={t}
      >
        <Pause size={22} />
      </motion.span>
    </div>
  );
}

function QueueArt() {
  const [ref, live] = useLoop<HTMLDivElement>();
  return (
    <div ref={ref} className="flex items-center gap-3" aria-hidden>
      <div className="flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="h-8 w-5 rounded-md bg-primary"
            animate={
              live
                ? { x: [0, 0, 64], opacity: [1, 1, 0] }
                : { x: 0, opacity: 1 }
            }
            transition={
              live
                ? { duration: 3, delay: i * 0.35, ...LOOP }
                : { duration: 0.3 }
            }
          />
        ))}
      </div>
      <span className="h-px flex-1 bg-border" />
      <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
        <CloudUpload size={22} />
      </span>
    </div>
  );
}

function SummaryArt() {
  return (
    <div
      className="grid grid-cols-[1fr_auto_1fr] items-center gap-3"
      aria-hidden
    >
      <svg viewBox="0 0 100 40" className="h-12 w-full">
        <title>Data mentah</title>
        <path
          d="M0,20 L5,8 L10,30 L15,12 L20,26 L25,4 L30,34 L35,14 L40,24 L45,6 L50,30 L55,10 L60,28 L65,16 L70,32 L75,8 L80,24 L85,12 L90,30 L95,18 L100,22"
          fill="none"
          strokeWidth={1.5}
          className="stroke-muted/50"
        />
      </svg>
      <span className="text-muted">→</span>
      <div className="space-y-1.5">
        {["w-full", "w-3/4", "w-1/2"].map((w) => (
          <div key={w} className={cn("h-2.5 rounded-full bg-primary/70", w)} />
        ))}
      </div>
    </div>
  );
}

function SeparateArt() {
  return (
    <div className="space-y-3" aria-hidden>
      {[
        { label: "Sesi selesai", w: "70%", cls: "bg-series-1" },
        { label: "Sudut & kecepatan", w: "45%", cls: "bg-series-3" },
      ].map((b, i) => (
        <div key={b.label}>
          <div className="mb-1 text-xs text-muted">{b.label}</div>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-2">
            <motion.div
              className={cn("h-full rounded-full", b.cls)}
              initial={{ width: 0 }}
              whileInView={{ width: b.w }}
              viewport={{ once: true }}
              transition={{
                duration: 1.2,
                delay: 0.2 + i * 0.2,
                ease: [0.16, 1, 0.3, 1],
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function Card({
  title,
  body,
  art,
  className,
  delay = 0,
}: {
  title: string;
  body: string;
  art: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <Reveal delay={delay} className={className}>
      <motion.div
        whileHover={{ y: -4 }}
        transition={{ type: "spring", stiffness: 300, damping: 24 }}
        className="h-full"
      >
        <Glass
          spot
          className="flex h-full flex-col gap-6 rounded-[1.75rem] p-6 sm:p-7"
        >
          <div className="flex-1">{art}</div>
          <div>
            <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">
              {title}
            </h3>
            <p className="mt-2 leading-relaxed text-muted">{body}</p>
          </div>
        </Glass>
      </motion.div>
    </Reveal>
  );
}

export function Principles() {
  const [limits, monitored, adherence, minimal] = PRINCIPLES;
  return (
    <Section id="prinsip" className="py-20 sm:py-32">
      <div className="mx-auto max-w-3xl text-center">
        <Reveal>
          <Eyebrow>Prinsip</Eyebrow>
        </Reveal>
        <Heading className="mt-3">
          Aplikasi menjaga batas. Terapis yang menentukannya.
        </Heading>
      </div>

      <div className="mt-14 grid gap-4 sm:mt-20 md:grid-cols-6">
        <Reveal className="md:col-span-4 md:row-span-2">
          <motion.div
            whileHover={{ y: -4 }}
            transition={{ type: "spring", stiffness: 300, damping: 24 }}
            className="h-full"
          >
            <Glass
              spot
              className="grid h-full gap-6 rounded-[1.75rem] p-6 sm:grid-cols-[1fr_1.1fr] sm:items-center sm:p-9"
            >
              <div>
                <h3 className="font-display text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">
                  {limits.title}
                </h3>
                <p className="mt-3 text-lg leading-relaxed text-muted">
                  {limits.body}
                </p>
                <IllustrativeTag className="mt-5" />
              </div>
              <figure className="mx-auto w-full max-w-xs">
                <div className="aspect-[240/226]">
                  <LimitArt />
                </div>
                <figcaption className="mt-2 flex items-center justify-center gap-2 text-sm text-muted">
                  <Smartphone size={15} aria-hidden className="text-primary" />
                  HP diikat di lengan atas, layar menghadap keluar
                </figcaption>
              </figure>
            </Glass>
          </motion.div>
        </Reveal>
        <Card
          className="md:col-span-2"
          title={monitored.title}
          body={monitored.body}
          art={<SignalArt />}
          delay={0.08}
        />
        <Card
          className="md:col-span-2"
          title="Offline lebih dulu"
          body="Ringkasan disimpan di HP dan dikirim saat ada internet. Keputusan keselamatan tidak pernah menunggu server."
          art={<QueueArt />}
          delay={0.12}
        />
        <Card
          className="md:col-span-3"
          title={minimal.title}
          body={minimal.body}
          art={<SummaryArt />}
        />
        <Card
          className="md:col-span-3"
          title={adherence.title}
          body={adherence.body}
          art={<SeparateArt />}
          delay={0.08}
        />

        {/* Escalation ladder */}
        <Reveal className="md:col-span-6">
          <Glass className="rounded-[1.75rem] p-6 sm:p-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-display text-xl font-semibold tracking-[-0.02em]">
                Eskalasi bertingkat
              </h3>
              <span className="text-sm text-muted">
                Ambang waktu adalah contoh, bukan nilai klinis.
              </span>
            </div>
            <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {ESCALATION.map((e, i) => {
                const live = e.status !== "Rencana";
                return (
                  <motion.li
                    key={e.level}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{
                      delay: i * 0.1,
                      duration: 0.7,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={cn(
                      "rounded-2xl p-4",
                      live
                        ? "bg-primary-soft/70"
                        : "border border-dashed border-border",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-primary">
                        {e.level}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-medium",
                          live
                            ? "bg-success-soft text-success"
                            : "bg-surface-2 text-muted",
                        )}
                      >
                        {e.status}
                      </span>
                    </div>
                    <div className="mt-2 font-semibold">{e.title}</div>
                    <p className="mt-1 text-sm leading-relaxed text-muted">
                      {e.body}
                    </p>
                  </motion.li>
                );
              })}
            </ol>
          </Glass>
        </Reveal>
      </div>
    </Section>
  );
}
