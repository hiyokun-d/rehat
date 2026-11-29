"use client";
// Light/dark switch. The palette itself lives in globals.css under [data-theme="dark"]; this
// component only writes the attribute and remembers the choice. The inline script in
// app/layout.tsx restores it before first paint, so there is no flash of the wrong theme.
// Icons are selected in CSS (.theme-icon-light / .theme-icon-dark), never in React state, which
// keeps server and client markup identical.
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/cn";

const STORAGE_KEY = "rehat-theme";

export function ThemeToggle({ className }: { className?: string }) {
  return (
    <button
      type="button"
      aria-label="Ganti tema terang atau gelap"
      title="Ganti tema terang/gelap"
      onClick={() => {
        const root = document.documentElement;
        const next = root.dataset.theme === "dark" ? "light" : "dark";
        root.dataset.theme = next;
        try {
          localStorage.setItem(STORAGE_KEY, next);
        } catch {
          // Storage can be blocked (private mode). The toggle still works for this page.
        }
      }}
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full border border-border bg-surface/80 text-muted transition-colors hover:bg-surface-2 hover:text-text",
        className,
      )}
    >
      <Sun className="theme-icon-light" size={17} aria-hidden />
      <Moon className="theme-icon-dark" size={17} aria-hidden />
    </button>
  );
}
