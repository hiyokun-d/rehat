"use client";
import type { LucideIcon } from "lucide-react";
// Page shell: animated backdrop, the header that becomes a Dynamic Island, content column.
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Glitch } from "@/components/fx/Glitch";
import { cine, SHADOW_REST } from "@/components/fx/springs";
import { BodyGlyph } from "@/components/rehab/BodyGlyph";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { cn } from "@/lib/cn";
import { useDynamicFavicon } from "@/lib/favicon";
import { TransitionLink } from "../fx/TransitionLink";
import {
  type IslandEvent,
  type IslandPlacement,
  type IslandTone,
  subscribeIsland,
} from "./islandBus";
import { LiveMark, type LiveMarkState } from "./LiveMark";

function Backdrop() {
  const reduce = useReducedMotion();
  const orb = (cls: string, x: number[], y: number[], d: number) => (
    <motion.div
      className={cn("absolute rounded-full blur-3xl", cls)}
      animate={reduce ? undefined : { x, y }}
      transition={{
        duration: d,
        repeat: Number.POSITIVE_INFINITY,
        repeatType: "mirror",
        ease: "easeInOut",
      }}
    />
  );
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {orb(
        "-top-40 -left-32 size-[34rem] bg-primary/15",
        [0, 80, -20],
        [0, 40, 90],
        18,
      )}
      {orb(
        "top-1/3 -right-40 size-[30rem] bg-series-1/12",
        [0, -60, 20],
        [0, 60, -30],
        22,
      )}
      {orb(
        "-bottom-48 left-1/3 size-[28rem] bg-series-3/12",
        [0, 50, -40],
        [0, -40, 10],
        20,
      )}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,var(--color-border)_1px,transparent_0)] [background-size:22px_22px] opacity-40" />
    </div>
  );
}

/**
 * The brand mark everywhere in the apps: the R logo, whose face says what is going on (see
 * LiveMark for the states). Default: calm, blinking now and then.
 */
export function BrandMark({
  size = 40,
  state = "calm",
  beatKey,
  onDark,
}: {
  size?: number;
  state?: LiveMarkState;
  beatKey?: string | number;
  /** Always-dark surface (the island): white R. */
  onDark?: boolean;
}) {
  return (
    <LiveMark size={size} state={state} pulseKey={beatKey} onDark={onDark} />
  );
}

// ---- Dynamic Island events -------------------------------------------------------------
// Any component inside a <Screen> calls useIsland()({ tone, title, sub }). The header turns
// into the black island for the event (even at the top of the page), then morphs back.
// The event type and a global bus (for code outside <Screen>) live in ./islandBus.
export type { IslandEvent, IslandPlacement, IslandTone } from "./islandBus";

type Shown = IslandEvent & { key: number };

const IslandCtx = createContext<(e: IslandEvent | null) => void>(() => {});
export const useIsland = () => useContext(IslandCtx);
const PlaceCtx = createContext<(p: IslandPlacement) => void>(() => {});
/** Move the island at runtime, e.g. useIslandPlacement()("center") during an exercise. */
export const useIslandPlacement = () => useContext(PlaceCtx);

// ---- System status shown by the dot ----------------------------------------------------
// The island always reflects the worst of: internet, our server + database (/api/health), and
// anything a page reports (e.g. the live help channel). All fine: just the logo with a thin
// green ring. Something wrong: the dot widens to say what, amber (slow) or red (down).
export type StatusLevel = "ok" | "warn" | "down";
export interface StatusItem {
  level: StatusLevel;
  label: string;
}
const StatusCtx = createContext<(key: string, item: StatusItem | null) => void>(
  () => {},
);
/** Report a status line to the dot, e.g. useReportStatus()("live", {level:"warn", ...}). */
export const useReportStatus = () => useContext(StatusCtx);

