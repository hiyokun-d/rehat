"use client";
// Ruang pantau: watch up to 4 patients side by side.
//
//   - Dock (bottom): one chip per watched patient, always mounted while watched, so a patient
//     stays monitored even when minimized or when the room is closed. A chip pulses red on
//     "Lewat batas" / "Tidak terpantau" and the island shows it as a live activity.
//   - Room (overlay): the split grid. 1 = full, 2 = side by side, 3 = three columns on wide
//     screens, 4 = 2x2. Drag a tile by its handle onto another tile to swap places; the others
//     slide with layout animation. Minimize flies the tile into the dock; close breaks it apart.
//
// Rendered through a portal on <body>, so the page's resize "app close" transform never moves it.
// All numbers are the phone's own readings compared with the therapist's limit (ILLUSTRATIVE
// display rules only, see src/lib/live/condition.ts). Nothing here judges medical safety.
import {
  BellRing,
  GripVertical,
  LayoutGrid,
  Maximize2,
  Minus,
  Pause,
  Smartphone,
  X,
} from "lucide-react";
import {
  AnimatePresence,
  type DragControls,
  motion,
  useDragControls,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BodyBuddy, type BuddySegment } from "@/components/care/BodyBuddy";
import { cine, SHADOW_LIFT, spring } from "@/components/fx/springs";
import {
  type ActivityTone,
  useIsland,
  useLiveActivity,
} from "@/components/ui/Screen";
import { usePatientRoom } from "@/hooks/usePatientRoom";
import { cn } from "@/lib/cn";
import {
  type CondTone,
  phoneCondition,
  STALE_MS,
  worst,
} from "@/lib/live/condition";
import { drawAngle, exercisePlacement } from "@/lib/live/preview";
import type { LivePeer } from "@/lib/live/protocol";
import { MAX_WATCH, useWatch, type Watched, watch } from "./store";

const TONE_TEXT: Record<CondTone, string> = {
  danger: "text-danger",
  warning: "text-warning",
  ok: "text-success",
  info: "text-primary",
  muted: "text-muted",
};
const TONE_BG: Record<CondTone, string> = {
  danger: "bg-danger-soft text-danger",
  warning: "bg-warning-soft text-warning",
  ok: "bg-success-soft text-success",
  info: "bg-primary/10 text-primary",
  muted: "bg-surface-2 text-muted",
};
const TONE_DOT: Record<CondTone, string> = {
  danger: "#ef4444",
  warning: "#f59e0b",
  ok: "#10b981",
  info: "#14b8a6",
  muted: "#94a3b8",
};

