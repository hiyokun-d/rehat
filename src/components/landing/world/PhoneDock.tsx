"use client";
// An empty box a section reserves for the companion phone (see companion.ts). It is laid out like
// any element, so the phone can never cover text: it only ever flies into space kept free for it.
// It only takes space once the 3D world is running; on lite devices and slow networks (no 3D)
// it renders nothing, so the layout has no holes.
import { cn } from "@/lib/cn";
import type { DockMode } from "./companion";
import { useWorldReady } from "./worldStore";

export function PhoneDock({
  mode,
  className,
}: {
  mode: DockMode;
  className?: string;
}) {
  const ready = useWorldReady();
  if (!ready) return null;
  return (
    <div
      aria-hidden
      data-phone-dock={mode}
      className={cn("pointer-events-none", className)}
    />
  );
}
