"use client";
import { CirclePause, OctagonAlert, Volume2, WifiOff } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
// A flat drawing of the patient app, driven by one frame of the demo simulation (synthetic data
// run through the real edge pipeline, src/lib/landing/sim.ts). Not a screenshot and not 3D.
// The island at the top morphs (shared layout, spring) into the alert when something happens,
// the same way the real phone app surfaces cues: the alert grows out of the same object.
import { Glitch } from "@/components/fx/Glitch";
import { AngleGauge } from "@/components/rehab/AngleGauge";
import { StatusPill } from "@/components/ui/StatusPill";
import { cn } from "@/lib/cn";
import { DEMO_ENVELOPE } from "@/lib/landing/content";
import type { SimFrame } from "@/lib/landing/sim";
import { IllustrativeTag } from "./kit";
import { PHASE_UI } from "./simUi";

const ISLAND = { type: "spring", stiffness: 380, damping: 30 } as const;

type Island =
  | { kind: "idle" }
  | { kind: "cue"; text: string }
  | { kind: "lost" }
  | { kind: "calib" };

function islandFor(frame: SimFrame, cue: string | null): Island {
  if (frame.phase === "lost") return { kind: "lost" };
  if (cue) return { kind: "cue", text: cue };
  if (frame.phase === "calibrating") return { kind: "calib" };
  return { kind: "idle" };
}

function IslandView({ island }: { island: Island }) {
  const open = island.kind !== "idle";
  return (
    <motion.div
      layout
      transition={ISLAND}
      className={cn(
        "mx-auto flex items-center justify-center overflow-hidden bg-black text-white",
        open
          ? "min-h-11 w-[92%] gap-2 rounded-[1.4rem] px-3 py-2"
          : "h-7 w-24 rounded-full",
      )}
      aria-live="polite"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {open && (
          <motion.div
            key={island.kind === "cue" ? island.text : island.kind}
            initial={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }}
            transition={{ duration: 0.3 }}
            className="flex min-w-0 items-center gap-2 text-left text-[0.72rem] leading-snug"
          >
            {island.kind === "cue" && (
              <>
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-danger text-danger-fg">
                  <Volume2 size={14} aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold">“{island.text}”</span>
                  <span className="block text-white/60">
                    Lewat batas dari terapis
                  </span>
                </span>
              </>
            )}
            {island.kind === "lost" && (
              <>
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-warning text-black">
                  <WifiOff size={14} aria-hidden />
                </span>
                <span className="font-semibold">
                  <Glitch trigger="lost">
                    Sensor berhenti · latihan dijeda
                  </Glitch>
                </span>
              </>
            )}
            {island.kind === "calib" && (
              <span className="font-semibold">Tahan diam 3 detik…</span>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function Body({ frame }: { frame: SimFrame }) {
  const ui = PHASE_UI[frame.phase];
  const paused = frame.phase === "paused" || frame.phase === "lost";
  return (
    <>
      <div className="mt-1 rounded-[1.4rem] border border-border/50 bg-surface-2/55 p-2.5">
        <AngleGauge
          angleDeg={frame.angle}
          limitDeg={DEMO_ENVELOPE.maxAngleDeg}
          over={frame.over}
        />
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <StatusPill tone={ui.tone} label={ui.label} />
        <span className="font-mono text-sm tabular-nums text-muted">
          rep {frame.reps}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-surface-2/80 px-2.5 py-2">
          <div className="text-[0.68rem] text-muted">Kecepatan</div>
          <div className="font-mono text-[0.95rem] leading-snug tabular-nums whitespace-nowrap">
            {frame.angle === null ? "–" : frame.vel.toFixed(0)}
            <span className="text-xs text-muted">°/s</span>
          </div>
        </div>
        <div className="rounded-2xl bg-surface-2/80 px-2.5 py-2">
          <div className="text-[0.68rem] text-muted">Batas</div>
          <div className="font-mono text-[0.95rem] leading-snug tabular-nums whitespace-nowrap">
            {DEMO_ENVELOPE.maxAngleDeg}°
            <span className="text-xs text-muted">
              {" "}
              · {DEMO_ENVELOPE.maxVelDegPerS}°/s
            </span>
          </div>
        </div>
      </div>
      <motion.div
        layout
        aria-hidden
        className={cn(
          "mt-3 flex min-h-12 items-center justify-center gap-2 rounded-full text-sm font-semibold",
          paused
            ? "bg-primary text-primary-fg"
            : "border border-border-control text-text",
        )}
      >
        {paused ? (
          "Lanjutkan"
        ) : (
          <>
            <CirclePause size={16} /> Jeda
          </>
        )}
      </motion.div>
    </>
  );
}

/**
 * variant "phone": a full phone outline (hero, wide screens).
 * variant "card": a compact panel with the same content (pinned at the top on phones, where a
 * full phone drawing would not leave room to read).
 */
export function PhoneScreen({
  frame,
  cue,
  variant = "phone",
  className,
}: {
  frame: SimFrame;
  cue: string | null;
  variant?: "phone" | "card";
  className?: string;
}) {
  const island = islandFor(frame, cue);
  if (variant === "card") {
    return (
      <div className={cn("glass rounded-[1.6rem] p-3", className)}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">Angkat lengan</span>
          <StatusPill
            tone={PHASE_UI[frame.phase].tone}
            label={PHASE_UI[frame.phase].label}
          />
        </div>
        <div className="mt-2 grid grid-cols-[1fr_auto] items-center gap-3">
          <AngleGauge
            angleDeg={frame.angle}
            limitDeg={DEMO_ENVELOPE.maxAngleDeg}
            over={frame.over}
            className="max-w-[12rem]"
          />
          <div className="space-y-1 text-right font-mono text-sm tabular-nums">
            <div>rep {frame.reps}</div>
            <div className="text-muted">
              {frame.angle === null ? "–" : frame.vel.toFixed(0)}°/s
            </div>
          </div>
        </div>
        <AnimatePresence initial={false}>
          {island.kind !== "idle" && island.kind !== "calib" && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={ISLAND}
              className="overflow-hidden"
            >
              <div
                className={cn(
                  "mt-2 flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-medium",
                  island.kind === "cue"
                    ? "bg-danger text-danger-fg"
                    : "bg-warning-soft text-warning",
                )}
              >
                {island.kind === "cue" ? (
                  <OctagonAlert size={16} aria-hidden />
                ) : (
                  <WifiOff size={16} aria-hidden />
                )}
                {island.kind === "cue"
                  ? `“${island.text}”`
                  : "Sensor berhenti · dijeda"}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }
  return (
    <div
      className={cn(
        "relative mx-auto w-[17rem] rounded-[2.9rem] bg-[#0b0f0e] p-[0.55rem] shadow-[0_50px_100px_-40px_rgb(11_31_28/0.55),0_0_0_1px_rgb(255_255_255/0.08)_inset] sm:w-[18.5rem]",
        className,
      )}
    >
      <div className="relative flex flex-col overflow-hidden rounded-[2.4rem] bg-surface px-3.5 pt-3 pb-4 text-text">
        <IslandView island={island} />
        <div className="mt-4 flex items-baseline justify-between px-1">
          <div>
            <div className="text-[0.7rem] text-muted">Latihan hari ini</div>
            <div className="font-display text-lg font-semibold tracking-tight">
              Angkat lengan
            </div>
          </div>
          <span className="text-[0.7rem] text-muted">lengan kanan</span>
        </div>
        <Body frame={frame} />
        <div className="mt-3 flex justify-center">
          <IllustrativeTag />
        </div>
      </div>
    </div>
  );
}