/** Everything a tile, chip or island activity needs about one watched patient. */
function useWatchedPatient(id: string, me: LivePeer | null) {
  const room = usePatientRoom(id, me);
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const phones = room.peers.filter((p) => p.role === "phone");
  const rows = phones.map((p) => {
    const ph = room.phones[p.deviceId];
    const st = ph?.state ?? null;
    const cond = phoneCondition(
      {
        state: st,
        receivedAt: ph?.receivedAt ?? 0,
        lastBreachAt: ph?.breaches[0]?.at ?? null,
        hasPlacement: !!p.placement,
      },
      now,
    );
    return { p, ph, st, cond, stale: !ph || now - ph.receivedAt > STALE_MS };
  });
  const top = worst(rows.map((r) => r.cond.primary));
  // Main phone = the one in the worst state (what the nurse must see first).
  const main = rows.find((r) => r.cond.primary === top) ?? rows[0];
  const limit = main?.st?.config.envelope?.maxAngleDeg ?? null;
  const angle = main?.st && !main.stale ? main.st.angleDeg : null;
  // Speed is checked against the therapist's limit too (phoneCondition), so show it next to angle.
  const vel =
    main?.st && !main.stale && main.st.phase === "running"
      ? main.st.velDegS
      : null;
  const velLimit = main?.st?.config.envelope?.maxVelDegPerS ?? null;
  const buddy: BuddySegment[] = rows.flatMap(({ p, st, stale, cond }) => {
    // No body part picked on the phone: draw it where the exercise puts it.
    const pl = p.placement ?? exercisePlacement(st?.config.exercise);
    return pl
      ? [
          {
            segment: pl.segment,
            side: pl.side,
            // Measured angle while exercising; rough gravity preview before that (drawing only).
            angleDeg: st && !stale ? drawAngle(st).deg : null,
            tone: cond.primary.tone,
          },
        ]
      : [];
  });
  const breaches = Object.values(room.phones).reduce(
    (a, p) => a + p.breaches.length,
    0,
  );
  // Room-level states first: not connected = not monitored.
  const status: { tone: CondTone; label: string } =
    room.state === "error"
      ? { tone: "danger", label: "Live terputus" }
      : room.state !== "open"
        ? { tone: "muted", label: "Nyambung…" }
        : !top
          ? { tone: "muted", label: "Nggak ada HP" }
          : { tone: top.tone, label: top.label };
  return {
    room,
    rows,
    top,
    main,
    limit,
    angle,
    vel,
    velLimit,
    buddy,
    breaches,
    status,
    reps: rows.reduce((a, r) => a + (r.st?.reps ?? 0), 0),
    history: main?.ph?.history ?? [],
  };
}
type WP = ReturnType<typeof useWatchedPatient>;

function Spark({ h, limit }: { h: WP["history"]; limit: number | null }) {
  if (h.length < 2) return <div className="h-12 rounded-xl bg-surface-2" />;
  const t0 = h[0].at;
  const t1 = h[h.length - 1].at || t0 + 1;
  const top = Math.max((limit ?? 90) * 1.15, ...h.map((p) => p.angle), 10);
  const x = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * 200;
  const y = (v: number) => 48 - (Math.max(0, v) / top) * 44;
  return (
    <svg
      viewBox="0 0 200 50"
      className="h-12 w-full"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {limit != null && (
        <line
          x1="0"
          x2="200"
          y1={y(limit)}
          y2={y(limit)}
          stroke="var(--color-danger)"
          strokeDasharray="4 3"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      )}
      <polyline
        points={h.map((p) => `${x(p.at)},${y(p.angle)}`).join(" ")}
        fill="none"
        stroke="var(--color-primary)"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** Speed of the movement against the therapist's speed limit. Only while exercising. */
function SpeedBar({
  vel,
  limit,
}: {
  vel: number | null;
  limit: number | null;
}) {
  const pct = vel != null && limit ? Math.min(100, (vel / limit) * 100) : 0;
  const tone =
    vel == null || !limit
      ? "muted"
      : vel > limit
        ? "danger"
        : vel >= 0.85 * limit
          ? "warning"
          : "ok";
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-muted">Kecepatan</span>
        <span className="tabular-nums">
          <b className={TONE_TEXT[tone as CondTone]}>
            {vel != null ? Math.round(vel) : "–"}
          </b>
          <span className="text-muted"> / {limit ?? "–"} °/s</span>
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <motion.div
          className="h-full rounded-full"
          style={{ background: TONE_DOT[tone as CondTone] }}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ type: "spring", stiffness: 220, damping: 28 }}
        />
      </div>
    </div>
  );
}

