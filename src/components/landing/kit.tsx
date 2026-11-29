"use client";
// Shared building blocks for every landing section, so type, spacing and motion stay identical
// everywhere (change one place, the whole page follows).
//
// Motion language (Apple-style, flat, no 3D):
// - things arrive by fading up with a short blur that sharpens (like a lens focusing);
// - curves are expo-out (EASE): fast start, long soft landing; interactive things use springs;
// - scroll-linked effects only change opacity/translate/scale, which phones composite cheaply;
// - reduced motion: MotionRoot drops transforms; we also skip blur and word splitting.
import {
  type MotionValue,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

export const EASE = [0.16, 1, 0.3, 1] as const;
export const SPRING = { type: "spring", stiffness: 320, damping: 32 } as const;

/** Fade + lift + un-blur once, when the element first enters the viewport. */
export function Reveal({
  children,
  delay = 0,
  className,
  y = 28,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  y?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y, filter: "blur(8px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.9, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Headline that arrives word by word. Each word is its own inline-block so it can rise without
 * re-flowing the line; the real text stays one string for screen readers (aria-label).
 */
export function WordReveal({
  text,
  className,
  delay = 0,
  stagger = 0.05,
  onMount = false,
  gradient = false,
}: {
  text: string;
  className?: string;
  delay?: number;
  stagger?: number;
  /** Animate on page load instead of on scroll into view (for the hero). */
  onMount?: boolean;
  /**
   * Gradient text. Applied to EACH word, not the wrapper: a word that animates (transform +
   * blur) is painted in its own layer, so a parent's background-clip:text cannot reach it and
   * the line stayed invisible until the animation ended. Each word gets a slice of one wide
   * gradient (offset by its index), so the line still reads as one continuous sweep.
   */
  gradient?: boolean;
}) {
  const reduce = useReducedMotion();
  const words = text.split(" ");
  const grad = (i: number): React.CSSProperties | undefined =>
    gradient
      ? {
          backgroundSize: `${words.length * 100}% 100%`,
          backgroundPosition: `${words.length > 1 ? (i / (words.length - 1)) * 100 : 0}% 0`,
        }
      : undefined;
  if (reduce)
    return (
      <span className={className}>
        {words.map((w, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: words can repeat; order is fixed
            key={i}
            className={gradient ? "text-gradient-word" : undefined}
            style={grad(i)}
          >
            {w}
            {i < words.length - 1 ? " " : ""}
          </span>
        ))}
      </span>
    );
  // Page-load words (hero): a CSS animation, so they start at first paint instead of waiting
  // for React to hydrate (on a slow phone the headline stayed invisible ~4 s).
  if (onMount)
    return (
      <span className={className}>
        <span className="sr-only">{text}</span>
        {words.map((w, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: words can repeat; order is fixed
            key={i}
            aria-hidden
            className={cn(
              "hero-in hero-in--word inline-block whitespace-pre",
              gradient && "text-gradient-word",
            )}
            style={
              {
                ...grad(i),
                "--d": `${delay + i * stagger}s`,
              } as React.CSSProperties
            }
          >
            {w}
            {i < words.length - 1 ? " " : ""}
          </span>
        ))}
      </span>
    );
  const to = { opacity: 1, y: "0em", filter: "blur(0px)" };
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      {words.map((w, i) => (
        <motion.span
          // biome-ignore lint/suspicious/noArrayIndexKey: words can repeat; order is fixed
          key={i}
          aria-hidden
          className={cn(
            "inline-block whitespace-pre",
            gradient && "text-gradient-word",
          )}
          style={grad(i)}
          initial={{ opacity: 0, y: "0.45em", filter: "blur(10px)" }}
          whileInView={to}
          viewport={{ once: true, margin: "-8% 0px" }}
          transition={{ duration: 0.9, ease: EASE, delay: delay + i * stagger }}
        >
          {w}
          {i < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </span>
  );
}

function FillWord({
  word,
  progress,
  range,
}: {
  word: string;
  progress: MotionValue<number>;
  range: [number, number];
}) {
  const opacity = useTransform(progress, range, [0.16, 1]);
  return (
    <motion.span style={{ opacity }} className="transition-none">
      {word}{" "}
    </motion.span>
  );
}

/**
 * Paragraph whose words light up as you scroll through it (scroll-linked, so it never moves
 * while the reader is still). Reduced motion: plain text.
 */
export function ScrollText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.85", "end 0.5"],
  });
  if (reduce)
    return (
      <p ref={ref} className={className}>
        {text}
      </p>
    );
  const words = text.split(" ");
  return (
    <p ref={ref} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((w, i) => (
          <FillWord
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed text, order never changes
            key={i}
            word={w}
            progress={scrollYProgress}
            range={[i / words.length, (i + 1) / words.length]}
          />
        ))}
      </span>
    </p>
  );
}

export function Section({
  id,
  children,
  className,
  wide = false,
}: {
  id?: string;
  children: React.ReactNode;
  className?: string;
  wide?: boolean;
}) {
  return (
    <section
      id={id}
      className={cn("relative scroll-mt-20 px-4 sm:px-6", className)}
    >
      <div className={cn("mx-auto w-full", wide ? "max-w-7xl" : "max-w-6xl")}>
        {children}
      </div>
    </section>
  );
}

export function Eyebrow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "text-sm font-semibold tracking-tight text-primary sm:text-base",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Section heading: tight display face. Pass a string to get the word-by-word entrance. */
export function Heading({
  children,
  className,
  as: Tag = "h2",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "h1" | "h2" | "h3";
}) {
  return (
    <Tag
      className={cn(
        "font-display font-semibold tracking-[-0.035em] text-balance",
        Tag === "h1"
          ? "text-[2.75rem] leading-[1.02] sm:text-7xl lg:text-[5.75rem]"
          : Tag === "h2"
            ? "text-[2.1rem] leading-[1.06] sm:text-5xl lg:text-6xl"
            : "text-xl leading-tight tracking-[-0.02em] sm:text-2xl",
        className,
      )}
    >
      {typeof children === "string" ? <WordReveal text={children} /> : children}
    </Tag>
  );
}

/**
 * Liquid-glass surface (.glass in globals.css). `spot` adds a soft light that follows the
 * pointer, set through CSS variables so React never re-renders on mouse move.
 */
export function Glass({
  children,
  className,
  spot = false,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  spot?: boolean;
  as?: "div" | "article" | "li";
}) {
  return (
    <Tag
      className={cn("glass", spot && "spot", className)}
      onPointerMove={
        spot
          ? (e: React.PointerEvent<HTMLElement>) => {
              const r = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty(
                "--mx",
                `${e.clientX - r.left}px`,
              );
              e.currentTarget.style.setProperty(
                "--my",
                `${e.clientY - r.top}px`,
              );
            }
          : undefined
      }
    >
      {children}
    </Tag>
  );
}

/** Monospace label + value pair used in readouts. */
export function Readout({
  label,
  value,
  unit,
  className,
}: {
  label: string;
  value: React.ReactNode;
  unit?: string;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="font-mono text-lg tabular-nums leading-tight">
        {value}
        {unit && <span className="ml-0.5 text-sm text-muted">{unit}</span>}
      </div>
    </div>
  );
}

/** Required next to every placeholder number (AGENTS.md: never invent clinical thresholds). */
export function IllustrativeTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-warning-soft px-2.5 py-0.5 font-mono text-[0.65rem] uppercase tracking-[0.08em] text-warning",
        className,
      )}
    >
      Contoh · bukan nilai klinis
    </span>
  );
}

