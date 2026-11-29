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

export function DeviceCtas({ center = false }: { center?: boolean }) {
  return (
    <>
      {(Object.keys(CTA_BY_DEVICE) as DeviceKind[]).map((device) => (
        <div
          key={device}
          className={cn(
            "flex-wrap gap-3",
            center && "justify-center",
            SHOW[device],
          )}
        >
          {CTA_BY_DEVICE[device].map(({ id, primary }) => {
            const it = ITEMS[id];
            const Icon = it.icon;
            // Apple-style pills: solid primary, glass secondary. Press = slight shrink.
            const cls = cn(
              "group inline-flex min-h-13 items-center gap-2 rounded-full px-6 text-base font-semibold transition-[transform,background-color,box-shadow] duration-300 active:scale-[0.97]",
              primary
                ? "bg-primary text-primary-fg shadow-[0_12px_30px_-12px_var(--color-primary)] hover:bg-primary-hover"
                : "glass text-text hover:bg-surface",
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