// ---- Live activities (like iOS Live Activities) ---------------------------------------
// Ongoing things the nurse should keep an eye on, e.g. a watched patient exercising right now.
// Compact island: one small ring per activity (fill = angle as a share of the therapist's limit,
// colour = condition). Click the island: it morphs into a card with every activity in detail.
export type ActivityTone = "ok" | "warning" | "danger" | "info" | "muted";
export interface LiveActivity {
  title: string;
  /** Short state, e.g. "Latihan · 8 rep". */
  detail?: string;
  tone: ActivityTone;
  /** Big number on the right, e.g. "42°". */
  value?: string;
  /** 0..1 of the therapist's limit, null when unknown. */
  progress?: number | null;
  /** Caption under the bar, e.g. "batas terapis 100°". */
  caption?: string;
  actions?: {
    label: string;
    icon?: LucideIcon;
    onClick: () => void;
    danger?: boolean;
  }[];
}
const ActivityCtx = createContext<(id: string, a: LiveActivity | null) => void>(
  () => {},
);
/** Publish (or clear with null) a live activity under a stable id. */
export const useLiveActivity = () => useContext(ActivityCtx);
const ACT_COLOR: Record<ActivityTone, string> = {
  ok: "#34d399",
  warning: "#fbbf24",
  danger: "#f87171",
  info: "#5eead4",
  muted: "rgba(255,255,255,0.35)",
};
// Compact island shows one stable word per tone (the full detail is in the expanded card), so
// its width only changes when the state really changes.
const CONDITION_WORD: Record<ActivityTone, string> = {
  ok: "Dalam batas",
  warning: "Perhatikan",
  danger: "Cek sekarang",
  info: "Menyiapkan",
  muted: "Belum latihan",
};
const ACT_RANK: Record<ActivityTone, number> = {
  muted: 0,
  info: 1,
  ok: 2,
  warning: 3,
  danger: 4,
};

function ActRing({ a, size = 30 }: { a: LiveActivity; size?: number }) {
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, a.progress ?? 0));
  return (
    <span
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth="3"
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={ACT_COLOR[a.tone]}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={false}
          animate={{ strokeDashoffset: c * (1 - p) }}
          transition={{ type: "spring", stiffness: 180, damping: 26 }}
        />
      </svg>
      <span className="absolute text-[11px] font-bold text-white uppercase">
        {a.title.slice(0, 1)}
      </span>
      {a.tone === "danger" && (
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-full border-2 border-red-400"
          animate={{ scale: [1, 1.35], opacity: [0.9, 0] }}
          transition={{ duration: 1, repeat: Number.POSITIVE_INFINITY }}
        />
      )}
    </span>
  );
}

const RANK: Record<StatusLevel, number> = { ok: 0, warn: 1, down: 2 };
const STATUS_RING: Record<StatusLevel, string> = {
  ok: "rgba(52,211,153,0.9)",
  warn: "rgba(251,191,36,0.95)",
  down: "rgba(248,113,113,1)",
};

function useHealth(report: (k: string, i: StatusItem | null) => void) {
  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (!navigator.onLine) return;
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), 6000);
      try {
        const r = await fetch("/api/health", {
          cache: "no-store",
          signal: ctl.signal,
        });
        const b = (await r.json().catch(() => ({}))) as { db?: string };
        if (!alive) return;
        report(
          "server",
          b.db === "ok"
            ? { level: "ok", label: "Online" }
            : b.db === "slow"
              ? { level: "warn", label: "Koneksi lambat" }
              : { level: "down", label: "Server lagi gangguan" },
        );
      } catch {
        if (alive)
          report("server", {
            level: "down",
            label: "Server offline",
          });
      } finally {
        clearTimeout(t);
      }
    };
    check();
    const id = setInterval(check, 30_000);
    const onVis = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("online", check);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("online", check);
    };
  }, [report]);
}

/** Island event tone -> the shape the mark takes. */
const TONE_GLYPH: Record<IslandTone, LiveMarkState> = {
  info: "info",
  busy: "loading",
  success: "ok",
  warning: "warn",
  danger: "alert",
};

function useIslandState() {
  const [ev, setEv] = useState<Shown | null>(null);
  const [online, setOnline] = useState(true);
  const n = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((e: IslandEvent | null) => {
    clearTimeout(timer.current);
    if (!e) return setEv(null);
    n.current += 1;
    setEv({ ...e, key: n.current });
    const ms = e.ms ?? 2200;
    if (ms > 0) timer.current = setTimeout(() => setEv(null), ms);
  }, []);
  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => {
      setOnline(true);
    };
    const off = () => {
      setOnline(false);
    };
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return { ev, online, show };
}

// ---- Resize = iPhone app close / open ----------------------------------------------------
// While the window is being resized the page shrinks into a rounded, lifted "app card" (like an
// iPhone app closing into the switcher); when resizing stops it springs open again at the new
// size. Crossing the phone/laptop switch (1024 px) gives a deeper close, because the whole layout
// changes underneath. Skipped while a dialog is open (a transform on this wrapper would move the
// dialog, which is position: fixed inside it) and on reduced motion / lite mode (MotionConfig).
// No filter here on purpose: even blur(0px) would trap fixed-position children after it settles.
type ResizePhase = "idle" | "resizing" | "crossing";

