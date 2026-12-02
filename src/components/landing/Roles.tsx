"use client";
// Who uses it. One switch, two worlds: the therapist on a laptop, the patient (helped by family)
// on a phone. The content cross-fades with a short blur, items arrive one after another.
import { ArrowRight, Check, LayoutDashboard, Smartphone } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { TransitionLink } from "@/components/fx/TransitionLink";
import { ROLES } from "@/lib/landing/content";
import {
  EASE,
  Eyebrow,
  Glass,
  Heading,
  Reveal,
  Section,
  Segmented,
} from "./kit";

type RoleId = (typeof ROLES)[number]["id"];
const ICON = { therapist: LayoutDashboard, patient: Smartphone } as const;
const DEVICE = {
  therapist: "Melalui dashboard di laptop atau komputer.",
  patient: "Melalui aplikasi di HP.",
} as const;

export function Roles() {
  const [id, setId] = useState<RoleId>("therapist");
  const role = ROLES.find((r) => r.id === id) ?? ROLES[0];
  const Icon = ICON[role.id];
  return (
    <Section id="peran" className="py-20 sm:py-32">
      <div className="flex flex-col items-center text-center">
        <Reveal>
          <Eyebrow>Untuk siapa</Eyebrow>
        </Reveal>
        <Heading className="mt-3 max-w-3xl">
          Dua peran, satu proses rehabilitasi.
        </Heading>
        <p className="mt-3 max-w-xl text-lg leading-relaxed text-muted">
          Terapis menetapkan batas gerak dan meninjau hasil, pasien berlatih
          mandiri di rumah dengan panduan yang jelas.
        </p>
        <Reveal delay={0.1} className="mt-8">
          <Segmented
            name="peran"
            value={id}
            onChange={setId}
            items={ROLES.map((r) => ({ id: r.id, label: r.title }))}
          />
        </Reveal>
      </div>

      <Reveal delay={0.15} className="mt-10">
        <Glass className="overflow-hidden rounded-[2rem]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={role.id}
              initial={{ opacity: 0, y: 14, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -10, filter: "blur(8px)" }}
              transition={{ duration: 0.45, ease: EASE }}
              className="grid gap-8 p-6 sm:p-10 md:grid-cols-[0.9fr_1.1fr] md:gap-12"
            >
              <div className="flex flex-col">
                <span className="grid size-14 place-items-center rounded-2xl bg-primary text-primary-fg">
                  <Icon size={26} aria-hidden />
                </span>
                <h3 className="mt-6 font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
                  {role.title}
                </h3>
                <p className="mt-2 text-lg text-muted">{DEVICE[role.id]}</p>
                <TransitionLink
                  href={role.href}
                  className="group mt-8 inline-flex min-h-12 w-fit items-center gap-2 rounded-full bg-text px-6 font-semibold text-bg transition-transform active:scale-[0.97]"
                >
                  Buka {role.route}
                  <ArrowRight
                    size={17}
                    aria-hidden
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  />
                </TransitionLink>
              </div>
              <ul className="space-y-3">
                {role.points.map((p, i) => (
                  <motion.li
                    key={p}
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      delay: 0.08 + i * 0.07,
                      duration: 0.5,
                      ease: EASE,
                    }}
                    className="flex items-start gap-3 rounded-2xl bg-surface-2/70 p-4"
                  >
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                      <Check size={14} aria-hidden />
                    </span>
                    <span className="text-base leading-relaxed sm:text-lg">
                      {p}
                    </span>
                  </motion.li>
                ))}
              </ul>
            </motion.div>
          </AnimatePresence>
        </Glass>
      </Reveal>
    </Section>
  );
}
