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
// happy bounce, colour change, head tilt, squash bounce, flip, jelly wobble, shiver, nod, eye
// roll, sleepy eyes), and a tap picks a random reaction (wink, surprised, dizzy spin, big kick,
// nod, eye roll). Each is a one-shot ~1 s CSS animation (globals.css .rm-q-*). Taps only move
// the eyes/leg so tapping never jitters the header; a few idle quirks move the whole mark
// within its own box (no layout shift). None of it runs in lite / reduced motion.
import { useReducedMotionConfig } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import {
  faceColor,
  LOGO_NAVY,
  LOGO_TEAL,
  LOGO_VIEWBOX,
  LogoShapes,
} from "./RehatMark";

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
  | "lookR"
  | "weak"; // slow / unstable connection: amber face, eyes hop

/** Who is using this screen: the mark wears a small accessory for them (no text). */
export type MarkWho = "patient" | "caregiver" | "therapist";
/** Link to another device (sensor, laptop, live room) and how good it is. */
export type MarkSignal = "ok" | "warn" | "down";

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
  weak: "fast",
};

type Quirk =
  | "look"
  | "double"
  | "hop"
  | "wiggle"
  | "squint"
  | "happy"
  | "tint"
  | "tilt"
  | "bounce"
  | "flip"
  | "jelly"
  | "shiver"
  | "nod"
  | "roll"
  | "sleepy";
const QUIRKS: Quirk[] = [
  "look",
  "double",
  "hop",
  "wiggle",
  "squint",
  "happy",
  "tint",
  "tilt",
  "bounce",
  "flip",
  "jelly",
  "shiver",
  "nod",
  "roll",
  "sleepy",
];
const QUIRK_MS = 1100;
/** Tap reactions (CSS classes in globals.css). rm-wink is the original. */
const TAPS = [
  "rm-wink",
  "rm-surprise",
  "rm-dizzy",
  "rm-bigkick",
  "rm-nod",
  "rm-roll",
];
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
  who,
  signal,
}: {
  size?: number;
  state?: LiveMarkState;
  /** Accessory: patient = sweatband, caregiver = heart, therapist = clipboard. */
  who?: MarkWho;
  /** Connected to a device: little signal waves, coloured and counted by quality. */
  signal?: MarkSignal | null;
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

  // Accessory: not always on. It is put on (animated), worn a few seconds, taken off (animated),
  // then comes back now and then: first ~2 s after the page opens, then every 15-30 s, and on a
  // tap when it is off. "in" -> "on" (quirks can play on it) -> "out" -> "off".
  const [acc, setAcc] = useState<"off" | AccPhase>("off");
  const accOn = useRef<() => void>(() => {});
  useEffect(() => {
    if (!who || !react || reduce) {
      setAcc("off");
      return;
    }
    let t: ReturnType<typeof setTimeout>;
    let busy = false;
    const off = () => {
      setAcc("out");
      t = setTimeout(() => {
        setAcc("off");
        busy = false;
        t = setTimeout(on, 15000 + Math.random() * 15000);
      }, 480);
    };
    const on = () => {
      if (busy) return;
      busy = true;
      clearTimeout(t);
      setAcc("in");
      t = setTimeout(() => {
        setAcc("on");
        t = setTimeout(off, 3500 + Math.random() * 2500);
      }, 650);
    };
    accOn.current = on;
    t = setTimeout(on, 1800);
    return () => {
      clearTimeout(t);
      accOn.current = () => {};
    };
  }, [who, react, reduce]);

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
    accOn.current();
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
      {who && acc !== "off" && (
        <Accessory who={who} onDark={onDark} phase={acc} />
      )}
      {signal && <SignalWaves level={signal} />}
    </svg>
  );
}

// --- accessories + signal (drawn in the logo's own coordinates, LOGO_VIEWBOX) ---------------
// Small and wordless on purpose: a 40 px mark that tells you who this screen is for.

type AccPhase = "in" | "on" | "out";

function Accessory({
  who,
  onDark,
  phase,
}: {
  who: MarkWho;
  onDark?: boolean;
  phase: AccPhase;
}) {
  const cls = (k: string) => `rm-acc ${k} rm-acc--${phase}`;
  if (who === "patient")
    // Sweatband over the top of the R (it is exercising), with two tails flying back.
    return (
      <g className={cls("rm-acc-band")} aria-hidden>
        <path
          d="M455 171.5 Q525.5 118 596 171.5"
          fill="none"
          stroke="#f26b5b"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <path
          d="M452 166 l-30 -16 M452 172 l-32 2"
          stroke="#f26b5b"
          strokeWidth="11"
          strokeLinecap="round"
        />
      </g>
    );
  if (who === "caregiver")
    // A little heart badge on the shoulder of the R.
    return (
      <g className={cls("rm-acc-heart")} aria-hidden>
        <path
          d="M618 176 C 584 154, 586 120, 618 134 C 650 120, 652 154, 618 176 Z"
          fill="#f43f5e"
          stroke={onDark ? "#0b0f0e" : "var(--color-surface, #fff)"}
          strokeWidth="7"
          strokeLinejoin="round"
        />
      </g>
    );
  // Therapist: a clipboard tucked beside the R.
  return (
    <g className={cls("rm-acc-clip")} aria-hidden>
      <rect
        x="596"
        y="118"
        width="44"
        height="56"
        rx="8"
        fill="#fff"
        stroke={onDark ? "#cbd5e1" : LOGO_NAVY}
        strokeWidth="6"
      />
      <rect x="607" y="111" width="22" height="13" rx="4" fill={LOGO_TEAL} />
      <path
        d="M606 142 h24 M606 156 h16"
        stroke={LOGO_TEAL}
        strokeWidth="6"
        strokeLinecap="round"
      />
    </g>
  );
}

const WAVE_COLOR: Record<MarkSignal, string> = {
  ok: "#16a34a",
  warn: "#d97706",
  down: "#9ca3af",
};

/** Wi-fi style waves at the top-left: 3 = good, 2 = slow, 1 grey = lost. */
function SignalWaves({ level }: { level: MarkSignal }) {
  const n = level === "ok" ? 3 : level === "warn" ? 2 : 1;
  const c = WAVE_COLOR[level];
  return (
    <g key={level} className="rm-acc rm-waves" aria-hidden>
      <circle cx="402" cy="176" r="8" fill={c} />
      {[26, 44, 62].slice(0, n).map((r, i) => (
        <path
          key={r}
          className="rm-wave"
          style={{ animationDelay: `${i * 0.12}s` }}
          d={`M${402 + r * Math.cos(-2.4)} ${176 + r * Math.sin(-2.4)} A${r} ${r} 0 0 1 ${402 + r * Math.cos(-0.75)} ${176 + r * Math.sin(-0.75)}`}
          fill="none"
          stroke={c}
          strokeWidth="9"
          strokeLinecap="round"
        />
      ))}
    </g>
  );
}
