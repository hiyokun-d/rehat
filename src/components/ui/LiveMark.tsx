"use client";
// The living Rehat mark. The heartbeat line SHAPESHIFTS into a glyph for whatever is happening,
// and back into the ECG monitor when all is calm.
//
// How the morph works: every glyph is the same 9 points, drawn as three strokes of 3 points
// ("M a L b L c  M d L e L f  M g L h L i"). Same command structure = motion can interpolate the
// `d` attribute from ANY glyph to ANY other, so the line visibly bends into the new shape
// instead of swapping. A stroke that a glyph does not need collapses to a point hidden under
// another stroke (round caps make it invisible).
//
// It also reacts to the person: every tap / click / key press anywhere gives one quick heartbeat
// squeeze (throttled), and hovering the mark does the same.
// Reduced motion or lite mode: shapes still change, without the in-between animation.
import { motion, useReducedMotionConfig } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export type LiveMarkState =
  | "calm" // scrolling ECG
  | "fast" // fast ECG (busy, slow network)
  | "flat" // flatline (offline / server down)
  | "loading"
  | "resize"
  | "live" // live activities running
  | "ok"
  | "warn"
  | "alert"
  | "info"
  | "pause"
  | "play";

type P = [number, number];
type Glyph = [P, P, P, P, P, P, P, P, P];

const arc = (deg: number): P => {
  const a = (deg * Math.PI) / 180;
  return [50 + 22 * Math.cos(a), 50 + 22 * Math.sin(a)];
};

/** All glyphs: 3 strokes x 3 points, in the 100x100 box. */
export const GLYPHS: Record<Exclude<LiveMarkState, "calm" | "fast">, Glyph> & {
  logo: Glyph;
} = {
  // The logo line itself (the ECG monitor hands over to / from this shape).
  logo: [
    [22, 52],
    [37, 52],
    [45, 34],
    [45, 34],
    [55, 68],
    [63, 52],
    [63, 52],
    [70.5, 52],
    [78, 52],
  ],
  flat: [
    [22, 52],
    [31, 52],
    [40, 52],
    [40, 52],
    [50, 52],
    [60, 52],
    [60, 52],
    [69, 52],
    [78, 52],
  ],
  // 270° arc; the group spins while loading.
  loading: [
    arc(-90),
    arc(-45),
    arc(0),
    arc(0),
    arc(45),
    arc(90),
    arc(90),
    arc(135),
    arc(180),
  ],
  // <-> : left head, shaft, right head.
  resize: [
    [33, 41],
    [23, 52],
    [33, 63],
    [23, 52],
    [50, 52],
    [77, 52],
    [67, 41],
    [77, 52],
    [67, 63],
  ],
  // ((•)) broadcast: live activity.
  live: [
    [37, 37],
    [30, 52],
    [37, 67],
    [50, 52],
    [50, 52],
    [50, 52],
    [63, 37],
    [70, 52],
    [63, 67],
  ],
  ok: [
    [30, 53],
    [37, 59.5],
    [44, 66],
    [44, 66],
    [58, 51],
    [72, 36],
    [72, 36],
    [72, 36],
    [72, 36],
  ],
  // "!" (stem + dot).
  warn: [
    [50, 28],
    [50, 40],
    [50, 52],
    [50, 70],
    [50, 70],
    [50, 70],
    [50, 70],
    [50, 70],
    [50, 70],
  ],
  alert: [
    [50, 28],
    [50, 40],
    [50, 52],
    [50, 70],
    [50, 70],
    [50, 70],
    [50, 70],
    [50, 70],
    [50, 70],
  ],
  // "i" (dot + stem).
  info: [
    [50, 31],
    [50, 31],
    [50, 31],
    [50, 46],
    [50, 57],
    [50, 70],
    [50, 70],
    [50, 70],
    [50, 70],
  ],
  // "||"
  pause: [
    [41, 34],
    [41, 50],
    [41, 66],
    [59, 34],
    [59, 50],
    [59, 66],
    [59, 66],
    [59, 66],
    [59, 66],
  ],
  // ▶ (outline)
  play: [
    [40, 32],
    [66, 50],
    [40, 68],
    [40, 68],
    [40, 50],
    [40, 32],
    [40, 32],
    [40, 32],
    [40, 32],
  ],
};

const toD = (g: Glyph) =>
  [0, 3, 6]
    .map(
      (i) =>
        `M${g[i][0].toFixed(2)} ${g[i][1].toFixed(2)} L${g[i + 1][0].toFixed(2)} ${g[i + 1][1].toFixed(2)} L${g[i + 2][0].toFixed(2)} ${g[i + 2][1].toFixed(2)}`,
    )
    .join(" ");

// Disc colours per state (brand teal, amber for caution, red for danger, grey when down).
const DISC: Record<LiveMarkState, [string, string]> = {
  calm: ["#0f766e", "#2a78d6"],
  fast: ["#0f766e", "#2a78d6"],
  loading: ["#0f766e", "#2a78d6"],
  resize: ["#0f766e", "#2a78d6"],
  live: ["#0f766e", "#2a78d6"],
  info: ["#0f766e", "#2a78d6"],
  play: ["#0f766e", "#2a78d6"],
  pause: ["#8a5a00", "#c98a12"],
  ok: ["#067647", "#1baf7a"],
  warn: ["#a16207", "#d97706"],
  alert: ["#b42318", "#e0452f"],
  flat: ["#4b5563", "#6b7280"],
};

