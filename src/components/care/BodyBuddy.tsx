"use client";
// "Si Rehat": a small side-view character that mirrors the patient's connected phones.
// - Each body segment with a phone on it moves with that phone's measured tilt and is coloured
//   by the phone's condition (src/lib/live/condition.ts). Segments without a phone stay grey.
// - The face shows the worst condition across all phones (calm, focused, worried, alarmed,
//   sleepy), so the nurse reads the state in one glance from across the room.
// It is an ILLUSTRATION: the tilt of one phone is drawn as the tilt of that segment from hanging
// straight down, in one plane. It does not show the real 3D pose and is not a measurement.
import { motion, useReducedMotion } from "motion/react";
import type { Cond, CondTone } from "@/lib/live/condition";
import type { Segment, Side } from "@/lib/live/placement";

export interface BuddySegment {
  segment: Segment;
  side: Side;
  angleDeg: number | null;
  tone: CondTone;
}

/**
 * A limit drawn on the figure: the therapist's max angle for one arm segment, as a dashed
 * "ghost" limb plus a soft wedge from rest (0°) to the limit. Used by the caregiver view so
 * "batas 90°" is something you SEE, not a number you have to understand. Drawing only; the
 * phone does the real check against the therapist's envelope.
 */
export interface BuddyGhost {
  segment: "upper-arm" | "forearm";
  side: Side;
  limitDeg: number;
}

const TONE: Record<CondTone, string> = {
  danger: "var(--color-danger)",
  warning: "var(--color-warning)",
  ok: "var(--color-success)",
  info: "var(--color-series-1)",
  muted: "var(--color-muted)",
};
const IDLE = "var(--color-border)";

type Mood = "calm" | "focus" | "worried" | "alarmed" | "sleepy" | "paused";

function moodOf(c: Cond | null): Mood {
  switch (c?.code) {
    case "lost-while-running":
    case "sensor-lost":
    case "breach":
      return "alarmed";
    case "near-limit":
      return "worried";
    case "calibrating":
      return "focus";
    case "paused":
      return "paused";
    case "running":
      return "calm";
    default:
      return "sleepy";
  }
}

const BUBBLE: Record<Mood, string> = {
  calm: "Gerakan aman",
  focus: "Diam bentar, lagi kalibrasi…",
  worried: "Hati-hati, dekat batas",
  alarmed: "Perlu dicek sekarang",
  sleepy: "Belum latihan",
  paused: "Istirahat dulu",
};

const rad = (d: number) => (d * Math.PI) / 180;
/** End of a segment that starts at (x,y), hangs at `deg` from straight down; dir 1 = forward. */
const end = (x: number, y: number, len: number, deg: number, dir: 1 | -1) => ({
  x: x + len * Math.sin(rad(deg)) * dir,
  y: y + len * Math.cos(rad(deg)),
});

const spring = { type: "spring", stiffness: 140, damping: 20 } as const;

function Limb({
  a,
  b,
  color,
  width,
  phone,
}: {
  a: { x: number; y: number };
  b: { x: number; y: number };
  color: string;
  width: number;
  phone: boolean;
}) {
  return (
    <>
      {/* Thin outline in the card colour so a limb in front of the body still reads as a limb. */}
      <motion.line
        initial={false}
        animate={{ x1: a.x, y1: a.y, x2: b.x, y2: b.y }}
        transition={spring}
        stroke="var(--color-surface)"
        strokeWidth={width + 4}
        strokeLinecap="round"
      />
      <motion.line
        initial={false}
        animate={{ x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: color }}
        transition={spring}
        strokeWidth={width}
        strokeLinecap="round"
      />
      {phone && (
        <motion.rect
          initial={false}
          animate={{ x: (a.x + b.x) / 2 - 4, y: (a.y + b.y) / 2 - 6 }}
          transition={spring}
          width="8"
          height="12"
          rx="2"
          fill="var(--color-text)"
          stroke="var(--color-surface)"
          strokeWidth="1.5"
        />
      )}
    </>
  );
}

