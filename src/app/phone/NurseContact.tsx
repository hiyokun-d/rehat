"use client";
// Two-way line between the patient's phone and their nurse, on top of the live room:
// - NurseMessageCard: shows (and reads aloud) the latest text the nurse sent.
// - HelpButton: "Saya butuh bantuan" -> POST /api/help -> audited + pushed to the nurse dashboard.
// Neither replaces emergency services: the stroke warning card with 119 stays on screen.
import { HandHelping, MessageCircle, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { spring } from "@/components/fx/springs";
import { Button } from "@/components/ui/Button";
import type { NurseMessage } from "./usePatientLive";

export function NurseMessageCard({
  message,
  onClose,
  speak,
}: {
  message: NurseMessage | null;
  onClose: () => void;
  speak: (text: string) => void;
}) {
  const said = useRef<string | null>(null);
  const reduce = useReducedMotion();
  const titleId = useId();
  useEffect(() => {
    if (!message || said.current === message.at) return;
    said.current = message.at;
    speak(`Pesan dari terapis. ${message.text}`);
    navigator.vibrate?.([120, 80, 120]);
  }, [message, speak]);

  useEffect(() => {
    if (!message) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [message, onClose]);

  return (
    <AnimatePresence>
      {message && (
        <motion.div
          key={message.at}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={
              reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 12 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={reduce ? { duration: 0.14 } : spring}
            className="w-full max-w-sm rounded-(--radius-card) border border-primary/30 bg-surface p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <MessageCircle size={20} aria-hidden />
                </span>
                <div className="min-w-0">
                  <h2
                    id={titleId}
                    className="truncate text-base font-bold text-text"
                  >
                    Pesan dari {message.from}
                  </h2>
                  <p className="text-xs text-muted tabular-nums">
                    {new Date(message.at).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup pesan"
                className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-(--radius-control) bg-surface-2/80 text-muted transition-colors hover:bg-surface-2 hover:text-text"
              >
                <X size={18} aria-hidden />
              </button>
            </div>

            <div className="mt-4 rounded-(--radius-control) bg-surface-2/80 p-4 text-lg leading-relaxed text-text">
              {message.text}
            </div>

            <Button
              variant="primary"
              size="md"
              stable
              className="mt-4 w-full"
              onClick={onClose}
            >
              Mengerti
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export const HELP_ACKED_EVENT = "rehat:help-acked";
const HELP_SYNC_EVENT = "rehat:help-sync";

type HelpState =
  | "idle"
  | "sending"
  | "sent"
  | "cancelling"
  | "cancelled"
  | "acked"
  | "error";

interface HelpSnapshot {
  st: HelpState;
  requestId: string | null;
  ackReason: string | null;
}

// Keep all mounted HelpButton instances (home card, SOS sheet, session screen) in sync.
let sharedHelp: HelpSnapshot = { st: "idle", requestId: null, ackReason: null };
function publishHelp(next: HelpSnapshot) {
  sharedHelp = next;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(HELP_SYNC_EVENT, { detail: next }));
  }
}

export function HelpButton() {
  const [st, setSt] = useState<HelpState>(() => sharedHelp.st);
  const [requestId, setRequestId] = useState<string | null>(
    () => sharedHelp.requestId,
  );
  const [ackReason, setAckReason] = useState<string | null>(
    () => sharedHelp.ackReason,
  );
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const onSync = (e: Event) => {
      const next = (e as CustomEvent<HelpSnapshot>).detail;
      if (!next) return;
      setSt(next.st);
      setRequestId(next.requestId);
      setAckReason(next.ackReason);
    };
    const onAcked = (e: Event) => {
      const detail = (
        e as CustomEvent<{ requestId?: string; reason?: string | null }>
      ).detail;
      // Clear any active waiting/danger state once the therapist marks the request done.
      if (
        sharedHelp.st === "sent" ||
        sharedHelp.st === "cancelling" ||
        (detail?.requestId && detail.requestId === sharedHelp.requestId)
      ) {
        publishHelp({
          st: "acked",
          requestId: null,
          ackReason:
            typeof detail?.reason === "string" && detail.reason
              ? detail.reason
              : null,
        });
        setErr(null);
      }
    };
    window.addEventListener(HELP_SYNC_EVENT, onSync);
    window.addEventListener(HELP_ACKED_EVENT, onAcked);
    return () => {
      window.removeEventListener(HELP_SYNC_EVENT, onSync);
      window.removeEventListener(HELP_ACKED_EVENT, onAcked);
    };
  }, []);

  const send = async () => {
    publishHelp({ st: "sending", requestId: null, ackReason: null });
    setErr(null);
    try {
      const res = await fetch("/api/help", {
        method: "POST",
        credentials: "same-origin",
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error((b as { error?: string }).error ?? "Gagal ngirim.");
      }
      const data = (await res.json().catch(() => ({}))) as {
        requestId?: string;
      };
      publishHelp({
        st: "sent",
        requestId: data.requestId ?? null,
        ackReason: null,
      });
      navigator.vibrate?.(200);
    } catch (e) {
      publishHelp({ st: "error", requestId: null, ackReason: null });
      setErr(
        e instanceof Error && e.message !== "Failed to fetch"
          ? e.message
          : "Nggak ada internet. Telepon terapis, atau 119 kalau darurat.",
      );
    }
  };
  const cancel = async () => {
    if (!requestId) return;
    publishHelp({ st: "cancelling", requestId, ackReason: null });
    setErr(null);
    try {
      const res = await fetch(`/api/help/${requestId}/cancel`, {
        method: "POST",
        credentials: "same-origin",
      });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error(
          (b as { error?: string }).error ?? "Gagal membatalkan.",
        );
      }
      publishHelp({ st: "cancelled", requestId: null, ackReason: null });
    } catch (e) {
      publishHelp({ st: "sent", requestId, ackReason: null });
      setErr(
        e instanceof Error && e.message !== "Failed to fetch"
          ? e.message
          : "Gagal membatalkan. Cek koneksi internet kamu.",
      );
    }
  };
  return (
    <div className="space-y-2">
      <Button
        size="xl"
        variant="secondary"
        stable
        icon={HandHelping}
        onClick={send}
        disabled={st === "sending" || st === "sent" || st === "cancelling"}
      >
        {st === "sent" || st === "cancelling"
          ? "Terapis udah dikabari"
          : "Minta bantuan terapis"}
      </Button>
      {(st === "sent" || st === "cancelling") && (
        <>
          {requestId && (
            <Button
              size="md"
              variant="ghost"
              stable
              icon={X}
              loading={st === "cancelling"}
              loadingLabel="Membatalkan"
              onClick={cancel}
              className="w-full"
            >
              Batalkan (salah pencet)
            </Button>
          )}
          <p className="text-base text-muted">
            Tunggu terapis hubungi kamu. Kalau darurat (wajah mencong, lengan
            lemas, bicara pelo), langsung pencet SOS.
          </p>
        </>
      )}
      {st === "acked" && (
        <p className="text-base font-medium text-success">
          Terapis udah nanganin permintaan bantuanmu
          {ackReason ? ` (${ackReason})` : ""}.
        </p>
      )}
      {st === "cancelled" && (
        <p className="text-base text-muted">
          Permintaan dibatalkan (otomatis tercatat sebagai alarm salah).
        </p>
      )}
      {err && <p className="text-base text-danger">{err}</p>}
    </div>
  );
}