function Tile({
  w,
  me,
  onOpen,
  count,
  onDragTo,
  setExit,
}: {
  w: Watched;
  me: LivePeer | null;
  onOpen: (id: string) => void;
  count: number;
  onDragTo: (id: string, target: string) => void;
  setExit: (k: "min" | "close") => void;
}) {
  const d = useWatchedPatient(w.id, me);
  const controls = useDragControls();
  const [dragging, setDragging] = useState(false);
  const lastSwap = useRef<{ id: string | null; at: number }>({
    id: null,
    at: 0,
  });
  const pct =
    d.angle != null && d.limit ? Math.round((d.angle / d.limit) * 100) : null;
  const danger = d.status.tone === "danger";
  const targetAt = (x: number, y: number) => {
    const el = document
      .elementsFromPoint(x, y)
      .find(
        (e) =>
          e instanceof HTMLElement &&
          e.dataset.watchTile &&
          e.dataset.watchTile !== w.id,
      );
    return (el as HTMLElement | undefined)?.dataset.watchTile ?? null;
  };
  return (
    <motion.div
      data-watch-tile={w.id}
      data-origin={`w-${w.id}`}
      // Layout + drag on the SAME element: when tiles swap mid-drag, Motion keeps the dragged
      // tile under the pointer and slides the others; on release it settles into its new slot.
      layout
      variants={{
        in: { opacity: 0, scale: 0.9, y: 24 },
        on: { opacity: 1, scale: 1, y: 0 },
        // Exit depends on why the tile leaves (AnimatePresence `custom`): minimize drops into the
        // dock, close shrinks and fades out grey.
        out: (k: "min" | "close") =>
          k === "min"
            ? {
                opacity: 0,
                scale: 0.3,
                y: "45vh",
                transition: { duration: 0.4, ease: cine },
              }
            : {
                opacity: 0,
                scale: 0.8,
                filter: "grayscale(1)",
                transition: { duration: 0.28, ease: cine },
              },
      }}
      initial="in"
      animate="on"
      exit="out"
      drag
      dragSnapToOrigin
      dragListener={false}
      dragControls={controls}
      whileDrag={{
        scale: 1.04,
        rotate: -1.5,
        zIndex: 20,
        boxShadow: SHADOW_LIFT,
      }}
      onDragStart={() => setDragging(true)}
      onDrag={(_, i) => {
        // Swap while dragging, at most once per 400 ms and never straight back to the tile we
        // just swapped with (it is still sliding under the pointer).
        const t = targetAt(
          i.point.x - window.scrollX,
          i.point.y - window.scrollY,
        );
        const now = performance.now();
        if (!t || now - lastSwap.current.at < 400 || t === lastSwap.current.id)
          return;
        lastSwap.current = { id: t, at: now };
        onDragTo(w.id, t);
      }}
      onDragEnd={() => {
        setDragging(false);
        lastSwap.current = { id: null, at: 0 };
      }}
      transition={{ layout: spring, default: { duration: 0.3, ease: cine } }}
      className={cn(
        "relative flex h-full min-h-[280px] flex-col overflow-hidden rounded-[26px] border bg-surface shadow-(--shadow-card)",
        danger ? "border-danger ring-4 ring-danger/25" : "border-border/60",
        dragging && "cursor-grabbing",
      )}
    >
      {danger && (
        <motion.div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-[26px] border-4 border-danger"
          animate={{ opacity: [0.9, 0.2, 0.9] }}
          transition={{ duration: 1.1, repeat: Number.POSITIVE_INFINITY }}
        />
      )}
      <DragBar w={w} d={d} controls={controls} />
      <div className="grid min-h-0 flex-1 grid-cols-[auto_1fr] items-center gap-3 px-4 pb-2">
        <BodyBuddy
          segments={d.buddy}
          worst={d.top}
          size={count >= 3 ? 120 : 150}
        />
        <div className="min-w-0 space-y-2">
          <div className="flex items-baseline gap-2">
            <span
              className={cn(
                "text-5xl font-bold tabular-nums",
                TONE_TEXT[d.status.tone],
              )}
            >
              {d.angle != null ? `${Math.round(d.angle)}°` : "–"}
            </span>
            {d.limit != null && (
              <span className="text-sm text-muted">
                / {d.limit}° batas terapis
              </span>
            )}
          </div>
          <div className="relative h-2.5 overflow-hidden rounded-full bg-surface-2">
            <motion.div
              className="absolute inset-y-0 left-0 rounded-full"
              style={{ background: TONE_DOT[d.status.tone] }}
              initial={false}
              animate={{ width: `${Math.min(100, pct ?? 0)}%` }}
              transition={{ type: "spring", stiffness: 180, damping: 26 }}
            />
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
            <span>
              <b className="text-text tabular-nums">{d.reps}</b> rep
            </span>
            <span>
              <b className="text-text tabular-nums">{d.rows.length}</b> HP
            </span>
            <span className={d.breaches ? "text-danger" : undefined}>
              <b className="tabular-nums">{d.breaches}</b> lewat batas
            </span>
          </div>
          <SpeedBar vel={d.vel} limit={d.velLimit} />
          <Spark h={d.history} limit={d.limit} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 bg-surface-2/50 px-3 py-2">
        <TileBtn
          icon={Pause}
          label="Jeda"
          onClick={() => d.room.send("pause", {})}
          disabled={!d.rows.length}
        />
        <TileBtn
          icon={BellRing}
          label="Bunyikan"
          onClick={() => d.room.send("ping", { kind: "chime" })}
          disabled={!d.rows.length}
        />
        <span className="flex-1" />
        <TileBtn icon={Maximize2} label="Buka" onClick={() => onOpen(w.id)} />
        <TileBtn
          icon={Minus}
          label="Kecilkan"
          iconOnly
          onClick={() => {
            setExit("min");
            watch.minimize(w.id);
          }}
        />
        <TileBtn
          icon={X}
          label="Berhenti pantau"
          iconOnly
          onClick={() => {
            setExit("close");
            watch.remove(w.id);
          }}
        />
      </div>
    </motion.div>
  );
}

