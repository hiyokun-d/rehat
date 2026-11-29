// Call-to-action buttons chosen per device (CTA_BY_DEVICE in src/lib/landing/content.ts).
// Both sets are rendered and CSS shows one: pointer-coarse = touch phone/tablet, pointer-fine
// = mouse/trackpad. No JavaScript decides it, so the right buttons are there on first paint,
// even on a slow phone before scripts load.
import { ArrowRight, LayoutDashboard, QrCode, Smartphone } from "lucide-react";
import { TransitionLink } from "@/components/fx/TransitionLink";
import { cn } from "@/lib/cn";
import {
  CTA,
  CTA_BY_DEVICE,
  type DeviceKind,
  TRY_ON_PHONE,
} from "@/lib/landing/content";

const ITEMS = {
  dashboard: { ...CTA.dashboard, icon: LayoutDashboard, route: true },
  phone: { ...CTA.phone, icon: Smartphone, route: true },
  "try-on-phone": { ...TRY_ON_PHONE, icon: QrCode, route: false },
} as const;

const SHOW: Record<DeviceKind, string> = {
  desktop: "hidden pointer-fine:flex",
  phone: "flex pointer-fine:hidden",
};

export function DeviceCtas({
  dark = false,
  emphasis = false,
}: {
  dark?: boolean;
  /** Makes the primary CTA pop on a dark page (used by the closing section). */
  emphasis?: boolean;
}) {
  return (
    <>
      {(Object.keys(CTA_BY_DEVICE) as DeviceKind[]).map((device) => (
        <div key={device} className={cn("flex-wrap gap-3", SHOW[device])}>
          {CTA_BY_DEVICE[device].map(({ id, primary }) => {
            const it = ITEMS[id];
            const Icon = it.icon;
            const cls = cn(
              "group inline-flex min-h-14 items-center gap-2 rounded-full px-6 text-base font-semibold transition",
              primary
                ? dark
                  ? "bg-white text-ink hover:opacity-85"
                  : emphasis
                    ? "outro-primary bg-primary text-primary-fg hover:bg-primary-hover"
                    : "bg-ink text-on-ink hover:bg-ink-2"
                : dark
                  ? "border border-white/25 text-on-ink hover:bg-white/10"
                  : "border border-text/15 bg-surface/70 text-text backdrop-blur hover:bg-surface",
            );
            const inner = (
              <>
                {!primary && <Icon size={18} aria-hidden />}
                {it.label}
                {primary && (
                  <ArrowRight
                    size={18}
                    aria-hidden
                    className="transition-transform group-hover:translate-x-1"
                  />
                )}
              </>
            );
            return it.route ? (
              <TransitionLink key={id} href={it.href} className={cls}>
                {inner}
              </TransitionLink>
            ) : (
              <a key={id} href={it.href} className={cls}>
                {inner}
              </a>
            );
          })}
        </div>
      ))}
    </>
  );
}
