"use client";
import {
  BellRing,
  CalendarCheck,
  Link2,
  ListOrdered,
  SlidersHorizontal,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { SwitchView } from "@/components/fx/SwitchView";
import { ExampleBadge } from "@/components/ui/Badge";
import { QrCode } from "@/components/ui/QrCode";
import { Slider } from "@/components/ui/Slider";
import { StatusPill } from "@/components/ui/StatusPill";
import {
  DAY_MS,
  overview,
  type PatientFacts,
  type SessionFact,
  sortForTriage,
} from "@/lib/care/triage";
import { cn } from "@/lib/cn";
import { Em, Eyebrow, Heading, Reveal, Section } from "./primitives";
import { PhoneDock } from "./world/PhoneDock";
// "Every feature, simulated": small working models of each MVP feature, side by side as the
// therapist's screen and the patient's phone. They share one state, so what the patient does in
// one tab shows up in the therapist's work list in another. The work list is ordered by the
// REAL triage code (src/lib/care/triage.ts: overview + sortForTriage), not by hand.
// All people and numbers are fictional; nothing is sent anywhere.
import { tellPhone } from "./world/phoneBus";

type Tab = "link" | "schedule" | "triage" | "alert" | "envelope";
const TABS: { id: Tab; label: string; icon: typeof Link2; blurb: string }[] = [
  {
    id: "link",
    label: "Tautkan HP",
    icon: Link2,
    blurb:
      "Terapis mendaftarkan pasien tanpa email. HP pasien memindai QR, pasien menyetujui, lalu terhubung.",
  },
  {
    id: "schedule",
    label: "Jadwal pasien",
    icon: CalendarCheck,
    blurb:
      "Tombol besar. Tidak sanggup dan ditunda dicatat apa adanya, tidak dihitung gagal.",
  },
  {
    id: "triage",
    label: "Daftar prioritas",
    icon: ListOrdered,
    blurb:
      "Urutan dihitung kode triase yang sama dengan dashboard: peringatan, lama tidak latihan, lonjakan kejadian.",
  },
  {
    id: "alert",
    label: "Tindak lanjut",
    icon: BellRing,
    blurb:
      "Kejadian lewat batas masuk sebagai peringatan. Terapis menandai sudah ditangani dan menulis catatan.",
  },
  {
    id: "envelope",
    label: "Ubah batas",
    icon: SlidersHorizontal,
    blurb:
      "Batas baru disimpan sebagai versi. HP menerima versi itu pada sinkron berikutnya.",
  },
];

const NOW = Date.UTC(2026, 10, 29, 9, 0);
const ago = (d: number) => new Date(NOW - d * DAY_MS).toISOString();
const sess = (
  d: number,
  status: SessionFact["status"],
  breaches = 0,
): SessionFact => ({
  startedAt: ago(d),
  status,
  exercise: "Fleksi bahu",
  reportedBy: "PATIENT",
  reps: status === "COMPLETED" ? 8 : null,
  activeMs: status === "COMPLETED" ? 240_000 : null,
  maxAngleDeg: status === "COMPLETED" ? 84 : null,
  maxVelDegPerS: null,
  pauses: breaches,
  sparc: null,
  breaches,
});
const SEED: PatientFacts[] = [
  {
    id: "a",
    displayName: "Pasien A (Anda)",
    pendingAlerts: 0,
    exercisesWithoutEnvelope: [],
    sessions: [sess(1, "COMPLETED"), sess(2, "COMPLETED")],
  },
  {
    id: "b",
    displayName: "Pasien B",
    pendingAlerts: 0,
    exercisesWithoutEnvelope: [],
    sessions: [sess(5, "COMPLETED"), sess(6, "COMPLETED")],
  },
  {
    id: "c",
    displayName: "Pasien C",
    pendingAlerts: 0,
    exercisesWithoutEnvelope: [],
    sessions: [
      sess(0.5, "COMPLETED"),
      sess(1.5, "CANNOT_DO"),
      sess(2, "CANNOT_DO"),
    ],
  },
  {
    id: "d",
    displayName: "Pasien D",
    pendingAlerts: 0,
    exercisesWithoutEnvelope: ["Fleksi siku"],
    sessions: [sess(1, "COMPLETED")],
  },
];

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I/O: easy to read aloud
const makeCode = () =>
  Array.from(
    { length: 8 },
    () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)],
  ).join("");