export function BodyBuddy({
  segments,
  worst,
  size = 220,
  ghosts = [],
  bubble,
  caption,
  annotate = false,
}: {
  segments: BuddySegment[];
  worst: Cond | null;
  size?: number;
  ghosts?: BuddyGhost[];
  /** Override the speech bubble text; null hides it. */
  bubble?: string | null;
  /** Override the caption under the figure; null hides it. */
  caption?: string | null;
  /**
   * Point at the parts with a line + a labelled box (team, 1 Dec 2026): the arm with the phone,
   * the therapist's limit, the safe zone, the face. The figure then fills the width it gets.
   */
  annotate?: boolean;
}) {
  const reduce = useReducedMotion();
  const mood = moodOf(worst);
  const find = (seg: Segment, side: Side) =>
    segments.find((s) => s.segment === seg && s.side === side);
  const ang = (seg: Segment, side: Side, fallback = 0) =>
    find(seg, side)?.angleDeg ?? fallback;
  const col = (seg: Segment, side: Side) => {
    const s = find(seg, side);
    return s ? TONE[s.tone] : IDLE;
  };
  const has = (seg: Segment, side: Side) => !!find(seg, side);

  // Trunk and head lean forward with their phones.
  const trunkDeg = ang("trunk", "C");
  // Proportions (side view, 260 tall): head ~1/7 of the figure, arm tip at mid-thigh.
  const hip = { x: 100, y: 148 };
  const neck = end(hip.x, hip.y, -64, -trunkDeg, 1); // up from the hip
  const shoulder = end(hip.x, hip.y, -56, -trunkDeg, 1);
  const headDeg = ang("head", "C");
  const headC = end(neck.x, neck.y, -22, -headDeg, 1);

  // Where the callouts point (filled in while drawing the arm that has a phone / a limit).
  const anchors: {
    seg?: { x: number; y: number };
    limit?: { x: number; y: number };
    zone?: { x: number; y: number };
  } = {};

  // Phone on the trunk or head (not drawn by side()): point at those instead. Called while
  // rendering the notes, after side("L") / side("R") have filled anchors.seg for limbs.
  const segAnchor = () =>
    anchors.seg ??
    (has("trunk", "C")
      ? { x: (hip.x + neck.x) / 2, y: (hip.y + neck.y) / 2 }
      : has("head", "C")
        ? { x: headC.x, y: headC.y + 12 }
        : undefined);

  const side = (s: Side, dx: number) => {
    // Rest pose for segments without any reading: arms hang slightly forward with a soft elbow,
    // so they do not disappear into the body. Purely a drawing default, not a measured angle.
    const rest =
      s === "L" ? { ua: 14, fa: 28, th: -3 } : { ua: 6, fa: 18, th: 3 };
    const ua = ang("upper-arm", s, rest.ua);
    // A forearm without its own phone continues the upper arm (rigid elbow) when the upper arm
    // is measured; otherwise it keeps the relaxed rest bend.
    const fa = ang("forearm", s, has("upper-arm", s) ? ua : rest.fa);
    const ha = ang("hand", s, fa);
    const sh = { x: shoulder.x + dx, y: shoulder.y };
    const el = end(sh.x, sh.y, 40, ua, 1);
    const wr = end(el.x, el.y, 36, fa, 1);
    const hd = end(wr.x, wr.y, 10, ha, 1);
    const th = ang("thigh", s, rest.th);
    const sk = ang("shank", s, has("thigh", s) ? th : 0);
    const ft = ang("foot", s, 0);
    const hp = { x: hip.x + dx, y: hip.y };
    const kn = end(hp.x, hp.y, 50, th, 1);
    const an = end(kn.x, kn.y, 46, sk, -1); // knee bends backward
    const to = {
      x: an.x + 16 * Math.cos(rad(ft)),
      y: an.y - 16 * Math.sin(rad(ft)),
    };
    const ghostOf = (seg: BuddyGhost["segment"]) =>
      ghosts.find((g) => g.segment === seg && g.side === s);
    const gUa = ghostOf("upper-arm");
    const gFa = ghostOf("forearm");
    // Wedge from hanging straight down (0°) to the limit, around the joint the segment turns on.
    const wedge = (c: { x: number; y: number }, r: number, deg: number) => {
      const d = Math.max(0, Math.min(179, deg));
      const p = end(c.x, c.y, r, d, 1);
      return `M${c.x},${c.y} L${c.x},${c.y + r} A${r},${r} 0 ${d > 180 ? 1 : 0},0 ${p.x.toFixed(1)},${p.y.toFixed(1)} Z`;
    };
    const ghost = (
      c: { x: number; y: number },
      len: number,
      g: BuddyGhost | undefined,
    ) => {
      if (!g) return null;
      const tip = end(c.x, c.y, len + 8, g.limitDeg, 1);
      anchors.limit = tip;
      anchors.zone = end(c.x, c.y, (len + 8) * 0.62, g.limitDeg / 2, 1);
      return (
        <g aria-hidden>
          <path
            d={wedge(c, len + 8, g.limitDeg)}
            fill="var(--color-success)"
            opacity={0.12}
          />
          <line
            x1={c.x}
            y1={c.y}
            x2={tip.x}
            y2={tip.y}
            stroke="var(--color-danger)"
            strokeWidth={2}
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
          <circle cx={tip.x} cy={tip.y} r={3} fill="var(--color-danger)" />
        </g>
      );
    };
    // "HP di sini" points at whichever segment carries a phone (any limb, not just the arm).
    const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    });
    if (!anchors.seg) {
      if (has("upper-arm", s)) anchors.seg = mid(sh, el);
      else if (has("forearm", s)) anchors.seg = mid(el, wr);
      else if (has("hand", s)) anchors.seg = mid(wr, hd);
      else if (has("thigh", s)) anchors.seg = mid(hp, kn);
      else if (has("shank", s)) anchors.seg = mid(kn, an);
      else if (has("foot", s)) anchors.seg = mid(an, to);
    }
    return (
      <g opacity={s === "L" ? 0.45 : 1}>
        {ghost(sh, 40, gUa)}
        {ghost(el, 36, gFa)}
        <Limb
          a={hp}
          b={kn}
          color={col("thigh", s)}
          width={13}
          phone={has("thigh", s)}
        />
        <Limb
          a={kn}
          b={an}
          color={col("shank", s)}
          width={11}
          phone={has("shank", s)}
        />
        <Limb
          a={an}
          b={to}
          color={col("foot", s)}
          width={8}
          phone={has("foot", s)}
        />
        <Limb
          a={sh}
          b={el}
          color={col("upper-arm", s)}
          width={11}
          phone={has("upper-arm", s)}
        />
        <Limb
          a={el}
          b={wr}
          color={col("forearm", s)}
          width={9}
          phone={has("forearm", s)}
        />
        <Limb
          a={wr}
          b={hd}
          color={col("hand", s)}
          width={9}
          phone={has("hand", s)}
        />
      </g>
    );
  };

  const eyes =
    mood === "sleepy" ? (
      <>
        <path
          d="M-9,-3 q4,3 8,0"
          stroke="var(--color-text)"
          strokeWidth="2"
          fill="none"
        />
        <path
          d="M3,-3 q4,3 8,0"
          stroke="var(--color-text)"
          strokeWidth="2"
          fill="none"
        />
      </>
    ) : (
      <>
        <circle
          cx="-5"
          cy="-3"
          r={mood === "alarmed" ? 3.2 : 2.2}
          fill="var(--color-text)"
        />
        <circle
          cx="7"
          cy="-3"
          r={mood === "alarmed" ? 3.2 : 2.2}
          fill="var(--color-text)"
        />
      </>
    );
  const mouth = {
    calm: "M-4,7 q5,5 10,0",
    focus: "M-3,8 h8",
    worried: "M-4,9 q5,-3 10,0",
    alarmed: "M-2,6 a3,4 0 1,0 6,0 a3,4 0 1,0 -6,0",
    sleepy: "M-2,8 h5",
    paused: "M-3,8 h8",
  }[mood];

  return (
    <figure className="flex flex-col items-center">
      {bubble !== null && (
        <motion.div
          key={mood}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mb-1 rounded-full px-3 py-1 text-sm font-semibold ${
            mood === "alarmed"
              ? "bg-danger-soft text-danger"
              : mood === "worried" || mood === "paused"
                ? "bg-warning-soft text-warning"
                : mood === "calm"
                  ? "bg-success-soft text-success"
                  : "bg-surface-2 text-muted"
          }`}
        >
          {bubble ?? BUBBLE[mood]}
        </motion.div>
      )}
      <motion.svg
        viewBox={annotate ? "-112 -2 424 264" : "0 0 200 260"}
        width={annotate ? "100%" : size}
        height={annotate ? undefined : (size * 260) / 200}
        style={annotate ? { maxWidth: (size * 424) / 200 } : undefined}
        role="img"
        aria-label={`Ilustrasi pasien: ${bubble ?? BUBBLE[mood]}`}
        animate={
          reduce || mood !== "alarmed" ? { x: 0 } : { x: [0, -3, 3, -2, 0] }
        }
        transition={{ duration: 0.4, repeat: mood === "alarmed" ? 2 : 0 }}
      >
        <ellipse
          cx="100"
          cy="248"
          rx="60"
          ry="6"
          fill="var(--color-surface-2)"
        />
        {side("L", -6)}
        <motion.line
          initial={false}
          animate={{
            x1: hip.x,
            y1: hip.y,
            x2: neck.x,
            y2: neck.y,
            stroke:
              col("trunk", "C") === IDLE
                ? "var(--color-primary-soft)"
                : col("trunk", "C"),
          }}
          transition={spring}
          strokeWidth="26"
          strokeLinecap="round"
        />
        {has("trunk", "C") && (
          <rect
            x={(hip.x + neck.x) / 2 - 4}
            y={(hip.y + neck.y) / 2 - 6}
            width="8"
            height="12"
            rx="2"
            fill="var(--color-text)"
          />
        )}
        <motion.g
          initial={false}
          animate={{ x: headC.x, y: headC.y }}
          transition={spring}
        >
          <circle
            r="20"
            fill="var(--color-surface)"
            stroke={has("head", "C") ? col("head", "C") : "var(--color-border)"}
            strokeWidth="4"
          />
          <g transform="translate(4,0)">
            {eyes}
            <path
              d={mouth}
              stroke="var(--color-text)"
              strokeWidth="2"
              fill={mood === "alarmed" ? "var(--color-text)" : "none"}
              strokeLinecap="round"
            />
          </g>
          {mood === "sleepy" && !reduce && (
            <motion.text
              x="14"
              y="-18"
              fontSize="12"
              fill="var(--color-muted)"
              animate={{ opacity: [0, 1, 0], y: [-14, -26] }}
              transition={{ duration: 2, repeat: Number.POSITIVE_INFINITY }}
            >
              z
            </motion.text>
          )}
          {mood === "paused" && (
            <g transform="translate(18,-24)">
              <rect width="4" height="11" fill="var(--color-warning)" />
              <rect x="7" width="4" height="11" fill="var(--color-warning)" />
            </g>
          )}
        </motion.g>
        {side("R", 6)}
        {annotate && (
          <Notes
            reduce={!!reduce}
            notes={[
              {
                key: "face",
                at: { x: headC.x - 12, y: headC.y + 4 },
                box: { x: -108, y: 10 },
                label: "Muka = status",
                color: "var(--color-text)",
              },
              segAnchor() && {
                key: "seg",
                at: segAnchor() as { x: number; y: number },
                box: { x: -108, y: 130 },
                label: "HP di sini",
                color: "var(--color-primary)",
              },
              anchors.limit && {
                key: "limit",
                at: anchors.limit,
                box: { x: 204, y: 10 },
                label: "Batas terapis",
                color: "var(--color-danger)",
              },
              anchors.zone && {
                key: "zone",
                at: anchors.zone,
                box: { x: 204, y: 196 },
                label: "Zona aman",
                color: "var(--color-success)",
              },
            ]}
          />
        )}
      </motion.svg>
      {caption !== null && (
        <figcaption className="mt-1 max-w-[16rem] text-center text-xs text-muted">
          {caption ??
            "Gambar dari kemiringan tiap HP, satu bidang aja. Bukan posisi 3D asli. Sisi kiri digambar samar di belakang."}
        </figcaption>
      )}
    </figure>
  );
}

// --- callouts: a dot on the part, a line, a box that names it ----------------------------------

const NOTE_W = 104;
const NOTE_H = 30;

interface Note {
  key: string;
  at: { x: number; y: number };
  box: { x: number; y: number };
  label: string;
  color: string;
}

/**
 * Draws once per mount: each line grows from the part to its box, then the box pops in, one
 * after another. The dots/lines then follow the arm live (plain attributes, no extra animation).
 * Reduced motion / lite: drawn at once.
 */
function Notes({
  notes,
  reduce,
}: {
  notes: (Note | undefined | false)[];
  reduce: boolean;
}) {
  return (
    <g>
      {notes
        .filter((n): n is Note => !!n)
        .map((n, i) => {
          const left = n.box.x < 0;
          const ex = left ? n.box.x + NOTE_W : n.box.x;
          const ey = n.box.y + NOTE_H / 2;
          const delay = 0.3 + i * 0.4;
          const t = (d: number) =>
            reduce ? { duration: 0 } : { delay: d, duration: 0.35 };
          // Rough Poppins width per char at 13: squeeze only if the label would overflow.
          const squeeze = n.label.length * 8 > NOTE_W - 18;
          return (
            <g key={n.key}>
              <motion.path
                d={`M${n.at.x.toFixed(1)},${n.at.y.toFixed(1)} L${ex},${ey}`}
                fill="none"
                stroke={n.color}
                strokeWidth={1.6}
                strokeLinecap="round"
                initial={reduce ? false : { pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={t(delay)}
              />
              <motion.circle
                cx={n.at.x}
                cy={n.at.y}
                r={3.8}
                fill="var(--color-surface)"
                stroke={n.color}
                strokeWidth={2.2}
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={t(delay - 0.1)}
              />
              <motion.g
                initial={reduce ? false : { opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                style={{
                  transformBox: "fill-box",
                  originX: left ? 1 : 0,
                  originY: 0.5,
                }}
                transition={
                  reduce
                    ? { duration: 0 }
                    : {
                        delay: delay + 0.3,
                        type: "spring",
                        stiffness: 320,
                        damping: 20,
                      }
                }
              >
                <rect
                  x={n.box.x}
                  y={n.box.y}
                  width={NOTE_W}
                  height={NOTE_H}
                  rx={9}
                  fill="var(--color-surface)"
                  stroke={n.color}
                  strokeWidth={1.6}
                />
                <rect
                  x={n.box.x + (left ? NOTE_W - 4 : 0)}
                  y={n.box.y + 7}
                  width={4}
                  height={NOTE_H - 14}
                  rx={2}
                  fill={n.color}
                />
                <text
                  x={n.box.x + NOTE_W / 2}
                  y={n.box.y + NOTE_H / 2 + 4.5}
                  textAnchor="middle"
                  fontSize={13}
                  fontWeight={700}
                  fill="var(--color-text)"
                  {...(squeeze
                    ? {
                        textLength: NOTE_W - 18,
                        lengthAdjust: "spacingAndGlyphs" as const,
                      }
                    : {})}
                >
                  {n.label}
                </text>
              </motion.g>
            </g>
          );
        })}
    </g>
  );
}
