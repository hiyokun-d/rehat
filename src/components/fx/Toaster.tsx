"use client";
// Notification system. Toasts drop in from the top-right (bottom on phones), stack with depth,
// show a draining time bar, can be swiped away, and pause while hovered.
//   const toast = useToast(); toast({ tone: "success", title: "Pasien ditambah" });
// Danger toasts never auto-close: a help request must be dismissed by a person.
// Simple toasts (no button, not danger) are shown in the Dynamic Island instead (islandBus).
import {
  CircleAlert,
  CircleCheck,
  Info,
  type LucideIcon,
  TriangleAlert,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { islandMounted, showIsland } from "@/components/ui/islandBus";
import { cn } from "@/lib/cn";
import { spring } from "./springs";

export type ToastTone = "info" | "success" | "warning" | "danger";
export interface ToastInput {
  tone?: ToastTone;
  title: string;
  body?: string;
  action?: { label: string; onClick: () => void };
  /** ms; default 4500, danger = sticky */
  duration?: number;
}
interface Toast extends ToastInput {
  id: number;
}

const Ctx = createContext<(t: ToastInput) => void>(() => {});
export const useToast = () => useContext(Ctx);

const ICON: Record<ToastTone, LucideIcon> = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
};
const TONE: Record<ToastTone, string> = {
  info: "bg-surface/95 text-text border-primary/30 [--bar:var(--color-primary)]",
  success:
    "bg-surface/95 text-text border-success/40 [--bar:var(--color-success)]",
  warning:
    "bg-surface/95 text-text border-warning/40 [--bar:var(--color-warning)]",
  danger: "border-danger bg-danger text-danger-fg [--bar:white]",
};

function ToastCard({ t, onClose }: { t: Toast; onClose: () => void }) {
  const tone = t.tone ?? "info";
  const Icon = ICON[tone];
  const duration = t.duration ?? (tone === "danger" ? 0 : 4500);
  const [paused, setPaused] = useState(false);
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -30, scale: 0.85, filter: "blur(8px)" }}
      animate={{
        opacity: 1,
        y: 0,
        scale: 1,
        filter: "blur(0px)",
        transitionEnd: { filter: "none" },
      }}
      exit={{ opacity: 0, x: 120, scale: 0.9, filter: "blur(6px)" }}
      transition={spring}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.6}
      onDragEnd={(_, i) => {
        if (Math.abs(i.offset.x) > 90) onClose();
      }}
      onHoverStart={() => setPaused(true)}
      onHoverEnd={() => setPaused(false)}
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "pointer-events-auto relative w-full overflow-hidden rounded-2xl border-2 p-3.5 pr-10 shadow-[0_18px_40px_-16px_rgb(20_32_29/0.45)] backdrop-blur-xl",
        TONE[tone],
      )}
    >
      <div className="flex gap-3">
        <motion.span
          initial={{ scale: 0, rotate: -90 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ ...spring, delay: 0.08 }}
          className="mt-0.5 shrink-0"
        >
          <Icon size={22} aria-hidden />
        </motion.span>
        <div className="min-w-0">
          <div className="text-base font-semibold">{t.title}</div>
          {t.body && <div className="text-sm opacity-85">{t.body}</div>}
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.action?.onClick();
                onClose();
              }}
              className={cn(
                "mt-2 rounded-lg px-3 py-1.5 text-sm font-semibold",
                tone === "danger"
                  ? "bg-white text-danger"
                  : "bg-primary text-primary-fg",
              )}
            >
              {t.action.label}
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        aria-label="Tutup notifikasi"
        onClick={onClose}
        className="absolute top-2.5 right-2.5 rounded-lg p-1 opacity-70 hover:opacity-100"
      >
        <X size={18} />
      </button>
      {duration > 0 && (
        <motion.span
          aria-hidden
          className="absolute bottom-0 left-0 h-1 bg-(--bar)"
          initial={{ width: "100%" }}
          animate={{ width: paused ? undefined : "0%" }}
          transition={{ duration: duration / 1000, ease: "linear" }}
          onAnimationComplete={() => !paused && onClose()}
        />
      )}
    </motion.li>
  );
}

export function Toaster({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const n = useRef(0);
  const push = useCallback((t: ToastInput) => {
    // Every simple state goes through the Dynamic Island when one is on screen. Toasts with a
    // button, and danger toasts (a help request must be dismissed by a person), stay as cards.
    if (!t.action && t.tone !== "danger" && islandMounted()) {
      showIsland({
        tone: t.tone ?? "info",
        icon: ICON[t.tone ?? "info"],
        title: t.title,
        sub: t.body,
        ms: t.duration ?? 3200,
      });
      return;
    }
    n.current += 1;
    const id = n.current;
    setList((l) => [{ ...t, id }, ...l].slice(0, 5));
  }, []);
  const close = useCallback(
    (id: number) => setList((l) => l.filter((x) => x.id !== id)),
    [],
  );
  const value = useMemo(() => push, [push]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <ol
        aria-live="polite"
        className="pointer-events-none fixed right-3 bottom-3 left-3 z-[60] flex flex-col-reverse gap-2 sm:top-24 sm:bottom-auto sm:left-auto sm:w-96 sm:flex-col"
      >
        <AnimatePresence initial={false}>
          {list.map((t) => (
            <ToastCard key={t.id} t={t} onClose={() => close(t.id)} />
          ))}
        </AnimatePresence>
      </ol>
    </Ctx.Provider>
  );
}
