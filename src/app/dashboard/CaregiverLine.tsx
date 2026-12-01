"use client";
// Who looks after this patient at home (active, consented CareLinks), on the nurse's list.
// Several are possible: first name + "+N", full list in the tooltip.
import { HeartHandshake } from "lucide-react";
import { cn } from "@/lib/cn";

export function CaregiverLine({
  caregivers,
  className,
}: {
  caregivers?: { id: string; displayName: string }[];
  className?: string;
}) {
  const list = caregivers ?? [];
  return (
    <span
      className={cn(
        "flex min-w-0 items-center gap-1.5 text-sm",
        list.length ? "text-fg" : "text-muted",
        className,
      )}
      title={list.map((c) => c.displayName).join(", ") || undefined}
    >
      <HeartHandshake
        size={14}
        aria-hidden
        className={cn("shrink-0", list.length > 0 && "text-primary")}
      />
      <span className="truncate">
        {list.length === 0
          ? "Belum ada pendamping"
          : `${list[0].displayName}${list.length > 1 ? ` +${list.length - 1}` : ""}`}
      </span>
    </span>
  );
}
