"use client";
// Caregiver exercising FOR a patient on /phone (?for=<id>): who they are doing it for stays on
// screen on every tab (Latihan / Riwayat / Akun) and on the exercise screen, so the caregiver
// never has to go back to /care just to check which patient is active (team, 1 Dec 2026).
import { ArrowLeftRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";

export function ActingStrip({
  id,
  name,
  live,
  canLeave = true,
}: {
  id: string;
  name: string;
  /** Realtime room state: open = the therapist / care screens can see this phone. */
  live: "off" | "connecting" | "open" | "error";
  /** False mid-exercise: leaving must go through Selesai / Stop so the session is saved. */
  canLeave?: boolean;
}) {
  const on = live === "open";
  return (
    <div className="flex items-center gap-3 rounded-(--radius-card) border border-border/60 bg-surface p-3 shadow-(--shadow-card)">
      <span
        aria-hidden
        className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-lg font-bold text-primary"
      >
        {name.trim().charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold tracking-wide text-muted uppercase">
          Lagi latihan bareng
        </div>
        <div className="truncate text-lg leading-tight font-bold">{name}</div>
      </div>
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
          on ? "bg-success-soft text-success" : "bg-surface-2 text-muted",
        )}
      >
        <span
          aria-hidden
          className={cn("size-2 rounded-full", on ? "bg-success" : "bg-muted")}
        />
        {on ? "Live" : live === "error" ? "Off" : "…"}
      </span>
      {canLeave && (
        <Link
          href={`/care?p=${id}`}
          aria-label="Ganti pasien, balik ke Care"
          className="grid size-11 shrink-0 place-items-center rounded-full text-primary hover:bg-primary-soft"
        >
          <ArrowLeftRight size={20} aria-hidden />
        </Link>
      )}
    </div>
  );
}
