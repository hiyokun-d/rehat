"use client";
// The nurse / therapist following this patient, on the caregiver's side, with a live dot.
// "Online" = a therapist dashboard is present in this patient's live room right now. The
// dashboard joins (presence only) the room of every patient that has a caregiver while it is
// open, so this means "the nurse's dashboard is open", not "the nurse is reading this patient".
// Several nurses are supported in the UI; today the data model has one therapist per patient,
// so presence is matched per room, not per nurse (with one nurse that is the same thing).
import { Stethoscope } from "lucide-react";
import { cn } from "@/lib/cn";

export function NurseRow({
  nurses,
  watching,
}: {
  nurses: { id: string; displayName: string }[];
  /** A therapist dashboard is in the room now (null = room not connected, unknown). */
  watching: boolean | null;
}) {
  if (!nurses.length)
    return (
      <p className="flex items-center gap-2 text-sm text-muted">
        <Stethoscope size={16} aria-hidden /> Belum ada perawat yang mantau.
      </p>
    );
  return (
    <ul className="space-y-2">
      {nurses.map((n) => (
        <li key={n.id} className="flex items-center gap-3">
          <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-surface-2 text-primary">
            <Stethoscope size={18} aria-hidden />
            <span
              aria-hidden
              className={cn(
                "absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-surface",
                watching ? "bg-success" : "bg-muted/60",
              )}
            />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold tracking-wide text-muted uppercase">
              Perawat
            </div>
            <div className="truncate font-semibold">{n.displayName}</div>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold",
              watching
                ? "bg-success-soft text-success"
                : "bg-surface-2 text-muted",
            )}
          >
            {watching === null ? "…" : watching ? "Online" : "Offline"}
          </span>
        </li>
      ))}
    </ul>
  );
}
