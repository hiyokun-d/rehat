"use client";
// Top of the home screen (phone and laptop): greeting + live state, the number tiles, and the
// add-patient pill that morphs into a form.
import type { LucideIcon } from "lucide-react";
import { HandHelping, Plus, Search, UserPlus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CountUp } from "@/components/care/Motion";
import { cine, morph, soft } from "@/components/fx/springs";
import { Button, useAction } from "@/components/ui/Button";
import { useIsland, useReportStatus } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/cn";
import { api, type DashError, fmtDate } from "./_lib/api";

export type TileTone = "danger" | "warning" | "success" | "primary" | undefined;

const tileTone: Record<NonNullable<TileTone> | "none", string> = {
  danger:
    "bg-danger text-danger-fg shadow-[0_14px_30px_-14px_var(--color-danger)]",
  warning: "bg-warning-soft text-warning ring-2 ring-warning/40",
  success: "bg-success-soft text-success",
  primary:
    "bg-primary text-primary-fg shadow-[0_14px_30px_-14px_var(--color-primary)]",
  none: "bg-surface text-text border border-border/60 shadow-(--shadow-card)",
};

/** One big number. Pops when the number changes so a new help request is noticed. */
export function StatTile({
  icon: Icon,
  value,
  label,
  sub,
  tone,
  pulse,
  onClick,
}: {
  icon: LucideIcon;
  value: number | string;
  label: string;
  sub?: string;
  tone?: TileTone;
  pulse?: boolean;
  onClick?: () => void;
}) {
  const cls = cn(
    "relative h-full w-full overflow-hidden rounded-(--radius-card) p-4 text-left transition-colors duration-500",
    tileTone[tone ?? "none"],
    onClick && "cursor-pointer hover:brightness-[1.05]",
  );
  const body = (
    <>
      {pulse && (
        <motion.span
          aria-hidden
          className="absolute inset-0 rounded-(--radius-card) ring-4 ring-danger"
          animate={{ opacity: [0.8, 0], scale: [1, 1.08] }}
          transition={{ duration: 1.4, repeat: Number.POSITIVE_INFINITY }}
        />
      )}
      <div className="flex items-start justify-between gap-2">
        <motion.div
          key={String(value)}
          initial={{ scale: 1.25, filter: "blur(4px)" }}
          animate={{
            scale: 1,
            filter: "blur(0px)",
            transitionEnd: { filter: "none" },
          }}
          transition={soft}
          className={cn(
            "origin-left leading-none font-bold tracking-tight tabular-nums",
            typeof value === "string" && value.length > 5
              ? "text-2xl"
              : "text-4xl",
          )}
        >
          {typeof value === "number" ? <CountUp value={value} /> : value}
        </motion.div>
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl",
            tone === "danger" || tone === "primary"
              ? "bg-white/20"
              : "bg-primary-soft text-primary",
          )}
        >
          <Icon size={20} aria-hidden />
        </span>
      </div>
      <div className="mt-2 text-base leading-snug font-semibold">{label}</div>
      {sub && (
        <div
          className={cn(
            "text-sm",
            // Same colour as the tile's own text (dark on light red in dark mode, white on dark
            // red in light mode), slightly softer. A fixed white failed contrast in dark mode.
            tone === "danger" || tone === "primary"
              ? "font-medium opacity-90"
              : "text-muted",
          )}
        >
          {sub}
        </div>
      )}
    </>
  );
  if (!onClick) return <motion.div className={cls}>{body}</motion.div>;
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-label={`${label}: ${String(value)}. Lihat daftar pasien`}
      className={cls}
    >
      {body}
    </motion.button>
  );
}

/**
 * The nurse's help channel (staff:<id>) as a line in the header status chip. Always mounted while
 * signed in, whatever section is open, so a dropped channel is never hidden.
 */
export function HelpChannelStatus({ live }: { live: "open" | string }) {
  const on = live === "open";
  const report = useReportStatus();
  useEffect(() => {
    report(
      "live",
      on
        ? { level: "ok", label: "Siaga bantuan on" }
        : { level: "warn", label: "Siaga bantuan nyambung…" },
    );
    return () => report("live", null);
  }, [on, report]);
  return null;
}

