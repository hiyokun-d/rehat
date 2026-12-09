"use client";
// One-tap demo login for judges / reviewers. Tapping a card TYPES the demo email and password
// into the real form fields (so it is obvious what happens), then submits the form.
// Fast on purpose: ~1 s from tap to submit, and every step is visible:
//   card presses in -> light sweeps across it -> fields fill letter by letter (focus glow) ->
//   tick pops on the card -> form submits (the form's own button shows the loading state).
// Reduced motion: fields fill at once, then submit.
//
// Credentials come ONLY from env (NEXT_PUBLIC_DEMO_*), never from the repo. They are public by
// design (shipped to every visitor), so use them only on a demo deployment whose data is
// synthetic. Not set = this component renders nothing.
import {
  ArrowRight,
  Check,
  HeartHandshake,
  LayoutDashboard,
  type LucideIcon,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";

export type DemoRole = "nurse" | "patient" | "caregiver";

// Must be written out literally: Next only inlines NEXT_PUBLIC_* when it sees the full name.
const ACCOUNTS: Record<
  DemoRole,
  {
    email?: string;
    password?: string;
    label: string;
    sub: string;
    icon: LucideIcon;
  }
> = {
  nurse: {
    email: process.env.NEXT_PUBLIC_DEMO_NURSE_EMAIL,
    password: process.env.NEXT_PUBLIC_DEMO_NURSE_PASSWORD,
    label: "Terapis",
    sub: "Dashboard, daftar pasien, batas",
    icon: LayoutDashboard,
  },
  caregiver: {
    // Rehat Care uses the patient credentials when no separate caregiver demo account is configured.
    email:
      process.env.NEXT_PUBLIC_DEMO_CAREGIVER_EMAIL ||
      process.env.NEXT_PUBLIC_DEMO_PATIENT_EMAIL,
    password:
      process.env.NEXT_PUBLIC_DEMO_CAREGIVER_PASSWORD ||
      process.env.NEXT_PUBLIC_DEMO_PATIENT_PASSWORD,
    label: "Pendamping",
    sub: "Report, live, dan artinya, dari HP",
    icon: HeartHandshake,
  },
  patient: {
    email: process.env.NEXT_PUBLIC_DEMO_PATIENT_EMAIL,
    password: process.env.NEXT_PUBLIC_DEMO_PATIENT_PASSWORD,
    label: "Pasien",
    sub: "App HP, latihan hari ini",
    icon: Smartphone,
  },
};

export const hasDemo = (role: DemoRole) =>
  !!(ACCOUNTS[role].email && ACCOUNTS[role].password);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * @param here     the role this form logs in as (gets the autofill card)
 * @param elsewhere other roles shown as links to their own app (e.g. patient -> /phone)
 * @param onType   receives the partially typed values on every keystroke
 * @param onSubmit called once both fields are filled
 */
export function DemoLogin({
  here,
  elsewhere = [],
  onType,
  onSubmit,
  className,
}: {
  here: DemoRole;
  elsewhere?: { role: DemoRole; href: string }[];
  onType: (email: string, password: string) => void;
  onSubmit: () => void;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const [state, setState] = useState<"idle" | "typing" | "done">("idle");
  const others = elsewhere.filter((o) => hasDemo(o.role));
  if (!hasDemo(here) && others.length === 0) return null;

  const run = async () => {
    const { email = "", password = "" } = ACCOUNTS[here];
    if (state !== "idle") return;
    setState("typing");
    if (reduce) {
      onType(email, password);
    } else {
      // ~18 ms per email letter, password a bit faster; capped so long emails stay quick.
      const per = Math.min(18, 520 / Math.max(1, email.length));
      for (let i = 1; i <= email.length; i++) {
        onType(email.slice(0, i), "");
        await sleep(per);
      }
      const perPw = Math.min(14, 260 / Math.max(1, password.length));
      for (let i = 1; i <= password.length; i++) {
        onType(email, password.slice(0, i));
        await sleep(perPw);
      }
    }
    setState("done");
    await sleep(reduce ? 0 : 220);
    onSubmit();
    // Allow another try if the login fails and the form stays on screen.
    setTimeout(() => setState("idle"), 1500);
  };

  const me = ACCOUNTS[here];
  const Icon = me.icon;
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
      className={cn(
        "min-w-0 overflow-hidden rounded-(--radius-card) border border-dashed border-primary/40 bg-primary-soft/40 p-2.5 sm:p-3",
        className,
      )}
    >
      <div className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold text-primary">
        <Sparkles size={15} aria-hidden />
        Akun juri
      </div>
      <div className="space-y-2">
        {hasDemo(here) && (
          <motion.button
            type="button"
            onClick={run}
            disabled={state !== "idle"}
            whileTap={{ scale: 0.97 }}
            whileHover={{ y: -1 }}
            transition={{ type: "spring", stiffness: 500, damping: 30 }}
            className="relative flex min-h-16 w-full min-w-0 items-center gap-2.5 overflow-hidden rounded-2xl bg-surface p-2.5 text-left shadow-(--shadow-card) disabled:cursor-default sm:gap-3 sm:p-3"
            aria-label={`Masuk otomatis sebagai ${me.label}`}
          >
            {/* Light sweep while the fields are being filled. */}
            <AnimatePresence>
              {state === "typing" && !reduce && (
                <motion.span
                  aria-hidden
                  className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-primary/15 to-transparent"
                  initial={{ left: "-50%" }}
                  animate={{ left: "110%" }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: 0.7,
                    ease: "easeInOut",
                    repeat: Number.POSITIVE_INFINITY,
                  }}
                />
              )}
            </AnimatePresence>
            <span className="relative grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-fg">
              <AnimatePresence mode="popLayout" initial={false}>
                {state === "done" ? (
                  <motion.span
                    key="ok"
                    initial={{ scale: 0, rotate: -90 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 520, damping: 18 }}
                  >
                    <Check size={20} aria-hidden />
                  </motion.span>
                ) : (
                  <motion.span
                    key="icon"
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.4, opacity: 0 }}
                  >
                    <Icon size={20} aria-hidden />
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
            <span className="relative min-w-0 flex-1">
              <span className="block font-semibold">{me.label}</span>
              <span className="block truncate text-sm text-muted">
                {state === "typing"
                  ? "Ngisi otomatis…"
                  : state === "done"
                    ? "Masuk…"
                    : me.sub}
              </span>
            </span>
            <span className="relative shrink-0 whitespace-nowrap rounded-full bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-fg sm:px-3 sm:text-sm">
              Isi & masuk
            </span>
          </motion.button>
        )}
        {others.map((o) => {
          const a = ACCOUNTS[o.role];
          const OIcon = a.icon;
          return (
            <Link
              key={o.role}
              href={o.href}
              className="group flex min-h-14 w-full min-w-0 items-center gap-2.5 rounded-2xl px-2.5 py-2 text-left transition-colors hover:bg-surface/70 sm:gap-3 sm:px-3"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted">
                <OIcon size={18} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                  Coba sebagai {a.label.toLowerCase()}
                </span>
                <span className="block truncate text-xs text-muted">
                  Buka {o.href}, lalu pakai tombol masuk cepat di sana
                </span>
              </span>
              <ArrowRight
                size={16}
                aria-hidden
                className="shrink-0 text-muted transition-transform group-hover:translate-x-1"
              />
            </Link>
          );
        })}
      </div>
    </motion.div>
  );
}
