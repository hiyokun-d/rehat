"use client";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
// How it works, as a pinned story: the phone stays put while the chapters scroll past, and the
// phone plays the part of the demo run that belongs to the chapter in the reading band.
// Wide screens: phone pinned on the left, chapters on the right.
// Phones: a compact panel pinned at the top, chapters scroll underneath it.
// Chapter times are derived from the simulation's own events (FILM_CHAPTERS), so the story
// stays in sync if the demo script changes.
import { Glitch } from "@/components/fx/Glitch";
import { FILM_CHAPTERS } from "@/lib/landing/content";
import { Eyebrow, Heading, Reveal, Section } from "./kit";
import { PhoneScreen } from "./PhoneScreen";
import { lastEvent } from "./simUi";
import { useDemoSession, useSimClock } from "./useSim";

export function HowItWorks() {
  const { run } = useDemoSession();
  const chapters = useMemo(() => {
    const starts = FILM_CHAPTERS.map((c) => {
      if (c.event === "start") return 0;
      const ev = run.events.filter((e) => e.kind === c.event)[c.nth];
      return Math.max(0, (ev?.t ?? 0) - c.leadMs);
    });
    return FILM_CHAPTERS.map((c, i) => ({
      ...c,
      from: starts[i],
      to: starts[i + 1] ?? run.durationMs,
    }));
  }, [run]);

  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    // The "reading band" sits below the pinned phone panel on small screens and mid-screen on
    // wide ones; one band (52%–62% from the top) works for both.
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es)
          if (e.isIntersecting)
            setActive(Number((e.target as HTMLElement).dataset.i));
      },
      { rootMargin: "-52% 0px -38% 0px" },
    );
    for (const el of items.current) if (el) io.observe(el);
    return () => io.disconnect();
  }, []);

  const ch = chapters[active];
  const { ref, t, frame } = useSimClock(run, {
    from: ch.from,
    to: ch.to,
    frozenAt: ch.from + (ch.to - ch.from) * 0.6,
  });
  const cue = lastEvent(run, t, ["breach"], 2200)?.cue ?? null;

  return (
    <Section id="cara-kerja" className="py-20 sm:py-32">
      <div className="max-w-3xl">
        <Reveal>
          <Eyebrow>Cara kerja</Eyebrow>
        </Reveal>
        <Heading className="mt-3">
          Satu sesi latihan, dari awal sampai ringkasan.
        </Heading>
        <Reveal delay={0.1}>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            HP dipasang pada lengan pasien untuk memantau gerakan selama
            latihan. Pemrosesan sensor dan pemeriksaan batas gerak dilakukan
            langsung di HP, sehingga sistem tetap dapat bekerja tanpa koneksi
            internet.
          </p>
        </Reveal>
      </div>

      <div className="mt-12 grid gap-8 lg:mt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
        {/* Pinned visual */}
        <div ref={ref} className="sticky top-16 z-10 h-fit lg:top-24">
          <div className="hidden lg:block">
            <PhoneScreen frame={frame} cue={cue} />
          </div>
          <div className="lg:hidden">
            <div className="rounded-[1.9rem] bg-bg/70 pb-2 backdrop-blur-sm">
              <PhoneScreen frame={frame} cue={cue} variant="card" />
            </div>
          </div>
          {/* Chapter progress: one segment per chapter, the current one fills. */}
          <div
            className="mt-4 flex gap-1.5 lg:mx-auto lg:max-w-[17.5rem]"
            aria-hidden
          >
            {chapters.map((c, i) => (
              <div
                key={c.title + c.nth}
                className="h-1 flex-1 overflow-hidden rounded-full bg-border"
              >
                <motion.div
                  className="h-full rounded-full bg-primary"
                  initial={false}
                  animate={{ width: i <= active ? "100%" : "0%" }}
                  transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Chapters */}
        <ol className="relative">
          {chapters.map((c, i) => (
            <li
              key={c.title + c.nth}
              ref={(el) => {
                items.current[i] = el;
              }}
              data-i={i}
              className="flex min-h-[46vh] items-center lg:min-h-[62vh]"
            >
              <motion.div
                animate={{
                  opacity: i === active ? 1 : 0.28,
                  x: i === active ? 0 : -6,
                }}
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              >
                <div className="font-mono text-sm text-primary tabular-nums">
                  {String(i + 1).padStart(2, "0")}
                </div>
                <h3 className="mt-2 font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
                  {c.event === "lost" ? (
                    <Glitch trigger={i === active ? "on" : "off"}>
                      {c.title}
                    </Glitch>
                  ) : (
                    c.title
                  )}
                </h3>
                <p className="mt-3 max-w-md text-lg leading-relaxed text-muted">
                  {c.caption}
                </p>
                {"levels" in c && (
                  <ol className="mt-5 max-w-md space-y-2.5">
                    {c.levels.map((l) => (
                      <li
                        key={l.level}
                        className="glass rounded-2xl p-4 text-base leading-relaxed"
                      >
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-sm font-semibold text-primary">
                            {l.level}
                          </span>
                          <span className="font-semibold">{l.title}</span>
                        </div>
                        <p className="mt-1 text-muted">{l.body}</p>
                      </li>
                    ))}
                  </ol>
                )}
              </motion.div>
            </li>
          ))}
        </ol>
      </div>
      <p className="sr-only" aria-live="polite">
        {ch.title}
      </p>
    </Section>
  );
}