// Clip, not scale: a transform on the page wrapper made every layout-animated element (buttons,
// tab pills, watch tiles) measure itself wrongly and jump around while resizing. clip-path does
// not change layout or measurements, it only crops the view into a rounded "app card".
const RESIZE_LOOK: Record<ResizePhase, Record<string, number | string>> = {
  idle: { clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1 },
  resizing: {
    clipPath: "inset(10px 14px 10px 14px round 28px)",
    opacity: 0.94,
  },
  crossing: { clipPath: "inset(28px 40px 28px 40px round 36px)", opacity: 0.6 },
};
const RESIZE_CLOSE = { type: "spring", stiffness: 320, damping: 32 } as const;
const RESIZE_OPEN = {
  type: "spring",
  stiffness: 220,
  damping: 24,
  mass: 1,
} as const;

function useResizeMorph(): ResizePhase {
  const [phase, setPhase] = useState<ResizePhase>("idle");
  useEffect(() => {
    let wide = window.innerWidth >= 1024;
    let lastW = window.innerWidth;
    let t: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      const w = window.innerWidth;
      if (Math.abs(w - lastW) < 2) return; // ignore mobile URL-bar height jitter
      lastW = w;
      if (document.querySelector('[aria-modal="true"]')) return;
      const nowWide = w >= 1024;
      const crossed = nowWide !== wide;
      wide = nowWide;
      setPhase((p) => (crossed || p === "crossing" ? "crossing" : "resizing"));
      clearTimeout(t);
      // Open again shortly after the last resize event.
      t = setTimeout(() => setPhase("idle"), crossed ? 380 : 220);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      clearTimeout(t);
    };
  }, []);
  return phase;
}

// One spring for size, radius and colour together, so the shape morphs as one object.
const shapeSpring = {
  type: "spring",
  stiffness: 300,
  damping: 32,
  mass: 1,
} as const;
const fadeFast = { duration: 0.22, ease: cine } as const;

/**
 * Page shell. At the top: a full header bar. Scroll down: it morphs into a Dynamic Island,
 * a black circle holding only the logo, top right. Events stretch the island to fit their text
 * and shrink it back. Hover / tap / keyboard focus / scrolling back up bring the full header.
 *
 * Why it is smooth: width, height and border-radius are animated as real CSS values (not a
 * scale transform), so corners stay perfectly round at every frame and text never stretches.
 * Old content fades + blurs out while new content fades in, clipped by the shape.
 */
