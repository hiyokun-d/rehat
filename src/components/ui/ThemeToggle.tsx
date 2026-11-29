"use client";
// Light/dark switch. The palette itself lives in globals.css under [data-theme="dark"]; this
// component only writes the attribute and remembers the choice. The inline script in
// app/layout.tsx restores it before first paint, so there is no flash of the wrong theme.
// Icons are selected in CSS (.theme-icon-light / .theme-icon-dark), never in React state, which
// keeps server and client markup identical.
//
// The switch animates with the View Transitions API: the new theme grows as a circle from the
// button over the old one (~420 ms, expo-out), and the icon spins in. Short on purpose, so older
// users are never kept waiting, and it is one clear motion instead of every colour fading.
// No support / reduced motion / lite devices: the theme changes instantly.
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/cn";

const STORAGE_KEY = "rehat-theme";

function apply(next: "light" | "dark") {
  const root = document.documentElement;
  // Freeze CSS transitions for the switch (see [data-theme-switching] in globals.css), then let
  // them run again after two frames, once the new colours have been painted.
  root.dataset.themeSwitching = "";
  root.dataset.theme = next;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (root.dataset.themeAnim === undefined)
        delete root.dataset.themeSwitching;
    }),
  );
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Storage can be blocked (private mode). The toggle still works for this page.
  }
}

export function ThemeToggle({ className }: { className?: string }) {
  return (
    <button
      type="button"
      aria-label="Ganti tema terang atau gelap"
      title="Ganti tema terang/gelap"
      onClick={(e) => {
        const root = document.documentElement;
        const next = root.dataset.theme === "dark" ? "light" : "dark";
        const doc = document as Document & {
          startViewTransition?: (cb: () => void) => { ready: Promise<void> };
        };
        const calm =
          window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
          root.dataset.lite !== undefined;
        if (!doc.startViewTransition || calm) return apply(next);

        // Circle from the button's centre to the farthest corner of the screen.
        const r = e.currentTarget.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        const end = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y),
        );
        root.dataset.themeAnim = "";
        const vt = doc.startViewTransition(() => apply(next));
        vt.ready
          .then(
            () =>
              root.animate(
                {
                  clipPath: [
                    `circle(0px at ${x}px ${y}px)`,
                    `circle(${end}px at ${x}px ${y}px)`,
                  ],
                },
                {
                  duration: 420,
                  easing: "cubic-bezier(0.16, 1, 0.3, 1)",
                  pseudoElement: "::view-transition-new(root)",
                },
              ).finished,
          )
          .catch(() => {})
          .finally(() => {
            delete root.dataset.themeAnim;
            delete root.dataset.themeSwitching;
          });
      }}
      className={cn(
        "group grid size-9 shrink-0 place-items-center rounded-full border border-border bg-surface/80 text-muted transition-[color,background-color,transform] hover:bg-surface-2 hover:text-text active:scale-90",
        className,
      )}
    >
      <Sun className="theme-icon-light theme-icon" size={17} aria-hidden />
      <Moon className="theme-icon-dark theme-icon" size={17} aria-hidden />
    </button>
  );
}
