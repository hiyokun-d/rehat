"use client";
// The "why", told as one paragraph that lights up word by word while you scroll, then the three
// gaps as a row of glass cards (swipeable on phones, a staggered row on wide screens).
import { EyeOff, Hand, ListFilter } from "lucide-react";
import { cn } from "@/lib/cn";
import { PROBLEM_NOTE, PROBLEMS, STATEMENT } from "@/lib/landing/content";
import { Eyebrow, Glass, Reveal, ScrollText, Section } from "./kit";

const ICONS = { blind: EyeOff, limit: Hand, noise: ListFilter } as const;

export function Statement() {
  return (
    <Section id="masalah" className="py-24 sm:py-40">
      <Reveal>
        <Eyebrow>Masalahnya</Eyebrow>
      </Reveal>
      <ScrollText
        text={STATEMENT}
        className="mt-5 max-w-5xl font-display text-[1.75rem] font-semibold leading-[1.18] tracking-[-0.03em] sm:text-5xl sm:leading-[1.1]"
      />

      <div className="-mx-4 mt-16 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 no-scrollbar sm:mx-0 sm:mt-24 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
        {PROBLEMS.map((p, i) => {
          const Icon = ICONS[p.id];
          return (
            <Reveal
              key={p.id}
              delay={i * 0.1}
              className={cn(
                "w-[82%] shrink-0 snap-center sm:w-auto",
                i === 1 && "sm:mt-12",
                i === 2 && "sm:mt-24",
              )}
            >
              <Glass spot className="h-full rounded-[1.75rem] p-6 sm:p-7">
                <span className="grid size-11 place-items-center rounded-2xl bg-primary-soft text-primary">
                  <Icon size={20} aria-hidden />
                </span>
                <div className="mt-5 text-sm font-medium text-muted">
                  {p.kicker}
                </div>
                <h3 className="mt-1 font-display text-xl font-semibold leading-snug tracking-[-0.02em]">
                  {p.title}
                </h3>
                <p className="mt-3 leading-relaxed text-muted">{p.body}</p>
              </Glass>
            </Reveal>
          );
        })}
      </div>
      <p className="mt-6 text-sm text-muted">{PROBLEM_NOTE}</p>
    </Section>
  );
}
