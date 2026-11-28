"use client";
// iPhone-style app open / close for a detail view.
//   open : the window starts exactly on top of the thing you tapped (a patient card or table
//          row), with its corner radius, and springs out to fill the screen while the page
//          behind recedes; the content fades in only once the window is mostly open, so you
//          never see squashed text (same trick as iOS: shape first, content second).
//   close: the reverse, back into the same card/row (measured again at close time, so it still
//          lands right after scrolling or resizing). Esc closes; on touch, drag the grab bar down.
// FLIP with transforms only (x, y, scale): no layout thrash, runs on the compositor.
// Reduced motion / lite mode: a plain fade.
import {
  motion,
  useAnimate,
  useDragControls,
  usePresence,
  useReducedMotion,
} from "motion/react";
import { useEffect, useLayoutEffect } from "react";
import { cn } from "@/lib/cn";

const OPEN = { type: "spring", stiffness: 260, damping: 30, mass: 1 } as const;
const CLOSE = {
  type: "spring",
  stiffness: 320,
  damping: 34,
  mass: 0.9,
} as const;

export function AppWindow({
  origin,
  onClose,
  children,
  className,
  label,
}: {
  /** CSS selector of the element the window grows out of, e.g. [data-origin="p-123"]. */
  origin: string;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  label: string;
}) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const [isPresent, safeToRemove] = usePresence();
  const reduce = useReducedMotion();
  const drag = useDragControls();

  const delta = () => {
    const el = scope.current;
    const o = document.querySelector(origin);
    if (!el || !o) return null;
    const a = o.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    if (!a.width || !b.width) return null;
    return {
      x: a.left - b.left,
      y: a.top - b.top,
      sx: a.width / b.width,
      sy: a.height / b.height,
    };
  };

  // Open (runs before paint so the first frame is already on top of the card).
  // biome-ignore lint/correctness/useExhaustiveDependencies: mount-only
  useLayoutEffect(() => {
    const el = scope.current;
    const d = reduce ? null : delta();
    const content = el.querySelector("[data-win-content]");
    if (!d) {
      animate(el, { opacity: [0, 1] }, { duration: 0.2 });
      return;
    }
    animate(
      el,
      {
        x: [d.x, 0],
        y: [d.y, 0],
        scaleX: [d.sx, 1],
        scaleY: [d.sy, 1],
        opacity: [0.4, 1],
        boxShadow: [
          "0 0 0 rgba(0,0,0,0)",
          "0 40px 120px -30px rgba(10,20,18,0.55)",
        ],
      },
      OPEN,
    );
    if (content)
      animate(
        content,
        { opacity: [0, 1], filter: ["blur(10px)", "blur(0px)"] },
        { duration: 0.35, delay: 0.14, ease: [0.16, 1, 0.3, 1] },
      ).then(() => {
        // No filter left on the content at rest (it slows scrolling of long panels).
        (content as HTMLElement).style.filter = "none";
      });
  }, []);

  // Close: content out first, then the window shrinks back into its origin.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on presence change only
  useEffect(() => {
    if (isPresent) return;
    const el = scope.current;
    const d = reduce ? null : delta();
    const content = el.querySelector("[data-win-content]");
    (async () => {
      if (!d) {
        await animate(el, { opacity: 0 }, { duration: 0.15 });
        return safeToRemove();
      }
      if (content)
        animate(
          content,
          { opacity: 0, filter: "blur(8px)" },
          { duration: 0.12 },
        );
      await animate(
        el,
        { x: d.x, y: d.y, scaleX: d.sx, scaleY: d.sy, opacity: 0.3 },
        CLOSE,
      );
      safeToRemove();
    })();
  }, [isPresent]);

  // Esc closes; the page behind does not scroll while the window is open.
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <>
      <motion.div
        aria-hidden
        className="fixed inset-0 z-50 bg-[#0b1412]/35 backdrop-blur-[3px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: isPresent ? 1 : 0 }}
        transition={{ duration: 0.3 }}
        onClick={onClose}
      />
      <motion.div
        ref={scope}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        drag="y"
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, i) => {
          if (i.offset.y > 120 || i.velocity.y > 600) onClose();
        }}
        style={{ transformOrigin: "0 0", borderRadius: 28 }}
        className={cn(
          "fixed inset-0 z-50 flex flex-col overflow-hidden bg-bg will-change-transform sm:inset-3 lg:inset-4",
          className,
        )}
      >
        <div
          className="flex shrink-0 cursor-grab touch-none justify-center pt-2 pb-1 active:cursor-grabbing"
          onPointerDown={(e) => drag.start(e)}
          aria-hidden
        >
          <span className="h-1.5 w-12 rounded-full bg-border" />
        </div>
        <div
          data-win-content
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
          {children}
        </div>
      </motion.div>
    </>
  );
}
