// The Rehat mark: a teal disc with a heartbeat line. Static drawing = public/brand/rehat-icon.svg.
//
// Animated, it behaves like a real ECG monitor: a P-QRS-T waveform scrolls right-to-left through
// a window in the disc, fading in on the right and out on the left. The RHYTHM says what the app
// is doing, and switching state swaps the waveform with a quick blur cross-fade:
//   intro  disc pops, the logo line draws itself, then the monitor starts      (app opening)
//   calm   normal rhythm, about one beat per second                            (all normal)
//   fast   quick, compressed beats                                             (loading / busy / slow)
//   beat   one tall beat, then calm                                            (something happened)
//   ok     the line settles into a check mark                                  (success)
//   alert  irregular, chaotic trace + disc pulse                               (danger)
//   flat   flat line, desaturated disc                                         (offline / down)
//   still  the static logo line                                                (static places)
// Pure SVG + CSS (no JS), so it renders on the server and animates before React loads (boot
// splash). Reduced motion: no scrolling, the static logo line shows instead.
// Change `beatKey` to replay a one-shot state (beat / ok) on each new event.
import { useId } from "react";
import { cn } from "@/lib/cn";

export type MarkState =
  | "intro"
  | "calm"
  | "fast"
  | "beat"
  | "ok"
  | "alert"
  | "flat"
  | "still";

/** The logo's own line (also the favicon). */
export const LOGO_LINE = "M22 52 L37 52 L45 34 L55 68 L63 52 L78 52";
const CHECK = "M30 53 L44 66 L72 36";

// One tile = exactly the visible window width (56 user units, x 22..78), drawn from x = 0.
// Each tile starts and ends on the baseline (y 52), so copies join without a seam.
const W = 56;
const TILES = {
  // P wave, Q dip, tall R, S dip, T wave: one beat per tile.
  calm: "M0 52 L7 52 Q10.5 46 14 52 L18 52 L20.5 57 L24.5 31 L28.5 66 L31.5 52 L35 52 Q40.5 43 46 52 L56 52",
  // Two compressed beats per tile.
  fast: "M0 52 L3 52 L5 55 L7 30 L9 70 L11 52 Q15 45 19 52 L28 52 L31 55 L33 30 L35 70 L37 52 Q41 45 45 52 L56 52",
  // One extra-tall beat (used once, then calm).
  beat: "M0 52 L10 52 Q13 46 16 52 L20 52 L22 58 L25 16 L28 80 L31 52 L36 52 Q41 42 46 52 L56 52",
  // Irregular, chaotic: no clear beats.
  alert:
    "M0 52 Q3 38 7 58 Q10 70 14 44 Q17 30 21 62 Q24 74 28 42 Q31 32 35 60 Q39 70 42 46 Q46 34 50 58 Q53 64 56 52",
  flat: "M0 52 L56 52",
} as const;
type Tile = keyof typeof TILES;

const SPEED: Record<Tile, string> = {
  calm: "1.05s",
  fast: "0.6s",
  beat: "0.7s",
  alert: "0.55s",
  flat: "2s",
};

function Monitor({
  tile,
  mask,
  className,
}: {
  tile: Tile;
  mask: string;
  className?: string;
}) {
  const d = TILES[tile];
  return (
    <g className={cn("rm-swap", className)} mask={`url(#${mask})`}>
      <g
        className="rm-scroll"
        style={{ "--rm-speed": SPEED[tile] } as React.CSSProperties}
      >
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            d={d}
            transform={`translate(${22 + i * W} 0)`}
            fill="none"
            stroke="white"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </g>
    </g>
  );
}

function Line({ d, className }: { d: string; className?: string }) {
  return (
    <path
      className={className}
      pathLength={100}
      d={d}
      fill="none"
      stroke="white"
      strokeWidth="8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

export function RehatMark({
  size = 40,
  state = "calm",
  beatKey,
  className,
}: {
  size?: number;
  state?: MarkState;
  beatKey?: string | number;
  className?: string;
}) {
  // Unique ids per instance. With shared ids, url(#id) resolves to the FIRST copy in the page
  // (the boot splash), which is visibility:hidden once it lifts, and that hid every line.
  const uid = useId().replace(/:/g, "");
  const gid = `rm-g-${uid}`;
  const fid = `rm-f-${uid}`;
  const mid = `rm-m-${uid}`;
  return (
    <svg
      // Re-mount per state (and per event for one-shots) so the swap/one-shot animations replay.
      key={`${state}-${beatKey ?? ""}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={cn("rehat-mark", `rehat-mark--${state}`, className)}
    >
      <title>Rehat</title>
      <defs>
        <linearGradient id={gid} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#0f766e" />
          <stop offset="1" stopColor="#2a78d6" />
        </linearGradient>
        {/* Monitor window: fades out on the left (old trace), in on the right (new trace). */}
        <linearGradient id={fid} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset="0.3" stopColor="white" stopOpacity="1" />
          <stop offset="0.86" stopColor="white" stopOpacity="1" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <mask id={mid} maskUnits="userSpaceOnUse">
          <rect x="18" y="8" width="64" height="84" fill={`url(#${fid})`} />
        </mask>
      </defs>
      <circle
        className="rm-disc"
        cx="50"
        cy="50"
        r="46"
        fill={`url(#${gid})`}
      />

      {/* Animated layers (hidden for reduced motion). */}
      <g className="rm-live">
        {state === "intro" && (
          <>
            <Line d={LOGO_LINE} className="rm-draw rm-first" />
            <Monitor tile="calm" mask={mid} className="rm-then" />
          </>
        )}
        {state === "beat" && (
          <>
            <Monitor tile="beat" mask={mid} className="rm-first" />
            <Monitor tile="calm" mask={mid} className="rm-then" />
          </>
        )}
        {(state === "calm" ||
          state === "fast" ||
          state === "alert" ||
          state === "flat") && <Monitor tile={state} mask={mid} />}
        {state === "ok" && <Line d={CHECK} className="rm-draw rm-swap" />}
        {state === "still" && <Line d={LOGO_LINE} />}
      </g>

      {/* Reduced motion: one still line. */}
      <path
        className="rm-static"
        d={
          state === "ok"
            ? CHECK
            : state === "flat"
              ? "M22 52 L78 52"
              : LOGO_LINE
        }
        fill="none"
        stroke="white"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
