"use client";
// The patient's own history from the server: every session that synced, from ANY phone (the
// local list above only knows this phone). Read-only, newest first, 20 per page.
// What it shows, and what it does not (AGENTS.md): what happened (reps, highest angle, events
// over the therapist's limit, pauses, who reported). No completion %, no score, no judgement.
import { CloudDownload, OctagonAlert, RefreshCw } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { RehatMark } from "@/components/ui/RehatMark";
import { exerciseInfo } from "@/lib/care/explain";
import { cn } from "@/lib/cn";

interface OwnSession {
  id: string;
  status: "COMPLETED" | "CANNOT_DO" | "POSTPONED";
  reportedBy: "PATIENT" | "CAREGIVER";
  startedAt: string;
  planExercise: {
    side?: "LEFT" | "RIGHT";
    exercise: { slug?: string; name: string };
  } | null;
  attempt: {
    reps: number;
    activeMs: number;
    maxAngleDeg: number | null;
    pauses: number;
  } | null;
  _count: { breaches: number };
}

const STATUS: Record<OwnSession["status"], { label: string; cls: string }> = {
  COMPLETED: { label: "Done", cls: "bg-success-soft text-success" },
  // Not a failure (AGENTS.md): neutral colours, plain words.
  CANNOT_DO: { label: "Nggak bisa", cls: "bg-surface-2 text-muted" },
  POSTPONED: { label: "Ditunda", cls: "bg-surface-2 text-muted" },
};

const when = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function MyServerHistory() {
  const [items, setItems] = useState<OwnSession[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");

  const load = useCallback(async (p: number) => {
    setState("loading");
    try {
      const r = await fetch(`/api/me/sessions?page=${p}&limit=20`, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!r.ok) throw new Error(String(r.status));
      const b = (await r.json()) as { items: OwnSession[]; hasMore: boolean };
      setItems((cur) => (p === 1 ? b.items : [...cur, ...b.items]));
      setHasMore(b.hasMore);
      setPage(p);
      setState("ok");
    } catch {
      setState("error");
    }
  }, []);

  useEffect(() => {
    load(1);
  }, [load]);

  return (
    <Card title="Semua sesi kamu" icon={CloudDownload}>
      <p className="mb-3 text-base text-muted">
        Udah ke-sync dari semua HP kamu. Terapis kamu lihat data yang sama
        persis.
      </p>

      {state === "loading" && items.length === 0 && (
        <div className="flex items-center gap-3 py-6 text-muted">
          <RehatMark size={36} state="fast" /> Loading…
        </div>
      )}
      {state === "error" && (
        <div className="flex flex-wrap items-center gap-3 py-2">
          <span className="text-base text-muted">
            Nggak bisa load. Kayaknya lagi offline.
          </span>
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onClick={() => load(1)}
          >
            Coba lagi
          </Button>
        </div>
      )}
      {state !== "loading" && state !== "error" && items.length === 0 && (
        <p className="py-4 text-base text-muted">
          Belum ada sesi yang ke-sync. Abis latihan, muncul di sini.
        </p>
      )}

      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {items.map((s, i) => {
            const st = STATUS[s.status];
            const events = s._count.breaches;
            return (
              <motion.li
                key={s.id}
                layout
                initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{
                  duration: 0.45,
                  ease: [0.16, 1, 0.3, 1],
                  delay: Math.min(i % 20, 8) * 0.04,
                }}
                className="rounded-2xl border border-border bg-surface p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {s.planExercise
                      ? exerciseInfo(
                          s.planExercise.exercise.slug,
                          s.planExercise.exercise.name,
                          s.planExercise.side,
                        ).title
                      : "Latihan"}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-sm font-medium",
                      st.cls,
                    )}
                  >
                    {st.label}
                  </span>
                </div>
                <div className="mt-0.5 text-sm text-muted">
                  {when.format(new Date(s.startedAt))} ·{" "}
                  {s.reportedBy === "CAREGIVER"
                    ? "dicatat pendamping"
                    : "dicatat kamu"}
                </div>
                {s.attempt && (
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-surface-2 py-2">
                      <div className="text-xs text-muted">Reps</div>
                      <div className="font-mono text-lg tabular-nums">
                        {s.attempt.reps}
                      </div>
                    </div>
                    <div className="rounded-xl bg-surface-2 py-2">
                      <div className="text-xs text-muted">Paling tinggi</div>
                      <div className="font-mono text-lg tabular-nums">
                        {s.attempt.maxAngleDeg == null
                          ? "–"
                          : `${Math.round(s.attempt.maxAngleDeg)}°`}
                      </div>
                    </div>
                    <div
                      className={cn(
                        "rounded-xl py-2",
                        events ? "bg-danger-soft" : "bg-surface-2",
                      )}
                    >
                      <div className="text-xs text-muted">Lewat batas</div>
                      <div
                        className={cn(
                          "flex items-center justify-center gap-1 font-mono text-lg tabular-nums",
                          events > 0 && "text-danger",
                        )}
                      >
                        {events > 0 && <OctagonAlert size={15} aria-hidden />}
                        {events}
                      </div>
                    </div>
                  </div>
                )}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      {hasMore && (
        <div className="mt-3">
          <Button
            variant="secondary"
            loading={state === "loading"}
            onClick={() => load(page + 1)}
          >
            Lihat lagi
          </Button>
        </div>
      )}
      <p className="mt-3 text-sm text-muted">
        Lewat batas = gerakannya ngelewatin batas yang diset terapis kamu.
      </p>
    </Card>
  );
}