// ECG monitor tiles (same as RehatMark): exactly the window width, baseline to baseline.
const TILE = {
  calm: "M0 52 L7 52 Q10.5 46 14 52 L18 52 L20.5 57 L24.5 31 L28.5 66 L31.5 52 L35 52 Q40.5 43 46 52 L56 52",
  fast: "M0 52 L3 52 L5 55 L7 30 L9 70 L11 52 Q15 45 19 52 L28 52 L31 55 L33 30 L35 70 L37 52 Q41 45 45 52 L56 52",
};

const MORPH = {
  type: "spring",
  stiffness: 260,
  damping: 24,
  mass: 0.8,
} as const;

export function LiveMark({
  size = 40,
  state = "calm",
  react = true,
  pulseKey,
  className,
}: {
  size?: number;
  state?: LiveMarkState;
  /** Beat on every tap / key press on the page, on hover, and while the window resizes. */
  react?: boolean;
  /** Change it to make the mark beat once (a new event arrived). */
  pulseKey?: string | number;
  className?: string;
}) {
  // Follows MotionConfig, so lite mode (weak devices, MotionRoot sets "always") gets the cheap path
  // too: no morph tween, no ECG scrolling, no tap listeners.
  const reduce = useReducedMotionConfig();
  const uid = useId().replace(/:/g, "");

  // Resizing the window: in a quiet moment, the line turns into <-> while you drag.
  const [resizing, setResizing] = useState(false);
  useEffect(() => {
    if (!react || reduce) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    // Ignore the first 1.5 s: page setup (fonts, hiding the native scrollbar for the ECG rail)
    // fires resize events that are not the person resizing anything.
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

  const ecg = shown === "calm" || shown === "fast";
  const glyph =
    shown === "calm" || shown === "fast" ? GLYPHS.logo : GLYPHS[shown];
  const [c0, c1] = DISC[shown];

  // One quick squeeze per interaction, at most every 350 ms.
  const [kick, setKick] = useState(0);
  const last = useRef(0);
  const beat = () => {
    const now = performance.now();
    if (now - last.current < 350) return;
    last.current = now;
    setKick((k) => k + 1);
  };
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
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={cn("live-mark", className)}
      onPointerEnter={react ? beat : undefined}
      style={{ overflow: "visible" }}
    >
      <title>Rehat</title>
      <defs>
        <linearGradient id={`lm-g-${uid}`} x1="0" x2="1" y1="0" y2="1">
          <motion.stop
            offset="0"
            initial={false}
            animate={{ stopColor: c0 }}
            transition={{ duration: 0.4 }}
          />
          <motion.stop
            offset="1"
            initial={false}
            animate={{ stopColor: c1 }}
            transition={{ duration: 0.4 }}
          />
        </linearGradient>
        <linearGradient id={`lm-f-${uid}`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset="0.3" stopColor="white" stopOpacity="1" />
          <stop offset="0.86" stopColor="white" stopOpacity="1" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id={`lm-m-${uid}`} maskUnits="userSpaceOnUse">
          <rect
            x="18"
            y="8"
            width="64"
            height="84"
            fill={`url(#lm-f-${uid})`}
          />
        </mask>
      </defs>
      {/* Squeeze per interaction (keyed so each kick replays), alarm pulse when in danger. */}
      <motion.g
        key={`k${kick}`}
        style={{ transformOrigin: "50px 50px", transformBox: "view-box" }}
        initial={false}
        animate={
          reduce
            ? { scale: 1 }
            : shown === "alert"
              ? { scale: [1, 1.1, 1] }
              : kick
                ? { scale: [1, 1.14, 0.96, 1] }
                : { scale: 1 }
        }
        transition={
          shown === "alert"
            ? { duration: 0.6, repeat: Number.POSITIVE_INFINITY }
            : { duration: 0.42, ease: "easeOut" }
        }
      >
        <circle cx="50" cy="50" r="46" fill={`url(#lm-g-${uid})`} />

        {/* ECG monitor (calm / fast). Fades out while a glyph is shown. */}
        <motion.g
          mask={`url(#lm-m-${uid})`}
          initial={false}
          animate={{ opacity: ecg ? 1 : 0 }}
          transition={{ duration: ecg ? 0.35 : 0.15, delay: ecg ? 0.2 : 0 }}
        >
          <g
            className={reduce ? undefined : "rm-scroll"}
            style={
              {
                "--rm-speed": shown === "fast" ? "0.6s" : "1.05s",
              } as React.CSSProperties
            }
          >
            {[0, 1, 2].map((i) => (
              <path
                key={i}
                d={shown === "fast" ? TILE.fast : TILE.calm}
                transform={`translate(${22 + i * 56} 0)`}
                fill="none"
                stroke="white"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
          </g>
        </motion.g>

        {/* Shapeshifting line: morphs between glyphs; hidden behind the monitor when calm. */}
        <g className={shown === "loading" && !reduce ? "lm-spin" : undefined}>
          <motion.path
            initial={false}
            animate={{ d: toD(glyph), opacity: ecg ? 0 : 1 }}
            transition={{
              d: reduce ? { duration: 0 } : MORPH,
              opacity: { duration: ecg ? 0.25 : 0.12, delay: ecg ? 0.15 : 0 },
            }}
            fill="none"
            stroke="white"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </motion.g>
    </motion.svg>
  );
}
