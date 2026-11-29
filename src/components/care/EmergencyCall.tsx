"use client";
// Emergency in one tap, from anywhere. Three looks of the same button:
// - "pill": red "Darurat" pill in the laptop header,
// - "icon": round icon in a crowded header (phone exercise screen),
// - "fab": the round SOS button beside the bottom tab bar on phones.
// The sheet puts the CALL buttons first (119 / 112), then anything extra (e.g. "Panggil perawat"
// for a signed-in patient), then the BE-FAST signs. Same rule as <StrokeWarning> (AGENTS.md L4):
// point to emergency services; the app does not judge whether it is a stroke.
import { Siren } from "lucide-react";
import { useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/cn";
import { StrokeWarning } from "./StrokeWarning";

export function EmergencyCall({
  variant = "pill",
  extra,
  className,
}: {
  variant?: "pill" | "icon" | "fab";
  /** Shown in the sheet between the call buttons and the BE-FAST signs. */
  extra?: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="SOS darurat: telepon 119 atau 112"
        title="Darurat"
        className={cn(
          "inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-danger font-semibold text-danger-fg transition-[background-color,transform] hover:bg-danger-hover active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger",
          variant === "pill" && "h-10 px-4 text-sm",
          variant === "icon" && "size-10",
          variant === "fab" &&
            "size-16 flex-col gap-0 text-[11px] shadow-[0_10px_30px_-8px_rgba(180,35,24,0.7)]",
          className,
        )}
      >
        <Siren size={variant === "fab" ? 24 : 18} aria-hidden />
        {variant === "pill" && <span>Darurat</span>}
        {variant === "fab" && <span className="leading-tight">SOS</span>}
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        label="Darurat"
        title="Darurat"
      >
        <StrokeWarning callsFirst afterCalls={extra} />
      </Sheet>
    </>
  );
}