export function Greeting({
  name,
  right,
}: {
  name: string;
  right?: React.ReactNode;
}) {
  // Time of day is read after mount: during prerender there is no "now" (cacheComponents).
  const [greet, setGreet] = useState("Halo");
  useEffect(() => {
    const h = new Date().getHours();
    setGreet(
      h < 11
        ? "Selamat pagi"
        : h < 15
          ? "Selamat siang"
          : h < 18
            ? "Selamat sore"
            : "Selamat malam",
    );
  }, []);
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <motion.p
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className="text-base font-medium text-muted"
        >
          {greet},
        </motion.p>
        <motion.h2
          initial={{ opacity: 0, y: 10, filter: "blur(6px)" }}
          animate={{
            opacity: 1,
            y: 0,
            filter: "blur(0px)",
            transitionEnd: { filter: "none" },
          }}
          transition={{ ...soft, delay: 0.05 }}
          className="text-3xl font-bold tracking-tight sm:text-4xl"
        >
          {name}
        </motion.h2>
      </div>
      {right}
    </div>
  );
}

const field =
  "h-12 w-full rounded-(--radius-control) border-2 border-border-control bg-surface px-3 text-lg focus:border-primary focus:outline-none";

/** "+ Pasien baru" pill that morphs into the form, and back after the patient is added. */
export function AddPatient({
  onCreated,
  defaultOpen = false,
}: {
  onCreated: (id: string) => void;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const act = useAction();
  const island = useIsland();
  const [sent, setSent] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  return (
    <motion.div
      layout
      transition={morph}
      style={{ borderRadius: open ? 20 : 999 }}
      animate={{
        boxShadow: open
          ? "0 2px 6px rgba(20,32,29,0.08), 0 36px 70px -24px rgba(20,32,29,0.45)"
          : "0 0 0 0 rgba(15,118,110,0), 0 14px 30px -10px rgba(15,118,110,0.6)",
      }}
      className={cn(
        "overflow-hidden",
        open
          ? "border border-border/60 bg-surface p-4"
          : "inline-flex bg-primary text-primary-fg",
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {open ? (
          <motion.form
            key="form"
            initial={{ opacity: 0, scale: 0.85, y: -8, filter: "blur(14px)" }}
            animate={{
              opacity: 1,
              scale: 1,
              y: 0,
              filter: "blur(0px)",
              transitionEnd: { filter: "none" },
            }}
            exit={{ opacity: 0, scale: 0.85, filter: "blur(14px)" }}
            transition={{ duration: 0.45, ease: cine }}
            className="space-y-2"
            onSubmit={async (e) => {
              e.preventDefault();
              setErr(null);
              const nm = name.trim();
              setSent(nm);
              try {
                island({
                  tone: "busy",
                  title: "Nambah pasien",
                  sub: nm,
                  ms: 0,
                });
                const p = await act.run(() => api.newPatient(nm));
                setName("");
                island({
                  tone: "success",
                  icon: UserPlus,
                  title: `${nm} ditambahkan`,
                  sub: "Lanjut: program dan batas",
                });
                setTimeout(() => {
                  if (!defaultOpen) setOpen(false);
                  onCreated(p.id);
                }, 700);
              } catch (x) {
                island({ tone: "danger", title: "Gagal menambah", ms: 2000 });
                setErr((x as DashError).message);
              }
            }}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-lg font-semibold">
                <UserPlus size={20} className="text-primary" aria-hidden />{" "}
                Pasien baru
              </span>
              {!defaultOpen && (
                <button
                  type="button"
                  aria-label="Tutup"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-1.5 text-muted hover:bg-surface-2"
                >
                  <X size={20} />
                </button>
              )}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <input
                  ref={input}
                  required
                  maxLength={80}
                  placeholder="Nama atau panggilan"
                  value={name}
                  readOnly={act.status === "loading"}
                  onChange={(e) => setName(e.target.value)}
                  className={cn(
                    field,
                    act.status === "loading" &&
                      "text-transparent caret-transparent border-primary",
                    act.status === "error" && "border-danger",
                  )}
                  aria-label="Nama pasien baru"
                />
                <LetterFx
                  text={sent}
                  mode={
                    act.status === "loading"
                      ? "wave"
                      : act.status === "success"
                        ? "explode"
                        : null
                  }
                />
                {act.status === "loading" && (
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute inset-x-2 bottom-0 h-0.5 origin-left rounded-full bg-primary"
                    animate={{ scaleX: [0, 1, 0], x: ["0%", "0%", "100%"] }}
                    transition={{
                      duration: 1.1,
                      repeat: Number.POSITIVE_INFINITY,
                    }}
                  />
                )}
              </div>
              <Button
                type="submit"
                icon={Plus}
                status={act.status}
                loadingLabel="Menambah"
                successLabel="Ditambah"
                disabled={!name.trim()}
                className="h-12 shrink-0"
              >
                Tambah
              </Button>
            </div>
            <p className="text-sm text-muted">
              Pasien nggak perlu email. HP-nya disambung lewat QR atau kode.
            </p>
            {err && (
              <p role="alert" className="text-base text-danger">
                {err}
              </p>
            )}
          </motion.form>
        ) : (
          <motion.button
            key="pill"
            type="button"
            onClick={() => setOpen(true)}
            initial={{ opacity: 0, scaleX: 1.3, filter: "blur(10px)" }}
            animate={{
              opacity: 1,
              scaleX: 1,
              filter: "blur(0px)",
              transitionEnd: { filter: "none" },
            }}
            exit={{ opacity: 0, scaleX: 1.3, filter: "blur(10px)" }}
            transition={{ duration: 0.35, ease: cine }}
            whileTap={{ scale: 0.95 }}
            className="flex h-12 items-center gap-2 px-5 text-base font-semibold"
          >
            <Plus size={20} aria-hidden /> Pasien baru
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

/**
 * The typed name IS the loading state: while saving, its letters ride a wave inside the field;
 * when saved, they burst upward and the field is empty and ready for the next name.
 */
function LetterFx({
  text,
  mode,
}: {
  text: string;
  mode: "wave" | "explode" | null;
}) {
  const letters = useMemo(
    () => [...text].map((ch, i) => ({ ch, id: `${i}-${ch}`, i })),
    [text],
  );
  if (!mode || !text) return null;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-y-0 left-3 flex items-center overflow-visible text-lg"
    >
      {letters.map(({ ch, id, i }) => (
        <motion.span
          key={`${mode}-${id}`}
          className="inline-block whitespace-pre font-semibold text-primary"
          initial={mode === "explode" ? { y: 0, opacity: 1 } : { y: 0 }}
          animate={
            mode === "wave"
              ? {
                  y: [0, -6, 0],
                  color: [
                    "var(--color-primary)",
                    "var(--color-series-1)",
                    "var(--color-primary)",
                  ],
                }
              : {
                  y: -40 - ((i * 37) % 50),
                  x: ((i * 53) % 60) - 30,
                  rotate: ((i * 71) % 120) - 60,
                  opacity: 0,
                  scale: 1.4,
                }
          }
          transition={
            mode === "wave"
              ? {
                  duration: 0.8,
                  repeat: Number.POSITIVE_INFINITY,
                  delay: i * 0.05,
                }
              : { duration: 0.7, ease: [0.2, 0.8, 0.3, 1], delay: i * 0.015 }
          }
        >
          {ch}
        </motion.span>
      ))}
    </span>
  );
}

export function SearchBox({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="relative block min-w-56 flex-1">
      <Search
        size={18}
        className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted"
        aria-hidden
      />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Cari pasien"
        aria-label="Cari pasien"
        className={`${field} rounded-full pl-10`}
      />
    </label>
  );
}

const HELP_REASONS = [
  "Pasien sudah dihubungi dan kondisinya aman",
  "Pasien telah menyelesaikan masa rehabilitasi",
  "Kendala sensor atau pemasangan telah teratasi",
  "Tombol bantuan tertekan secara tidak sengaja",
] as const;

const OTHER_REASON = "__other__";

/** Close a help request after explicit Yes/No confirmation and optional context reason. */
export function HelpAck({
  id,
  name,
  at,
  onDone,
  compact,
}: {
  id: string;
  name: string;
  at: string;
  onDone: () => void;
  /** Short label, auto width (the time is shown next to it). */
  compact?: boolean;
}) {
  const act = useAction();
  const island = useIsland();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reason, setReason] = useState<string>(HELP_REASONS[0]);
  const [otherText, setOtherText] = useState("");

  const resolvedReason = reason === OTHER_REASON ? otherText.trim() : reason;
  const canSubmit = resolvedReason.length > 0;

  const submit = () => {
    if (!canSubmit) return;
    return act
      .run(() => api.ackHelp(id, resolvedReason))
      .then(() => {
        setConfirmOpen(false);
        setOtherText("");
        island({
          tone: "success",
          icon: HandHelping,
          title: "Bantuan beres",
          sub: `${name} · ${resolvedReason}`,
        });
        setTimeout(onDone, 700);
      })
      .catch(() => {});
  };

  return (
    <>
      <Button
        className={compact ? undefined : "w-full"}
        size={compact ? "sm" : undefined}
        variant="danger"
        icon={HandHelping}
        status={act.status}
        loadingLabel="Menutup"
        successLabel="Ditangani"
        onClick={() => setConfirmOpen(true)}
      >
        {compact ? "Tandai beres" : `Tutup permintaan bantuan ${fmtDate(at)}`}
      </Button>
      <Sheet
        open={confirmOpen}
        onClose={() => !act.busy && setConfirmOpen(false)}
        label="Konfirmasi Penyelesaian Permintaan Bantuan"
        title="Konfirmasi Penyelesaian Permintaan Bantuan"
      >
        <div className="space-y-3 px-1 pb-1">
          <p className="text-base">
            Yakin ingin menandai permintaan bantuan dari <b>{name}</b> (
            {fmtDate(at)}) sebagai selesai?
          </p>
          <p className="text-sm text-muted">
            Tindakan ini akan menutup permintaan bantuan. Pilih alasan
            penanganan:
          </p>
          <div className="space-y-2">
            {HELP_REASONS.map((item) => {
              const selected = reason === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setReason(item)}
                  aria-pressed={selected}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-2xl border-2 px-3 py-2.5 text-left text-sm transition-colors",
                    selected
                      ? "border-primary bg-primary/5 font-semibold"
                      : "border-border/60 hover:border-primary/40",
                  )}
                >
                  <span
                    className={cn(
                      "size-2.5 shrink-0 rounded-full",
                      selected ? "bg-primary" : "bg-border",
                    )}
                    aria-hidden
                  />
                  <span>{item}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setReason(OTHER_REASON)}
              aria-pressed={reason === OTHER_REASON}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-2xl border-2 px-3 py-2.5 text-left text-sm transition-colors",
                reason === OTHER_REASON
                  ? "border-primary bg-primary/5 font-semibold"
                  : "border-border/60 hover:border-primary/40",
              )}
            >
              <span
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  reason === OTHER_REASON ? "bg-primary" : "bg-border",
                )}
                aria-hidden
              />
              <span>Lainnya</span>
            </button>
            {reason === OTHER_REASON && (
              <input
                type="text"
                value={otherText}
                onChange={(e) => setOtherText(e.target.value.slice(0, 200))}
                placeholder="Tulis alasan penanganan..."
                aria-label="Alasan penanganan lainnya"
                className="h-11 w-full rounded-(--radius-control) border-2 border-border-control bg-surface px-3 text-sm focus:border-primary focus:outline-none"
              />
            )}
          </div>
          <p className="text-xs text-muted">
            Catatan: Jika pasien telah menyelesaikan masa rehabilitasi dan perlu
            dikeluarkan dari daftar pasien aktif, gunakan tombol{" "}
            <b>Keluarkan</b> di pojok kanan atas.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              variant="danger"
              icon={HandHelping}
              loading={act.busy}
              loadingLabel="Menutup"
              disabled={!canSubmit}
              onClick={submit}
            >
              Ya, tandai beres
            </Button>
            <Button
              variant="secondary"
              disabled={act.busy}
              onClick={() => setConfirmOpen(false)}
            >
              Tidak, batal
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