function Frame({
  kind,
  title,
  children,
}: {
  kind: "desk" | "phone";
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      data-tilt
      className={cn(
        "flex min-w-0 flex-col overflow-hidden border border-border bg-surface",
        kind === "phone" ? "rounded-[1.8rem] p-1.5" : "rounded-2xl",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-1.5 px-3 py-2 font-mono text-[0.65rem] uppercase tracking-[0.12em] text-muted",
          kind === "phone" ? "justify-center" : "border-b border-border",
        )}
      >
        {kind === "desk" &&
          (["#f97066", "#fbbf24", "#34d399"] as const).map((c) => (
            <span
              key={c}
              className="size-2 rounded-full"
              style={{ background: c }}
            />
          ))}
        <span className={kind === "desk" ? "ml-2" : undefined}>{title}</span>
      </div>
      <div
        className={cn(
          "flex-1 p-3",
          kind === "phone" && "rounded-[1.4rem] bg-bg",
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function FeatureLab() {
  const [tab, setTab] = useState<Tab>("link");
  const [patients, setPatients] = useState(SEED);
  const [link, setLink] = useState<{ step: 0 | 1 | 2 | 3; code: string }>({
    step: 0,
    code: "",
  });
  const [today, setToday] = useState<
    Record<string, SessionFact["status"] | null>
  >({ "Fleksi bahu": null, "Fleksi siku": null });
  const [alerts, setAlerts] = useState([
    {
      id: 1,
      who: "Pasien B",
      text: "Lewat batas sudut: 103° > 90°",
      acked: false,
      note: "",
    },
  ]);
  const [env, setEnv] = useState({
    draft: 90,
    versions: [{ v: 1, max: 90 }],
    phoneV: 1,
  });

  const list = useMemo(
    () => sortForTriage(patients.map((p) => overview(p, NOW))),
    [patients],
  );
  const patch = (id: string, f: (p: PatientFacts) => PatientFacts) =>
    setPatients((ps) => ps.map((p) => (p.id === id ? f(p) : p)));

  const markToday = (ex: string, status: SessionFact["status"]) => {
    setToday((t) => ({ ...t, [ex]: status }));
    patch("a", (p) => ({
      ...p,
      sessions: [{ ...sess(0.01, status), exercise: ex }, ...p.sessions],
    }));
  };
  const raiseAlert = () => {
    patch("b", (p) => ({
      ...p,
      pendingAlerts: p.pendingAlerts + 1,
      sessions: [sess(0.02, "COMPLETED", 1), ...p.sessions],
    }));
    setAlerts((a) => [
      {
        id: Date.now(),
        who: "Pasien B",
        text: "Lewat batas kecepatan: 153°/s > 120°/s",
        acked: false,
        note: "",
      },
      ...a,
    ]);
  };
  const ack = (id: number) => {
    setAlerts((a) => a.map((x) => (x.id === id ? { ...x, acked: true } : x)));
    patch("b", (p) => ({
      ...p,
      pendingAlerts: Math.max(0, p.pendingAlerts - 1),
    }));
  };

  useEffect(
    () => tellPhone({ featureTab: tab, limitDeg: env.versions[0].max }),
    [tab, env.versions],
  );
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <Section id="fitur" className="py-20 sm:py-32">
      <div className="grid items-center gap-6 lg:grid-cols-[1fr_17rem]">
        <Reveal>
          <Eyebrow n="05">Semua fitur, bisa dicoba</Eyebrow>
          <Heading className="mt-4 max-w-3xl">
            Bukan video. <Em>Simulasi</Em> yang bisa Anda tekan.
          </Heading>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
            Kiri layar terapis, kanan HP pasien. Semua tab berbagi data: apa
            yang pasien tandai di jadwal ikut menggeser daftar prioritas
            terapis.
          </p>
        </Reveal>
        <PhoneDock mode="fitur" className="hidden h-[17rem] lg:block" />
      </div>

      <div className="mt-10 grid gap-5 lg:grid-cols-[15rem_1fr]">
        <div
          role="tablist"
          aria-label="Fitur"
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0"
        >
          {TABS.map((t) => {
            const on = t.id === tab;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(t.id)}
                className={cn(
                  "relative flex min-h-12 shrink-0 items-center gap-2.5 rounded-2xl px-4 text-left font-semibold transition-colors",
                  on
                    ? "text-primary-fg"
                    : "text-muted hover:bg-surface hover:text-text",
                )}
              >
                {on && (
                  <motion.span
                    layoutId="feature-tab"
                    className="absolute inset-0 rounded-2xl bg-ink"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
                <Icon size={18} aria-hidden className="relative" />
                <span className="relative">{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="min-w-0 rounded-[1.6rem] border border-border bg-surface-2/70 p-3 backdrop-blur-sm sm:p-5">
          <p className="mb-4 text-muted">{current.blurb}</p>
          <SwitchView value={tab} order={TABS.map((t) => t.id)}>
            {tab === "link" && (
              <div className="grid gap-3 md:grid-cols-[1.2fr_0.8fr]">
                <Frame kind="desk" title="/dashboard · pasien baru">
                  {link.step === 0 ? (
                    <button
                      type="button"
                      onClick={() => setLink({ step: 1, code: makeCode() })}
                      className="min-h-12 w-full rounded-xl bg-ink px-4 font-semibold text-primary-fg"
                    >
                      Daftarkan Pasien E
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-4">
                      <QrCode
                        value={`rehat:link:${link.code}`}
                        size={132}
                        label="QR tautan contoh"
                      />
                      <div className="space-y-2">
                        <div className="font-mono text-2xl tracking-[0.2em]">
                          {link.code.slice(0, 4)}-{link.code.slice(4)}
                        </div>
                        <div className="text-sm text-muted">
                          Sekali pakai, ada masa berlaku.
                        </div>
                        <StatusPill
                          tone={
                            link.step === 3
                              ? "ok"
                              : link.step === 2
                                ? "busy"
                                : "idle"
                          }
                          label={
                            link.step === 3
                              ? "Terhubung"
                              : link.step === 2
                                ? "Menunggu persetujuan"
                                : "Menunggu dipindai"
                          }
                        />
                      </div>
                    </div>
                  )}
                </Frame>
                <Frame kind="phone" title="/phone">
                  <div className="flex min-h-48 flex-col justify-center gap-3 text-center">
                    {link.step <= 1 && (
                      <button
                        type="button"
                        disabled={link.step === 0}
                        onClick={() => setLink((l) => ({ ...l, step: 2 }))}
                        className="min-h-14 rounded-2xl bg-primary font-semibold text-primary-fg disabled:opacity-40"
                      >
                        Pindai QR
                      </button>
                    )}
                    {link.step === 2 && (
                      <>
                        <div className="text-sm">
                          Terapis Anda ingin menautkan HP ini. Data latihan akan
                          dibagikan ke terapis.
                        </div>
                        <button
                          type="button"
                          onClick={() => setLink((l) => ({ ...l, step: 3 }))}
                          className="min-h-14 rounded-2xl bg-primary font-semibold text-primary-fg"
                        >
                          Setuju
                        </button>
                      </>
                    )}
                    {link.step === 3 && (
                      <>
                        <StatusPill tone="ok" label="Terhubung ke terapis" />
                        <button
                          type="button"
                          onClick={() => setLink({ step: 0, code: "" })}
                          className="text-sm text-muted underline"
                        >
                          Ulangi
                        </button>
                      </>
                    )}
                  </div>
                </Frame>
              </div>
            )}

            {tab === "schedule" && (
              <div className="grid gap-3 md:grid-cols-[1fr_0.8fr]">
                <Frame kind="desk" title="/dashboard · Pasien A">
                  <ul className="space-y-1.5 text-sm">
                    {patients[0].sessions.slice(0, 5).map((s) => (
                      <li
                        key={s.startedAt + s.exercise}
                        className="flex justify-between gap-2 rounded-lg bg-surface-2 px-3 py-1.5"
                      >
                        <span>{s.exercise}</span>
                        <span
                          className={cn(
                            "font-mono text-xs",
                            s.status === "COMPLETED"
                              ? "text-success"
                              : s.status === "CANNOT_DO"
                                ? "text-danger"
                                : "text-warning",
                          )}
                        >
                          {s.status === "COMPLETED"
                            ? "selesai"
                            : s.status === "CANNOT_DO"
                              ? "tidak sanggup"
                              : "ditunda"}{" "}
                          · pasien
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-muted">
                    Kepatuhan dicatat terpisah dan tidak disebut sebagai
                    pemulihan.
                  </p>
                </Frame>
                <Frame kind="phone" title="Latihan hari ini">
                  <div className="space-y-3">
                    {Object.entries(today).map(([ex, st]) => (
                      <div key={ex} className="rounded-2xl bg-surface p-3">
                        <div className="font-semibold">{ex}</div>
                        {st ? (
                          <div className="mt-2">
                            <StatusPill
                              tone={
                                st === "COMPLETED"
                                  ? "ok"
                                  : st === "CANNOT_DO"
                                    ? "danger"
                                    : "warn"
                              }
                              label={
                                st === "COMPLETED"
                                  ? "Selesai"
                                  : st === "CANNOT_DO"
                                    ? "Tidak sanggup"
                                    : "Ditunda"
                              }
                            />
                          </div>
                        ) : (
                          <div className="mt-2 grid grid-cols-3 gap-1.5">
                            {(
                              ["COMPLETED", "CANNOT_DO", "POSTPONED"] as const
                            ).map((k) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => markToday(ex, k)}
                                className={cn(
                                  "min-h-12 rounded-xl px-1 text-xs font-semibold",
                                  k === "COMPLETED"
                                    ? "bg-primary text-primary-fg"
                                    : "bg-surface-2 text-text",
                                )}
                              >
                                {k === "COMPLETED"
                                  ? "Selesai"
                                  : k === "CANNOT_DO"
                                    ? "Tidak sanggup"
                                    : "Tunda"}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </Frame>
              </div>
            )}

            {(tab === "triage" || tab === "alert") && (
              <div className="grid gap-3 md:grid-cols-[1.2fr_0.8fr]">
                <Frame kind="desk" title="/dashboard · daftar prioritas">
                  <ul className="space-y-1.5">
                    {list.map((p, i) => (
                      <motion.li
                        layout
                        key={p.id}
                        transition={{
                          type: "spring",
                          stiffness: 300,
                          damping: 30,
                        }}
                        className="rounded-xl border border-border bg-surface px-3 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">
                            <span className="mr-2 font-mono text-xs text-muted">
                              {i + 1}
                            </span>
                            {p.displayName}
                          </span>
                          <span className="font-mono text-xs text-muted">
                            {p.sessions7} sesi / 7 hari
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {p.flags.length === 0 && (
                            <span className="text-xs text-muted">
                              Tidak ada yang perlu dilihat
                            </span>
                          )}
                          {p.flags.slice(0, 3).map((f) => (
                            <span
                              key={f.code}
                              className={cn(
                                "rounded-full px-2 py-0.5 text-xs",
                                f.level === "high"
                                  ? "bg-danger-soft text-danger"
                                  : f.level === "medium"
                                    ? "bg-warning-soft text-warning"
                                    : "bg-surface-2 text-muted",
                              )}
                            >
                              {f.text}
                            </span>
                          ))}
                        </div>
                      </motion.li>
                    ))}
                  </ul>
                </Frame>
                {tab === "triage" ? (
                  <Frame kind="phone" title="Ubah keadaan">
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={raiseAlert}
                        className="min-h-12 w-full rounded-xl bg-danger px-3 text-sm font-semibold text-danger-fg"
                      >
                        HP Pasien B: lewat batas
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          patch("b", (p) => ({
                            ...p,
                            sessions: [sess(0.01, "COMPLETED"), ...p.sessions],
                          }))
                        }
                        className="min-h-12 w-full rounded-xl bg-surface px-3 text-sm font-semibold"
                      >
                        Pasien B latihan hari ini
                      </button>
                      <button
                        type="button"
                        onClick={() => setPatients(SEED)}
                        className="min-h-11 w-full text-sm text-muted underline"
                      >
                        Atur ulang
                      </button>
                    </div>
                  </Frame>
                ) : (
                  <Frame kind="phone" title="Peringatan">
                    <ul className="space-y-2">
                      <AnimatePresence initial={false}>
                        {alerts.map((a) => (
                          <motion.li
                            key={a.id}
                            layout
                            initial={{ opacity: 0, y: -8 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={cn(
                              "rounded-xl p-3 text-sm",
                              a.acked ? "bg-surface" : "bg-danger-soft",
                            )}
                          >
                            <div className="font-semibold">{a.who}</div>
                            <div className="text-muted">
                              {a.text} · berdasarkan batas terapis
                            </div>
                            {a.acked ? (
                              <div className="mt-2">
                                <StatusPill tone="ok" label="Ditangani" />
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => ack(a.id)}
                                className="mt-2 min-h-11 w-full rounded-lg bg-ink font-semibold text-primary-fg"
                              >
                                Tandai ditangani
                              </button>
                            )}
                          </motion.li>
                        ))}
                      </AnimatePresence>
                      <button
                        type="button"
                        onClick={raiseAlert}
                        className="min-h-11 w-full text-sm text-muted underline"
                      >
                        Picu kejadian baru
                      </button>
                    </ul>
                  </Frame>
                )}
              </div>
            )}

            {tab === "envelope" && (
              <div className="grid gap-3 md:grid-cols-[1.2fr_0.8fr]">
                <Frame kind="desk" title="/dashboard · batas Fleksi bahu">
                  <Slider
                    label="Batas sudut"
                    value={env.draft}
                    min={50}
                    max={130}
                    unit="°"
                    onChange={(v) => setEnv((e) => ({ ...e, draft: v }))}
                  />
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={env.draft === env.versions[0].max}
                      onClick={() =>
                        setEnv((e) => ({
                          ...e,
                          versions: [
                            { v: e.versions[0].v + 1, max: e.draft },
                            ...e.versions,
                          ],
                        }))
                      }
                      className="min-h-11 rounded-xl bg-ink px-4 font-semibold text-primary-fg disabled:opacity-40"
                    >
                      Simpan sebagai v{env.versions[0].v + 1}
                    </button>
                    <ExampleBadge />
                  </div>
                  <ol className="mt-3 space-y-1 font-mono text-xs text-muted">
                    {env.versions.map((v) => (
                      <li key={v.v}>
                        v{v.v} · maks {v.max}°
                      </li>
                    ))}
                  </ol>
                </Frame>
                <Frame kind="phone" title="HP pasien">
                  <div className="space-y-3 text-center">
                    <div className="text-sm text-muted">Batas aktif</div>
                    <div className="font-mono text-4xl">
                      {env.versions.find((v) => v.v === env.phoneV)?.max}°
                    </div>
                    <div className="font-mono text-xs text-muted">
                      versi {env.phoneV}
                    </div>
                    {env.phoneV !== env.versions[0].v ? (
                      <button
                        type="button"
                        onClick={() =>
                          setEnv((e) => ({ ...e, phoneV: e.versions[0].v }))
                        }
                        className="min-h-12 w-full rounded-xl bg-primary font-semibold text-primary-fg"
                      >
                        Sinkron sekarang
                      </button>
                    ) : (
                      <StatusPill tone="ok" label="Versi terbaru" />
                    )}
                  </div>
                </Frame>
              </div>
            )}
          </SwitchView>
        </div>
      </div>
    </Section>
  );
}