// The drag handle starts the parent tile's drag (dragListener is off so buttons stay clickable).
function DragBar({
  w,
  d,
  controls,
}: {
  w: Watched;
  d: WP;
  controls: DragControls;
}) {
  return (
    <div
      className="flex cursor-grab touch-none items-center gap-2 px-4 pt-3 pb-2 select-none active:cursor-grabbing"
      onPointerDown={(e) => controls.start(e)}
    >
      <GripVertical size={18} className="text-muted" aria-hidden />
      <h3 className="min-w-0 flex-1 truncate text-lg font-semibold">
        {w.name}
      </h3>
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold",
          TONE_BG[d.status.tone],
        )}
      >
        <span
          className="size-2 rounded-full"
          style={{ background: TONE_DOT[d.status.tone] }}
          aria-hidden
        />
        {d.status.label}
      </span>
    </div>
  );
}

function TileBtn({
  icon: Icon,
  label,
  onClick,
  disabled,
  iconOnly,
}: {
  icon: typeof X;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  iconOnly?: boolean;
}) {
  return (
    <motion.button
      type="button"
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.92 }}
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-text hover:bg-surface disabled:opacity-40"
    >
      <Icon size={16} aria-hidden />
      {!iconOnly && label}
    </motion.button>
  );
}

/** One dock chip. Also publishes the island live activity and announces danger changes. */
function Chip({
  w,
  me,
  onOpen,
}: {
  w: Watched;
  me: LivePeer | null;
  onOpen: (id: string) => void;
}) {
  const d = useWatchedPatient(w.id, me);
  const publish = useLiveActivity();
  const island = useIsland();
  const tone = d.status.tone;
  const pct = d.angle != null && d.limit ? d.angle / d.limit : null;
  const send = d.room.send;
  useEffect(() => {
    publish(`watch:${w.id}`, {
      title: w.name,
      tone: tone as ActivityTone,
      detail: `${d.status.label}${d.rows.length ? ` · ${d.reps} rep` : ""}${d.vel != null ? ` · ${Math.round(d.vel)}°/s` : ""}`,
      value: d.angle != null ? `${Math.round(d.angle)}°` : undefined,
      progress: pct,
      caption:
        d.limit != null
          ? `batas dari terapis ${d.limit}°${d.velLimit != null ? ` · ${d.velLimit}°/s` : ""}`
          : undefined,
      actions: [
        { label: "Buka", icon: Maximize2, onClick: () => onOpen(w.id) },
        {
          label: "Bunyikan",
          icon: BellRing,
          onClick: () => send("ping", { kind: "chime" }),
        },
        {
          label: "Jeda",
          icon: Pause,
          onClick: () => send("pause", {}),
          danger: tone === "danger",
        },
      ],
    });
  }, [
    publish,
    w.id,
    w.name,
    tone,
    d.status.label,
    d.rows.length,
    d.reps,
    d.angle,
    pct,
    d.limit,
    onOpen,
    send,
    d.vel,
    d.velLimit,
  ]);
  useEffect(() => () => publish(`watch:${w.id}`, null), [publish, w.id]);
  // Tell the nurse once when a watched patient turns red (not on every update).
  const was = useRef<CondTone>(tone);
  useEffect(() => {
    if (tone === "danger" && was.current !== "danger")
      island({
        tone: "danger",
        title: `${w.name}: ${d.status.label}`,
        sub: "Berdasarkan batas dari terapis",
        ms: 3500,
      });
    was.current = tone;
  }, [tone, island, w.name, d.status.label]);

  return (
    <motion.button
      layout
      type="button"
      initial={{ opacity: 0, scale: 0.4, y: 20, filter: "blur(8px)" }}
      animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
      exit={{ opacity: 0, scale: 0.3, y: 20, filter: "blur(8px)" }}
      transition={spring}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.94 }}
      onClick={() => watch.minimize(w.id, false)}
      className={cn(
        "relative flex items-center gap-2 rounded-full py-1.5 pr-3.5 pl-1.5 text-sm font-semibold text-white",
        tone === "danger"
          ? "bg-[rgb(122,18,12)]"
          : "bg-white/10 hover:bg-white/15",
        !w.min && "ring-1 ring-white/25",
      )}
      title={`${w.name} · ${d.status.label}`}
    >
      {tone === "danger" && (
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-full border-2 border-red-400"
          animate={{ scale: [1, 1.25], opacity: [0.9, 0] }}
          transition={{ duration: 1, repeat: Number.POSITIVE_INFINITY }}
        />
      )}
      <span
        className="flex size-7 items-center justify-center rounded-full text-xs font-bold uppercase"
        style={{ background: TONE_DOT[tone] }}
      >
        {w.name.slice(0, 1)}
      </span>
      <span className="max-w-24 truncate">{w.name}</span>
      {d.angle != null && (
        <span className="tabular-nums text-white/70">
          {Math.round(d.angle)}°
        </span>
      )}
    </motion.button>
  );
}