/**
 * Apple-style segmented control: the selected pill glides between options (shared layout).
 * Keyboard: it is a radio group, so arrow keys work through the native inputs.
 */
export function Segmented<T extends string>({
  items,
  value,
  onChange,
  name,
  className,
}: {
  items: readonly { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  name: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      className={cn(
        "glass inline-flex max-w-full gap-1 rounded-full p-1",
        className,
      )}
    >
      {items.map((it) => {
        const on = it.id === value;
        return (
          <label
            key={it.id}
            className={cn(
              "relative flex min-h-11 cursor-pointer items-center rounded-full px-4 text-sm font-semibold transition-colors duration-300 has-focus-visible:outline-2 has-focus-visible:outline-primary sm:px-5 sm:text-base",
              on ? "text-primary-fg" : "text-muted hover:text-text",
            )}
          >
            <input
              type="radio"
              name={name}
              value={it.id}
              checked={on}
              onChange={() => onChange(it.id)}
              className="sr-only"
            />
            {on && (
              <motion.span
                layoutId={`seg-${name}`}
                className="absolute inset-0 rounded-full bg-primary shadow-[0_8px_20px_-10px_var(--color-primary)]"
                transition={SPRING}
              />
            )}
            <span className="relative whitespace-nowrap">{it.label}</span>
          </label>
        );
      })}
    </div>
  );
}

/** A number that rolls to its new value with a spring instead of jumping. */
export function RollingNumber({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const mv = useSpring(value, { stiffness: 140, damping: 22 });
  const text = useTransform(mv, (v) => Math.round(v).toString());
  useEffect(() => {
    mv.set(value);
  }, [mv, value]);
  if (reduce) return <span>{value}</span>;
  return <motion.span>{text}</motion.span>;
}
