// The Rehat mark: the letter R. A thick navy stroke (white on dark), two teal "eyes" that are
// also a pause sign "||" (rehat = rest), and a teal diagonal leg. Redrawn as a vector from the
// team's "Logo Rehat.png" (same proportions, transparent background).
// Static files: src/app/icon.svg (favicon), public/brand/rehat-icon.svg, public/brand/rehat-logo*.png.
//
// The FACE (eyes + leg) says what the app is doing; the R itself stays put:
//   intro  the R draws itself, then eyes and leg pop in                 (app opening)
//   calm   eyes blink now and then                                       (all normal)
//   fast   eyes bounce one after the other                               (loading / busy / slow)
//   beat   one quick pop                                                 (something happened)
//   ok     green face + pop                                              (success)
//   alert  red face, the mark shakes                                     (danger)
//   flat   grey face, eyes closed, R faded                               (offline / down)
//   still  no motion                                                     (static places)
// Pure SVG + CSS (no JS), so it renders on the server and animates before React loads (boot
// splash). Reduced motion and lite mode: no animation, colours still change (globals.css).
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

/** Square box around the R, in the coordinates of the source PNG (1774 x 887). */
export const LOGO_VIEWBOX = "387 113.5 260 260";
/** Stem up, round top, bowl down and back in. Stroke 40, round caps. */
export const LOGO_BODY =
  "M438 338 L438 210 A87.5 65 0 0 1 613 210 L613 228 Q613 262 580 284";
export const LOGO_LEG = "M528 290 L574 340";
export const LOGO_EYES = [498, 534] as const; // x of each eye (y 193, 16 x 49, r 8)
export const LOGO_NAVY = "#13224a";
export const LOGO_TEAL = "#2fb39a";

/** Face colour per state. Shared with LiveMark. */
export const FACE: Record<string, string> = {
  ok: "#16a34a",
  warn: "#d97706",
  weak: "#d97706",
  pause: "#d97706",
  alert: "#dc2626",
  flat: "#9ca3af",
};
export const faceColor = (state: string) => FACE[state] ?? LOGO_TEAL;

/**
 * The drawing alone (no <svg>). `body` defaults to the theme token, so it is navy on light pages
 * and white on dark ones; pass "#fff" on always-dark surfaces like the island.
 */
export function LogoShapes({
  face,
  body = "var(--logo-body)",
}: {
  face: string;
  body?: string;
}) {
  return (
    <g className="rm-all">
      <path
        className="rm-body"
        pathLength={100}
        d={LOGO_BODY}
        fill="none"
        stroke={body}
        strokeWidth="40"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {LOGO_EYES.map((x, i) => (
        <rect
          key={x}
          className={cn("rm-eye", i === 1 && "rm-eye-r")}
          x={x}
          y="193"
          width="16"
          height="49"
          rx="8"
          fill={face}
          style={{ transition: "fill 0.35s ease" }}
        />
      ))}
      <path
        className="rm-leg"
        pathLength={100}
        d={LOGO_LEG}
        stroke={face}
        strokeWidth="40"
        strokeLinecap="round"
        style={{ transition: "stroke 0.35s ease" }}
      />
    </g>
  );
}

export function RehatMark({
  size = 40,
  state = "calm",
  beatKey,
  onDark,
  className,
}: {
  size?: number;
  state?: MarkState;
  /** Change it to replay a one-shot state (beat / ok) on each new event. */
  beatKey?: string | number;
  /** Always-dark background: draw the R in white whatever the theme. */
  onDark?: boolean;
  className?: string;
}) {
  return (
    <svg
      // Re-mount per state (and per event for one-shots) so the animations replay.
      key={`${state}-${beatKey ?? ""}`}
      width={size}
      height={size}
      viewBox={LOGO_VIEWBOX}
      aria-hidden="true"
      className={cn("rehat-mark", `rehat-mark--${state}`, className)}
    >
      <title>Rehat</title>
      <LogoShapes face={faceColor(state)} body={onDark ? "#fff" : undefined} />
    </svg>
  );
}
