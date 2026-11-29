"use client";
// Floating top bar. Everything in it moves with purpose:
// - on phones it slides away while you read downward and returns when you scroll up;
// - it is a wide transparent bar over the hero, then condenses into a solid pill (spring);
// - a pill follows the pointer across links, and a second marker shows which section you
//   are in (both shared-layout animations, so they glide instead of jumping);
// - links scroll smoothly to their section; on phones a menu sheet unfolds with staggered items;
// - the companion phone parks in a slot here when no section has room for it.
// Reduced motion: no hide/show, no glide, instant scrolling.
import { ArrowRight, Menu, X } from "lucide-react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";
import { useEffect, useState } from "react";
import { TransitionLink } from "@/components/fx/TransitionLink";
import { BrandMark } from "@/components/ui/Screen";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { cn } from "@/lib/cn";
import { CTA, HEADER_NAV } from "@/lib/landing/content";
import { PhoneDock } from "./world/PhoneDock";

const SPRING = { type: "spring", stiffness: 420, damping: 36 } as const;

export function LandingHeader() {
  const calm = useReducedMotion() === true;
  const { scrollY, scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 30 });
  const [solid, setSolid] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setSolid(y > 24);
    // Hide while reading downward only on small screens and only when the companion phone is
    // not parked here (on wide screens the bar is its fallback home, so it stays).
    const parked = window.innerWidth >= 1024;
    if (calm || open || parked) return setHidden(false);
    if (y > 480 && y - prev > 6) setHidden(true);
    else if (prev - y > 6 || y < 480) setHidden(false);
  });

  // Which section is under the middle of the screen.
  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) if (e.isIntersecting) setActive(`#${e.target.id}`);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const n of HEADER_NAV) {
      const el = document.getElementById(n.href.slice(1));
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, []);

  const go = (href: string) => (e: React.MouseEvent) => {
    const el = document.getElementById(href.slice(1));
    if (!el) return;
    e.preventDefault();
    setOpen(false);
    el.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", href);
  };

  return (
    <motion.header
      className="fixed inset-x-0 top-0 z-50 px-3 pt-2 sm:px-5 sm:pt-3"
      animate={{ y: hidden ? -96 : 0 }}
      transition={calm ? { duration: 0 } : SPRING}
    >
      <motion.div
        layout
        transition={calm ? { duration: 0 } : SPRING}
        className={cn(
          "relative mx-auto flex h-12 items-center justify-between gap-3 overflow-hidden rounded-full pr-1.5 pl-3 transition-[background-color,box-shadow,border-color] duration-300 sm:h-14 sm:pl-4",
          solid
            ? "max-w-5xl border border-border bg-surface/85 shadow-(--shadow-card) backdrop-blur-xl"
            : "max-w-6xl border border-transparent",
        )}
      >
        <button
          type="button"
          aria-label="Ke atas"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
          }}
          className="group flex items-center gap-2 font-display text-lg font-semibold tracking-tight"
        >
          <span className="transition-transform duration-500 group-hover:rotate-[20deg]">
            <BrandMark size={26} />
          </span>
          Rehat
        </button>

        <nav
          aria-label="Navigasi halaman"
          className="hidden items-center lg:flex"
          onMouseLeave={() => setHover(null)}
        >
          {HEADER_NAV.map((n) => {
            const on = active === n.href;
            return (
              <a
                key={n.href}
                href={n.href}
                onClick={go(n.href)}
                onMouseEnter={() => setHover(n.href)}
                aria-current={on ? "location" : undefined}
                className={cn(
                  "relative rounded-full px-3 py-1.5 text-sm transition-colors duration-200",
                  on ? "text-text" : "text-muted hover:text-text",
                )}
              >
                {hover === n.href && (
                  <motion.span
                    layoutId="nav-hover"
                    className="absolute inset-0 rounded-full bg-surface-2"
                    transition={SPRING}
                  />
                )}
                {on && (
                  <motion.span
                    layoutId="nav-active"
                    className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-primary"
                    transition={SPRING}
                  />
                )}
                <span className="relative">{n.label}</span>
              </a>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle className="mr-1 sm:mr-2" />
          <PhoneDock
            mode="mini"
            className="h-9 w-[1.15rem] shrink-0 sm:h-11 sm:w-[1.4rem]"
          />
          <TransitionLink
            href={CTA.dashboard.href}
            className="group inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-ink px-4 text-sm font-semibold text-on-ink transition-colors hover:bg-ink-2 sm:h-11"
          >
            {/* One label at a time, switched at md so the pill never changes width mid-breakpoint. */}
            <span className="hidden md:inline">Dashboard</span>
            <span className="md:hidden">Masuk</span>
            <ArrowRight
              size={15}
              aria-hidden
              className="transition-transform duration-300 group-hover:translate-x-0.5"
            />
          </TransitionLink>
          <button
            type="button"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="grid size-9 place-items-center rounded-full border border-border bg-surface lg:hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={open ? "x" : "m"}
                initial={{ rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 90, opacity: 0 }}
                transition={{ duration: 0.18 }}
              >
                {open ? (
                  <X size={17} aria-hidden />
                ) : (
                  <Menu size={17} aria-hidden />
                )}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>

        <motion.span
          aria-hidden
          className="absolute inset-x-6 bottom-0 h-px origin-left bg-primary"
          style={{ scaleX: progress, opacity: solid ? 1 : 0 }}
        />
      </motion.div>

      {/* Phone menu: unfolds from the bar, items arrive one after another. */}
      <AnimatePresence>
        {open && (
          <motion.nav
            aria-label="Navigasi halaman (menu)"
            initial={{
              opacity: 0,
              y: -12,
              clipPath: "inset(0% 0% 100% 0% round 24px)",
            }}
            animate={{
              opacity: 1,
              y: 0,
              clipPath: "inset(0% 0% 0% 0% round 24px)",
            }}
            exit={{
              opacity: 0,
              y: -8,
              clipPath: "inset(0% 0% 100% 0% round 24px)",
            }}
            transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto mt-2 max-w-6xl rounded-3xl border border-border bg-surface/95 p-2 shadow-(--shadow-card) backdrop-blur-xl lg:hidden"
          >
            {HEADER_NAV.map((n, i) => (
              <motion.a
                key={n.href}
                href={n.href}
                onClick={go(n.href)}
                initial={{ opacity: 0, x: -14 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.06 + i * 0.045, ...SPRING }}
                className={cn(
                  "flex min-h-12 items-center justify-between rounded-2xl px-4 font-semibold",
                  active === n.href
                    ? "bg-ink text-on-ink"
                    : "text-text hover:bg-surface-2",
                )}
              >
                {n.label}
                <span className="font-mono text-xs opacity-60">
                  {String(i + 1).padStart(2, "0")}
                </span>
              </motion.a>
            ))}
          </motion.nav>
        )}
      </AnimatePresence>
    </motion.header>
  );
}