export function WatchLayer({
  me,
  onOpen,
}: {
  me: LivePeer | null;
  onOpen: (id: string) => void;
}) {
  const { list, room } = useWatch();
  const [mounted, setMounted] = useState(false);
  const exitKind = useRef<"min" | "close">("close");
  useEffect(() => setMounted(true), []);
  // Esc closes the room (patients stay watched in the dock).
  useEffect(() => {
    if (!room) return;
    const k = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !document.querySelector('[aria-modal="true"]:not([data-watch-room])')
      )
        watch.setRoom(false);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [room]);
  if (!mounted || list.length === 0) return null;
  const open = list.filter((w) => !w.min);
  const n = open.length;
  const cols =
    n <= 1
      ? "grid-cols-1"
      : n === 2
        ? "md:grid-cols-2"
        : n === 3
          ? "md:grid-cols-2 xl:grid-cols-3"
          : "md:grid-cols-2";

  return createPortal(
    <>
      <AnimatePresence>
        {room && n > 0 && (
          <motion.div
            key="room"
            data-watch-room
            role="dialog"
            aria-label="Ruang pantau"
            className="fixed inset-0 z-30 flex flex-col bg-bg/80 px-3 pt-20 pb-24 backdrop-blur-md sm:px-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { delay: 0.15 } }}
          >
            <div className="mb-3 flex items-center gap-3">
              <LayoutGrid size={20} className="text-primary" aria-hidden />
              <h2 className="text-xl font-semibold">Ruang pantau</h2>
              <span className="text-sm text-muted">
                {n}/{MAX_WATCH} · geser judul kotak buat tukar posisi
              </span>
              <span className="flex-1" />
              <button
                type="button"
                onClick={() => watch.setRoom(false)}
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-surface px-4 text-sm font-semibold shadow-(--shadow-card) hover:bg-surface-2"
              >
                <Minus size={16} aria-hidden /> Kecilkan semua
              </button>
            </div>
            <div
              className={cn(
                "grid min-h-0 flex-1 auto-rows-fr gap-3 overflow-x-hidden overflow-y-auto p-1 sm:gap-4",
                cols,
              )}
            >
              <AnimatePresence mode="popLayout" custom={exitKind.current}>
                {open.map((w) => (
                  <Tile
                    key={w.id}
                    w={w}
                    me={me}
                    onOpen={onOpen}
                    count={n}
                    setExit={(k) => {
                      exitKind.current = k;
                    }}
                    onDragTo={(id, target) => watch.swap(id, target)}
                  />
                ))}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dock */}
      <motion.div
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={spring}
        className="fixed inset-x-0 bottom-4 z-40 mx-auto flex w-fit max-w-[calc(100vw-24px)] items-center gap-1.5 overflow-x-auto rounded-full border border-white/10 bg-[#0b0f0e]/92 p-1.5 shadow-[0_24px_60px_-18px_rgba(0,0,0,0.6)] backdrop-blur-xl"
      >
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={() => watch.setRoom(!room)}
          className="flex h-10 items-center gap-2 rounded-full bg-primary px-3.5 text-sm font-semibold text-primary-fg"
          aria-pressed={room}
        >
          <LayoutGrid size={16} aria-hidden />
          <span className="hidden sm:inline">
            {room ? "Tutup ruang" : "Ruang pantau"}
          </span>
        </motion.button>
        <AnimatePresence mode="popLayout">
          {list.map((w) => (
            <Chip key={w.id} w={w} me={me} onOpen={onOpen} />
          ))}
        </AnimatePresence>
      </motion.div>
    </>,
    document.body,
  );
}

/** Small toggle on patient rows/cards: add to / show in the watch room. */
export function WatchButton({
  id,
  name,
  className,
}: {
  id: string;
  name: string;
  className?: string;
}) {
  const { list } = useWatch();
  const on = list.some((w) => w.id === id);
  const full = !on && list.length >= MAX_WATCH;
  const island = useIsland();
  return (
    <motion.button
      type="button"
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.9 }}
      onClick={(e) => {
        e.stopPropagation();
        if (on) return watch.minimize(id, false);
        if (!watch.add(id, name))
          island({
            tone: "warning",
            title: `Maksimal ${MAX_WATCH} pasien`,
            sub: "Tutup satu kotak dulu",
          });
        else
          island({
            tone: "success",
            icon: LayoutGrid,
            title: `${name} dipantau`,
            ms: 1600,
          });
      }}
      disabled={full}
      title={
        full
          ? `Maksimal ${MAX_WATCH} pasien dipantau`
          : on
            ? "Sedang dipantau"
            : "Pantau di ruang pantau"
      }
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors disabled:opacity-40",
        on
          ? "bg-primary text-primary-fg"
          : "bg-surface-2 text-text hover:bg-primary/10 hover:text-primary",
        className,
      )}
    >
      {on ? (
        <Smartphone size={15} aria-hidden />
      ) : (
        <LayoutGrid size={15} aria-hidden />
      )}
      {on ? "Dipantau" : "Pantau"}
    </motion.button>
  );
}
