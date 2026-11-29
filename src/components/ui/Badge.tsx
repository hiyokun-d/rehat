import { cn } from "@/lib/cn";

const tones = {
  neutral: "bg-surface-2 text-muted",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  success: "bg-success-soft text-success",
  primary: "bg-primary-soft text-primary-hover",
};

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: keyof typeof tones;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-sm font-medium",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

/** Was the "CONTOH" badge; removed from the UI by team decision 29 Nov 2026 (see IllustrativeTag). */
export function ExampleBadge() {
  return null;
}
