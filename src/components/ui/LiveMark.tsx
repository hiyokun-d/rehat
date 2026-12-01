"use client";
// The living Rehat mark (header + Dynamic Island). Same R as RehatMark; its FACE (the two eyes
// and the leg) shows what is happening, the R itself never changes shape:
//   calm     eyes blink now and then             fast / loading  eyes bounce in turn
//   resize   eyes look left and right            live            leg breathes (activity running)
//   ok       green face + pop                    warn / pause    amber face
//   alert    red face, the mark pulses           flat            grey face, eyes closed, R faded
//   info / play  teal face, no extra motion
// The island always shows a title next to the mark, so the mark only needs to hint, not spell.
//
// It also reacts to the person: every tap / click / key press anywhere makes the face wink
// (eyes blink once, leg kicks; throttled), and hovering the mark does the same. No scaling.
// Reduced motion or lite mode: colours still change, nothing moves (globals.css + MotionConfig).
//
// Personality (team, 1 Dec 2026: "more variations, playful"): while calm or live, every 5-11 s
// the face does ONE random short quirk (look around, double blink, hop, leg wiggle, squint,
// happy bounce, or a brief colour change), and a tap picks a random reaction (wink, surprised,
// dizzy spin, big kick). Each quirk is a ~1 s CSS animation on the tiny eyes/leg; the R never
// moves, so the header does not jitter. None of it runs in lite / reduced motion.
import { useReducedMotionConfig } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { faceColor, LOGO_VIEWBOX, LogoShapes } from "./RehatMark";

export type LiveMarkState =
  | "calm"
  | "fast" // busy, slow network
  | "flat" // offline / server down
  | "loading"
  | "resize"
  | "live" // live activities running
  | "ok"
  | "warn"
  | "alert"
  | "info"
  | "pause"
  | "play"
  | "lookL" // eyes glance left (e.g. "Forearm kiri" picked)
  | "lookR";

/** LiveMark state -> the CSS animation class (see .rehat-mark--* in globals.css). */
const CSS_STATE: Record<LiveMarkState, string> = {
  calm: "calm",
  fast: "fast",
  loading: "fast",
  resize: "resize",
  live: "live",
  ok: "ok",
  warn: "still",
  alert: "alert",
  info: "still",
  pause: "still",
  play: "still",
  flat: "flat",
  lookL: "lookL",
  lookR: "lookR",
};

type Quirk = "look" | "double" | "hop" | "wiggle" | "squint" | "happy" | "tint";
const QUIRKS: Quirk[] = [
  "look",
  "double",
  "hop",
  "wiggle",
  "squint",
  "happy",
  "tint",
];
const QUIRK_MS = 1100;
/** Tap reactions (CSS classes in globals.css). rm-wink is the original. */
const TAPS = ["rm-wink", "rm-surprise", "rm-dizzy", "rm-bigkick"];
/** Colours for the "tint" quirk: brand series colours, never red (red means alert). */
const TINTS = [
  "var(--color-series-1)",
  "var(--color-series-3)",
  "var(--color-warning)",
  "#8b7cf6",
  "#f472b6",
];

export function LiveMark({
  size = 40,
  state = "calm",
  react = true,
  pulseKey,
  onDark,
  className,
}: {
  size?: number;
  state?: LiveMarkState;
  /** Squeeze on every tap / key press on the page, on hover, and react to window resizes. */
  react?: boolean;
  /** Change it to make the mark squeeze once (a new event arrived). */
  pulseKey?: string | number;
  /** Always-dark background (the island): draw the R in white whatever the theme. */
  onDark?: boolean;
  className?: string;
}) {
  // Follows MotionConfig, so lite mode (weak devices, MotionRoot sets "always") gets the cheap
  // path too: no squeeze, no tap listeners.
  const reduce = useReducedMotionConfig();
  // Colour for the "tint" quirk. Picked inside the quirk effect (client only), never during
  // render: Next 16 prerenders client components and refuses Math.random() there.
  const [tint, setTint] = useState(TINTS[0]);

  // Resizing the window: in a quiet moment, the eyes look left and right while you drag.
  const [resizing, setResizing] = useState(false);
  useEffect(() => {
    if (!react || reduce) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    // Ignore the first 1.5 s: page setup fires resize events nobody made.
    const since = performance.now();
    const on = () => {
      if (performance.now() - since < 1500) return;
      setResizing(true);
      clearTimeout(t);
      t = setTimeout(() => setResizing(false), 650);
    };
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("resize", on);
      clearTimeout(t);
    };
  }, [react, reduce]);
  const shown: LiveMarkState =
    resizing && (state === "calm" || state === "live" || state === "fast")
      ? "resize"
      : state;

  // Idle quirks: one random short animation now and then, only in quiet states.
  const [quirk, setQuirk] = useState<Quirk | null>(null);
  const quiet = shown === "calm" || shown === "live";
  useEffect(() => {
    if (!react || reduce || !quiet) {
      setQuirk(null);
      return;
    }
    let t: ReturnType<typeof setTimeout>;
    let prev: Quirk | null = null;
    const next = () => {
      t = setTimeout(
        () => {
          // Never the same quirk twice in a row.
          const pool = QUIRKS.filter((q) => q !== prev);
          prev = pool[Math.floor(Math.random() * pool.length)];
          if (prev === "tint")
            setTint(TINTS[Math.floor(Math.random() * TINTS.length)]);
          setQuirk(prev);
          t = setTimeout(() => {
            setQuirk(null);
            next();
          }, QUIRK_MS);
        },
        5000 + Math.random() * 6000,
      );
    };
    next();
    return () => clearTimeout(t);
  }, [react, reduce, quiet]);

  // One reaction per interaction, at most every 350 ms: a random face reaction (wink, surprised,
  // dizzy, big kick). The R itself never scales, so the header does not jitter on every tap.
  const [reaction, setReaction] = useState<string>(TAPS[0]);
  const [kick, setKick] = useState(0);
  const last = useRef(0);
  const beat = () => {
    const now = performance.now();
    if (now - last.current < 350) return;
    last.current = now;
    setKick((k) => k + 1);
  };
  const [winking, setWinking] = useState(false);
  useEffect(() => {
    if (!kick) return;
    setReaction(TAPS[Math.floor(Math.random() * TAPS.length)]);
    setWinking(true);
    const t = setTimeout(() => setWinking(false), 520);
    return () => clearTimeout(t);
  }, [kick]);
  const firstPulse = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: pulseKey is the trigger
  useEffect(() => {
    if (firstPulse.current) {
      firstPulse.current = false;
      return;
    }
    if (!reduce) setKick((k) => k + 1);
  }, [pulseKey]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: beat only reads refs/setters
  useEffect(() => {
    if (!react || reduce) return;
    window.addEventListener("pointerdown", beat, { passive: true });
    window.addEventListener("keydown", beat);
    return () => {
      window.removeEventListener("pointerdown", beat);
      window.removeEventListener("keydown", beat);
    };
  }, [react, reduce]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={LOGO_VIEWBOX}
      aria-hidden="true"
      className={cn(
        "rehat-mark live-mark",
        `rehat-mark--${CSS_STATE[shown]}`,
        winking && reaction,
        !winking && quirk && `rm-q-${quirk}`,
        className,
      )}
      onPointerEnter={react ? beat : undefined}
    >
      <title>Rehat</title>
      <LogoShapes
        face={quirk === "tint" ? tint : faceColor(shown)}
        body={onDark ? "#fff" : undefined}
      />
    </svg>
  );
}
