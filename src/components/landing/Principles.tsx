"use client";
// Principles and the escalation ladder. Two plain cards show what the server keeps and why
// activity is not a recovery score; the ladder states which response levels run today and which
// are still plans. Each card has a small flat animation that shows the rule instead of only
// saying it. Motion stops for reduced motion (MotionRoot).
import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import { ESCALATION, PRINCIPLES } from "@/lib/landing/content";
import { Eyebrow, Glass, Heading, Reveal, Section } from "./kit";

/** Raw sensor stream becomes a short list of stored facts. */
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

/** Activity and movement measurements are kept as separate tracks. */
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
  const [minimal, adherence] = PRINCIPLES;
  return (
    <Section id="prinsip" className="py-20 sm:py-32">
      <div className="mx-auto max-w-3xl text-center">
        <Reveal>
          <Eyebrow>Prinsip</Eyebrow>
        </Reveal>
        <Heading className="mt-3">Peringatan diberikan secara bertahap</Heading>
      </div>

      <div className="mt-14 grid gap-4 sm:mt-20 md:grid-cols-2">
        <Card title={minimal.title} body={minimal.body} art={<SummaryArt />} />
        <Card
          title={adherence.title}
          body={adherence.body}
          art={<SeparateArt />}
          delay={0.08}
        />
      </div>

      {/* L1 and L2 run in the prototype; L3 and L4 are plans. */}
      <Reveal className="mt-4">
        <Glass className="rounded-[1.75rem] p-6 sm:p-8">
          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ESCALATION.map((e, i) => {
              const live = e.status.startsWith("Berjalan");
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
    </Section>
  );
}