export function Screen({
  title,
  subtitle,
  right,
  dock,
  narrow,
  wide,
  standalone,
  islandAt = "right",
  children,
}: {
  /** Where the island sits: top-left, top-centre or top-right (default). Can also be changed at
   *  runtime with useIslandPlacement() or setIslandPlacement() from ./islandBus. */
  islandAt?: IslandPlacement;
  /** The page keeps working without server/laptop (phone): connection problems shown calmly. */
  standalone?: boolean;
  /**
   * Phone pages: hides the header status chip. The bottom-right dock dot was removed (team, 30 Nov);
   * problems still show in the island, and sensor loss pauses with its own alert. Kept as a prop
   * so callers do not change.
   */
  dock?: React.ReactNode;
  /** Full-width for dense desktop tables (nurse dashboard on a laptop). */
  wide?: boolean;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  narrow?: boolean;
  children: React.ReactNode;
}) {
  const { scrollY } = useScroll();
  // The island is translucent white in light mode; follow the theme attribute written by the
  // inline script / ThemeToggle so it does not become a bright bar over a dark page.
  const [dark, setDark] = useState(false);
  const [themeFlip, setThemeFlip] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const sync = () => {
      setDark(document.documentElement.dataset.theme === "dark");
      // A theme flip must recolour the bar instantly; a spring here fades it from white to dark
      // inside the theme view transition, which reads as a flash.
      setThemeFlip(true);
      clearTimeout(t);
      t = setTimeout(() => setThemeFlip(false), 700);
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => {
      observer.disconnect();
      clearTimeout(t);
    };
  }, []);
  const [scrolled, setScrolled] = useState(false);
  const [peek, setPeek] = useState(false);
  const { ev, online, show } = useIslandState();
  const [place, setPlace] = useState<IslandPlacement>(islandAt);
  useEffect(() => setPlace(islandAt), [islandAt]);
  // Global bus: anything on the page (Toaster, hooks, modules) can show a state or move it.
  useEffect(() => subscribeIsland(show, setPlace), [show]);
  const [statuses, setStatuses] = useState<Record<string, StatusItem>>({});
  const report = useCallback((key: string, item: StatusItem | null) => {
    setStatuses((cur) => {
      const prev = cur[key];
      if (
        item &&
        prev &&
        prev.level === item.level &&
        prev.label === item.label
      )
        return cur;
      if (!item && !prev) return cur;
      const next = { ...cur };
      if (item) next[key] = item;
      else delete next[key];
      return next;
    });
  }, []);
  useHealth(report);
  const [acts, setActs] = useState<Record<string, LiveActivity>>({});
  const publish = useCallback((id: string, a: LiveActivity | null) => {
    setActs((cur) => {
      if (!a) {
        if (!(id in cur)) return cur;
        const next = { ...cur };
        delete next[id];
        return next;
      }
      const prev = cur[id];
      if (
        prev &&
        prev.title === a.title &&
        prev.detail === a.detail &&
        prev.tone === a.tone &&
        prev.value === a.value &&
        prev.progress === a.progress &&
        prev.caption === a.caption
      ) {
        // Keep callbacks fresh without a re-render.
        prev.actions = a.actions;
        return cur;
      }
      return { ...cur, [id]: a };
    });
  }, []);
  const actList = Object.entries(acts).sort(
    (x, y) => ACT_RANK[y[1].tone] - ACT_RANK[x[1].tone],
  );
  const hasActs = actList.length > 0;
  const actDanger = actList.some(([, a]) => a.tone === "danger");
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!hasActs) setExpanded(false);
  }, [hasActs]);
  const all: StatusItem[] = (
    [
      ...(online ? [] : [{ level: "down" as const, label: "Offline" }]),
      ...Object.values(statuses),
    ] as StatusItem[]
  ).map(
    (i): StatusItem =>
      // Pages that work on their own (the patient's phone): losing the server or the laptop never
      // stops the exercise, limits are checked on the phone. Say so, in amber, not alarming red.
      standalone && i.level === "down"
        ? {
            level: "warn" as const,
            label:
              i.label === "Offline"
                ? "Offline · latihan tetap jalan"
                : "Server offline · dikirim nanti",
          }
        : i,
  );
  const worstStatus = all.reduce<StatusItem>(
    (a, b) => (RANK[b.level] > RANK[a.level] ? b : a),
    { level: "ok", label: "Online" },
  );
  const problem = worstStatus.level !== "ok";
  // Announce changes of the worst status once (not every poll).
  // A status must hold for a moment before it is announced: connecting on page load, or a
  // one-poll blip, should not flash the island. "Normal lagi" only after an announced problem.
  const lastWorst = useRef<string>("ok:");
  const announcedProblem = useRef(false);
  useEffect(() => {
    const k = `${worstStatus.level}:${worstStatus.label}`;
    if (k === lastWorst.current) return;
    const t = setTimeout(
      () => {
        lastWorst.current = k;
        if (worstStatus.level === "ok") {
          if (announcedProblem.current)
            show({ tone: "success", title: "Online lagi", ms: 1800 });
          announcedProblem.current = false;
        } else {
          announcedProblem.current = true;
          show({
            tone: worstStatus.level === "down" ? "danger" : "warning",
            title: worstStatus.label,
            ms: 2600,
          });
        }
      },
      worstStatus.level === "down" ? 1200 : 4000,
    );
    return () => clearTimeout(t);
  }, [worstStatus.level, worstStatus.label, show]);
  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    if (y > 80 && y > prev) setScrolled(true);
    else if (y < 40) setScrolled(false);
  });
  const island = expanded || !!ev || (scrolled && !(peek && !hasActs));
  const tone = ev?.tone ?? "info";
  const ctx = useMemo(() => show, [show]);
  const statusBox = useRef<HTMLDivElement>(null);
  const cardBox = useRef<HTMLDivElement>(null);
  const [statusW, setStatusW] = useState(0);
  const [cardH, setCardH] = useState(0);
  const actKey = actList
    .map(
      ([id, a]) =>
        `${id}${a.tone}${a.actions?.length ?? 0}${a.progress == null}`,
    )
    .join("|");
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-measure when the content changes
  useLayoutEffect(() => {
    if (statusBox.current) setStatusW(statusBox.current.offsetWidth);
    if (cardBox.current) setCardH(cardBox.current.offsetHeight);
  }, [worstStatus.label, problem, actKey, all.length]);
  // Expanded card: close on Esc or a press outside the island.
  const headerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!expanded) return;
    const down = (e: PointerEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) setExpanded(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [expanded]);
  const resize = useResizeMorph();

  // Measure the full bar width (the slot) and the event content width.
  const slot = useRef<HTMLDivElement>(null);
  const evBox = useRef<HTMLDivElement>(null);
  const [fullW, setFullW] = useState(0);
  const [evW, setEvW] = useState(0);
  useEffect(() => {
    const el = slot.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setFullW(el.clientWidth));
    ro.observe(el);
    setFullW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-measure when the event changes
  useLayoutEffect(() => {
    if (evBox.current) setEvW(evBox.current.offsetWidth);
  }, [ev?.key]);

  const cardW = Math.min(400, fullW || 400);
  const mode: "full" | "card" | "event" | "compact" = !island
    ? "full"
    : expanded
      ? "card"
      : ev
        ? "event"
        : "compact";
  const compactWide = problem || hasActs;
  const h =
    mode === "full"
      ? 68
      : mode === "card"
        ? cardH || 200
        : mode === "event"
          ? ev?.sub
            ? 54
            : 48
          : 46;
  const w =
    mode === "full"
      ? fullW || "100%"
      : mode === "card"
        ? cardW
        : mode === "event"
          ? evW
          : compactWide
            ? statusW
            : 46;
  const bg =
    mode === "full"
      ? dark
        ? "rgba(23,35,31,0.92)"
        : "rgba(255,255,255,0.88)"
      : (mode === "event" && ev?.tone === "danger") ||
          (mode === "compact" && actDanger)
        ? "rgb(122,18,12)"
        : "rgb(11,15,14)";
  const radius = mode === "full" ? 20 : mode === "card" ? 30 : h / 2;

  // The heartbeat in the dot reacts to everything that passes through the island:
  // see markState below for which shape wins.
  const beatKey = `${ev?.key ?? 0}-${worstStatus.label}-${actKey}`;
  // A beat lasts a moment AFTER the change, so it is still visible when the island shrinks back
  // from an event to the dot.
  // Holds the tone of the event that caused the beat (so a success stays a check mark).
  const [beating, setBeating] = useState<IslandTone | null>(null);
  const firstBeat = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: beatKey is the trigger
  useEffect(() => {
    if (firstBeat.current) {
      firstBeat.current = false;
      return;
    }
    setBeating(ev?.tone ?? "info");
    const t = setTimeout(() => setBeating(null), (ev?.ms ?? 2200) + 900);
    return () => clearTimeout(t);
  }, [beatKey]);
  // The R's face shows whatever matters most right now (LiveMark): danger -> red + shake;
  // down -> grey, eyes closed; busy -> eyes hop; just succeeded -> green pop; warning -> amber;
  // a live activity running -> leg breathes; degraded network -> eyes hop; otherwise calm
  // blinking. Every new event also squeezes it once (beatKey), and resizing the window makes
  // the eyes glance left and right (handled inside LiveMark).
  const markState: LiveMarkState =
    actDanger || ev?.tone === "danger" || beating === "danger"
      ? "alert"
      : worstStatus.level === "down"
        ? "flat"
        : ev?.tone === "busy"
          ? "loading"
          : beating === "success"
            ? "ok"
            : beating === "warning"
              ? "warn"
              : beating === "info" && ev
                ? "info"
                : hasActs
                  ? "live"
                  : worstStatus.level === "warn"
                    ? "fast"
                    : "calm";
  // The browser-tab icon follows the same state (src/lib/favicon.ts).
  useDynamicFavicon(markState);

  const compactContent = (
    <span
      className={cn(
        "flex items-center gap-2",
        compactWide && "w-full py-1.5 pr-3 pl-1.5",
      )}
    >
      <span className="relative flex rounded-full">
        <motion.span
          aria-hidden
          className="absolute -inset-[3px] rounded-full border-2"
          style={{ borderColor: STATUS_RING[worstStatus.level] }}
          animate={
            worstStatus.level === "ok"
              ? { opacity: 0.6, scale: 1 }
              : { opacity: [1, 0.3, 1], scale: [1, 1.12, 1] }
          }
          transition={
            worstStatus.level === "ok"
              ? { duration: 0.3 }
              : { duration: 1.2, repeat: Number.POSITIVE_INFINITY }
          }
        />
        <BrandMark size={32} state={markState} beatKey={beatKey} onDark />
      </span>
      {problem && (
        <span
          className={cn(
            "text-xs font-semibold whitespace-nowrap",
            worstStatus.level === "down" ? "text-red-300" : "text-amber-300",
          )}
        >
          {worstStatus.label}
        </span>
      )}
      {actList.length === 1 && !problem && (
        <span className="flex flex-col text-white whitespace-nowrap">
          <span className="text-xs leading-tight font-semibold">
            {actList[0][1].title}
            {/* Fixed width so a changing angle never resizes the island. */}
            <span className="ml-1.5 inline-block w-[4ch] text-right tabular-nums">
              {actList[0][1].value ?? "–"}
            </span>
          </span>
          <span className="text-[10px] leading-tight text-white/60">
            {CONDITION_WORD[actList[0][1].tone]}
          </span>
        </span>
      )}
      {actList.map(([id, a]) => (
        <ActRing key={id} a={a} />
      ))}
    </span>
  );

  const card = (interactive: boolean) => (
    <div
      className="flex flex-col gap-3 p-4 text-white"
      style={{ width: cardW }}
    >
      <div className="flex items-center gap-2">
        <BrandMark size={26} onDark />
        <span className="flex-1 text-sm font-semibold">
          Live · {actList.length} pasien dipantau
        </span>
        {interactive && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(false);
            }}
            className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold hover:bg-white/20"
          >
            Tutup
          </button>
        )}
      </div>
      {actList.map(([id, a]) => (
        <div key={id} className="rounded-2xl bg-white/[0.06] p-3">
          <div className="flex items-center gap-3">
            <ActRing a={a} size={38} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{a.title}</p>
              {a.detail && (
                <p
                  className="truncate text-xs"
                  style={{ color: ACT_COLOR[a.tone] }}
                >
                  {a.detail}
                </p>
              )}
            </div>
            {a.value && (
              <span className="text-2xl font-bold tabular-nums">{a.value}</span>
            )}
          </div>
          {a.progress != null && (
            <div className="mt-2.5">
              <div className="relative h-1.5 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-full"
                  style={{ background: ACT_COLOR[a.tone] }}
                  initial={false}
                  animate={{ width: `${Math.min(100, a.progress * 100)}%` }}
                  transition={{ type: "spring", stiffness: 180, damping: 26 }}
                />
              </div>
              {a.caption && (
                <p className="mt-1 text-[10px] text-white/50">{a.caption}</p>
              )}
            </div>
          )}
          {a.actions && a.actions.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {a.actions.map((x) => (
                <button
                  key={x.label}
                  type="button"
                  tabIndex={interactive ? 0 : -1}
                  onClick={(e) => {
                    e.stopPropagation();
                    x.onClick();
                  }}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors",
                    x.danger
                      ? "bg-red-500/80 hover:bg-red-500"
                      : "bg-white/10 hover:bg-white/20",
                  )}
                >
                  {x.icon && <x.icon size={13} aria-hidden />}
                  {x.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      <div className="flex flex-wrap gap-x-3 gap-y-1 border-t border-white/10 pt-2">
        {(all.length ? all : [{ level: "ok" as const, label: "Online" }]).map(
          (i) => (
            <span
              key={i.label}
              className="inline-flex items-center gap-1.5 text-[11px] text-white/70"
            >
              <span
                className="size-1.5 rounded-full"
                style={{ background: STATUS_RING[i.level] }}
                aria-hidden
              />
              {i.label}
            </span>
          ),
        )}
      </div>
      <p className="text-[10px] leading-snug text-white/40">
        Warna dan cincin = sudut dibanding batas dari terapis.
      </p>
    </div>
  );

  const eventContent = ev && (
    <>
      {/* One visual language: every event shows the mark, its face coloured by the tone. */}
      {ev?.body ? (
        // Shapeshift: the R turns into a little body with the picked segment lit.
        <motion.span
          key={`${ev.body.segment}-${ev.body.side}`}
          className="flex text-white"
          initial={{ scale: 0.4, opacity: 0, rotate: -25 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 22 }}
        >
          <BodyGlyph value={ev.body} size={34} />
        </motion.span>
      ) : (
        <LiveMark
          size={32}
          state={ev?.mark ?? TONE_GLYPH[tone]}
          react={false}
          onDark
        />
      )}
      <span className="flex flex-col whitespace-nowrap">
        <span className="text-sm leading-tight font-semibold">{ev.title}</span>
        {ev.sub && (
          <span className="text-xs leading-tight text-white/70">{ev.sub}</span>
        )}
      </span>
    </>
  );

  return (
    <StatusCtx.Provider value={report}>
      <ActivityCtx.Provider value={publish}>
        <IslandCtx.Provider value={ctx}>
          <PlaceCtx.Provider value={setPlace}>
            <div
              className={cn(
                "relative mx-auto w-full flex-1 px-4 pt-5 sm:px-6",
                narrow ? "pb-24" : "pb-5",
                narrow
                  ? "max-w-md text-lg"
                  : wide
                    ? "max-w-[1600px]"
                    : "max-w-6xl",
              )}
            >
              <Backdrop />
              <div className="mb-8 h-[68px]" aria-hidden />
              <div
                className={cn(
                  // Always on top (above dialogs, overlays and toasts): every state passes through here.
                  // The island (dot / event / activity) is always on top: every state passes
                  // through it. The full header bar is not the island: it stays under dialogs and
                  // app windows (z-40) so it never covers them.
                  "pointer-events-none fixed inset-x-0 top-3 mx-auto px-3",
                  island ? "z-[9999]" : "z-40",
                  narrow
                    ? "max-w-md"
                    : wide
                      ? "max-w-[1600px] sm:px-6"
                      : "max-w-6xl sm:px-6",
                )}
              >
                <div
                  ref={slot}
                  className={cn(
                    "flex w-full",
                    place === "left"
                      ? "justify-start"
                      : place === "center"
                        ? "justify-center"
                        : "justify-end",
                  )}
                >
                  {/* invisible measuring copies (event, status) so the shape knows its target width */}
                  <div
                    ref={statusBox}
                    aria-hidden
                    className="invisible absolute flex items-center"
                  >
                    {compactContent}
                  </div>
                  <div ref={cardBox} aria-hidden className="invisible absolute">
                    {hasActs && card(false)}
                  </div>
                  <div
                    ref={evBox}
                    aria-hidden
                    className="invisible absolute flex items-center gap-2.5 py-2 pr-5 pl-2"
                  >
                    {eventContent}
                  </div>
                  <motion.header
                    ref={headerRef}
                    onHoverStart={() => setPeek(true)}
                    onHoverEnd={() => setPeek(false)}
                    onFocusCapture={() => setPeek(true)}
                    onBlurCapture={() => setPeek(false)}
                    onClick={() => {
                      if (mode !== "compact") return;
                      if (hasActs) setExpanded(true);
                      else setPeek(true);
                    }}
                    initial={false}
                    animate={{
                      width: w,
                      height: h,
                      borderRadius: radius,
                      backgroundColor: bg,
                      boxShadow: island
                        ? bg === "rgb(122,18,12)"
                          ? "0 0 0 4px rgba(239,68,68,0.25), 0 22px 50px -12px rgba(180,35,24,0.7)"
                          : "0 18px 40px -12px rgba(0,0,0,0.5)"
                        : SHADOW_REST,
                    }}
                    transition={
                      themeFlip
                        ? {
                            ...shapeSpring,
                            backgroundColor: { duration: 0 },
                            boxShadow: { duration: 0 },
                          }
                        : shapeSpring
                    }
                    className={cn(
                      "pointer-events-auto relative overflow-hidden border",
                      mode === "compact" && hasActs && "cursor-pointer",
                      island
                        ? "border-white/5"
                        : "border-border/60 backdrop-blur-xl",
                    )}
                  >
                    {/* Full bar: fixed width, pinned right, so the shape shrinks into the top-right corner. */}
                    <motion.div
                      initial={false}
                      animate={{
                        opacity: island ? 0 : 1,
                        filter: island ? "blur(10px)" : "blur(0px)",
                        scale: island ? 0.94 : 1,
                      }}
                      transition={fadeFast}
                      style={{
                        width: fullW || "100%",
                        // The full bar stays pinned to the side the island shrinks into.
                        ...(place === "left" ? { left: 0 } : { right: 0 }),
                      }}
                      className={cn(
                        "absolute inset-y-0 flex items-center justify-between gap-3 px-4",
                        island && "pointer-events-none",
                      )}
                      aria-hidden={island}
                    >
                      {/* Logo + name always lead home to the landing page. */}
                      <TransitionLink
                        href="/"
                        label="Rehat"
                        className="flex min-w-0 items-center gap-3 rounded-2xl"
                      >
                        <BrandMark
                          size={40}
                          state={markState}
                          beatKey={beatKey}
                        />
                        <div className="min-w-0">
                          <h1 className="max-w-[42vw] truncate text-lg leading-tight font-bold tracking-tight sm:max-w-none sm:text-2xl">
                            <Glitch hover trigger={title}>
                              {title}
                            </Glitch>
                          </h1>
                          {subtitle && (
                            <p className="hidden truncate text-sm text-muted sm:block">
                              {subtitle}
                            </p>
                          )}
                        </div>
                      </TransitionLink>
                      <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
                        {hasActs && (
                          <button
                            type="button"
                            onClick={() => setExpanded(true)}
                            aria-label={`Live: ${actList.length} pasien dipantau`}
                            className={cn(
                              "flex items-center gap-1 rounded-full px-1.5 py-1 transition-transform hover:scale-105",
                              actDanger
                                ? "bg-[rgb(122,18,12)]"
                                : "bg-[#0b0f0e]",
                            )}
                          >
                            {actList.map(([id, x]) => (
                              <ActRing key={id} a={x} size={26} />
                            ))}
                          </button>
                        )}
                        {/* Shown only when something is wrong: the green "all good" dot was noise (team, 1 Dec). */}
                        {!dock && worstStatus.level !== "ok" && (
                          <StatusChip all={all} worst={worstStatus} />
                        )}
                        <ThemeToggle />
                        {right}
                      </div>
                    </motion.div>

                    {/* Island: logo only, or the current event. */}
                    <AnimatePresence initial={false}>
                      {island && (
                        <motion.div
                          key={
                            mode === "card"
                              ? "card"
                              : mode === "event"
                                ? `e-${ev?.key}`
                                : "compact"
                          }
                          initial={{
                            opacity: 0,
                            filter: "blur(8px)",
                            scale: 0.8,
                          }}
                          animate={{
                            opacity: 1,
                            filter: "blur(0px)",
                            scale: 1,
                          }}
                          exit={{ opacity: 0, filter: "blur(8px)", scale: 0.8 }}
                          transition={{ ...fadeFast, delay: 0.06 }}
                          style={{
                            transformOrigin:
                              place === "left"
                                ? "0% 0%"
                                : place === "center"
                                  ? "50% 0%"
                                  : "100% 0%",
                          }}
                          className={cn(
                            "absolute top-0 right-0 flex items-center text-white",
                            mode === "card" ? "items-start" : "bottom-0",
                            mode === "event" && "left-0 gap-2.5 py-2 pr-5 pl-2",
                            mode === "compact" && "left-0 justify-center",
                          )}
                          role="status"
                          aria-live={tone === "danger" ? "assertive" : "polite"}
                        >
                          {mode === "card"
                            ? card(true)
                            : mode === "event"
                              ? eventContent
                              : compactContent}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.header>
                </div>
              </div>
              <motion.div
                className="space-y-6"
                initial={false}
                animate={{
                  ...RESIZE_LOOK[resize],
                  // Leave no clip-path on the page at rest.
                  transitionEnd:
                    resize === "idle" ? { clipPath: "none" } : undefined,
                }}
                transition={resize === "idle" ? RESIZE_OPEN : RESIZE_CLOSE}
              >
                {children}
              </motion.div>
            </div>
          </PlaceCtx.Provider>
        </IslandCtx.Provider>
      </ActivityCtx.Provider>
    </StatusCtx.Provider>
  );
}

/** In the full header: one chip with the overall state; hover/focus lists every line. */
function StatusChip({
  all,
  worst,
  dock = false,
  extra,
}: {
  all: StatusItem[];
  worst: StatusItem;
  dock?: boolean;
  extra?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const items = all.length
    ? all
    : [{ level: "ok" as const, label: "Ngecek koneksi…" }];
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover only previews; the button toggles
    <span
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        aria-label={`${worst.label}. Ketuk buat lihat detail`}
        title={worst.label}
        aria-expanded={open}
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-full ring-2",
          dock ? "bg-[#0b1412]/95" : "bg-surface/80",
          worst.level === "ok"
            ? "ring-success"
            : worst.level === "warn"
              ? "ring-warning"
              : "ring-danger",
        )}
      >
        <span
          className="size-3 rounded-full"
          style={{ background: STATUS_RING[worst.level] }}
          aria-hidden
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            initial={{ opacity: 0, y: -6, scale: 0.95, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, y: -6, scale: 0.95, filter: "blur(6px)" }}
            transition={{ duration: 0.2 }}
            className={cn(
              "absolute right-0 z-10 w-60 space-y-1.5 rounded-2xl border border-border/60 bg-surface p-3 text-text shadow-xl",
              dock ? "bottom-full mb-2" : "top-full mt-2",
            )}
          >
            {items.map((i) => (
              <li key={i.label} className="flex items-center gap-2 text-sm">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: STATUS_RING[i.level] }}
                  aria-hidden
                />
                {i.label}
              </li>
            ))}
            {extra && (
              <li className="mt-2 border-t border-border/60 pt-2">
                <div className="flex flex-wrap gap-2">{extra}</div>
              </li>
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </span>
  );
}
