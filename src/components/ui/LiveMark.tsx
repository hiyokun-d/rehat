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

  // One reaction per interaction, at most every 350 ms: the face winks (eyes blink once, the leg
  // gives a small kick). The R itself never scales, so the header does not jitter on every tap.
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
    setWinking(true);
    const t = setTimeout(() => setWinking(false), 420);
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
        winking && "rm-wink",
        className,
      )}
      onPointerEnter={react ? beat : undefined}
    >
      <title>Rehat</title>
      <LogoShapes face={faceColor(shown)} body={onDark ? "#fff" : undefined} />
    </svg>
  );
}
