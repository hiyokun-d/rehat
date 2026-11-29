"use client";
// FAQ: heading pinned on the left (wide screens), answers open with a smooth height spring.
// Under the heading: what we have NOT measured yet, so nobody reads a number we do not have.
import { Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { FAQ_ITEMS, VALIDATION_METRICS } from "@/lib/landing/content";
import { EASE, Eyebrow, Heading, Reveal, Section } from "./kit";

export function Faq() {
  const [open, setOpen] = useState<string | null>(FAQ_ITEMS[0].id);
  return (
    <Section id="pertanyaan" className="py-20 sm:py-32">
      <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:h-fit">
          <Reveal>
            <Eyebrow>Pertanyaan</Eyebrow>
          </Reveal>
          <Heading className="mt-3">Yang sering ditanyakan.</Heading>
          <Reveal delay={0.1}>
            <div className="mt-8 rounded-[1.5rem] border border-dashed border-border p-5">
              <div className="text-sm font-semibold">Belum diukur</div>
              <p className="mt-1 text-sm text-muted">
                Kami akan melaporkan angka uji kami sendiri. Uji pada orang
                sehat tidak membuktikan apa pun untuk pasien stroke.
              </p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {VALIDATION_METRICS.map((m) => (
                  <li
                    key={m.name}
                    title={m.formula}
                    className="rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-muted"
                  >
                    {m.name}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>

        <ul className="divide-y divide-border/80 border-y border-border/80">
          {FAQ_ITEMS.map((f, i) => {
            const on = open === f.id;
            return (
              <motion.li
                key={f.id}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, ease: EASE, delay: i * 0.04 }}
              >
                <h3>
                  <button
                    type="button"
                    aria-expanded={on}
                    aria-controls={`faq-${f.id}`}
                    onClick={() => setOpen(on ? null : f.id)}
                    className="flex w-full items-center justify-between gap-4 py-6 text-left"
                  >
                    <span className="font-display text-lg font-semibold tracking-[-0.015em] sm:text-xl">
                      {f.question}
                    </span>
                    <motion.span
                      animate={{ rotate: on ? 45 : 0 }}
                      transition={{
                        type: "spring",
                        stiffness: 400,
                        damping: 26,
                      }}
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-300",
                        on
                          ? "bg-primary text-primary-fg"
                          : "bg-surface-2 text-text",
                      )}
                    >
                      <Plus size={18} aria-hidden />
                    </motion.span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.div
                      id={`faq-${f.id}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.45, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <p className="max-w-2xl pb-6 text-base leading-relaxed text-muted sm:text-lg">
                        {f.answer}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
}
