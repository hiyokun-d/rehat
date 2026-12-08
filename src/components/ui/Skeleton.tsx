// shadcn-style skeleton: one muted block that pulses while data is on the way. Kept local so
// the project does not take a component-library dependency for a single primitive.
import { cn } from "@/lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "animate-pulse rounded-(--radius-control) bg-border/75",
        className,
      )}
    />
  );
}
