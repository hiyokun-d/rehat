"use client";
// Signed-in patient, or a caregiver exercising for one, and the therapist has not set limits for
// this exercise yet. Rehat never picks a number itself (AGENTS.md: limits come from the
// therapist, per patient, per exercise), so Start stays off and the only action is asking the
// therapist. The request is audited server-side and shows up as a toast on the dashboard.
import { Send, ShieldQuestion } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

type St = "idle" | "sending" | "sent" | "error";

export function LimitsMissing({
  patientId,
  loading,
}: {
  /** Whose limits; null = the signed-in patient (resolved via /api/me). */
  patientId: string | null;
  /** Bundle not fetched yet: say we're fetching, not that limits are missing. */
  loading: boolean;
}) {
  const [st, setSt] = useState<St>("idle");
  const [err, setErr] = useState<string | null>(null);

  const ask = async () => {
    setSt("sending");
    setErr(null);
    try {
      let id = patientId;
      if (!id) {
        const me = await fetch("/api/me", { credentials: "same-origin" });
        if (!me.ok) throw new Error();
        id = ((await me.json()) as { id: string }).id;
      }
      const r = await fetch(`/api/care/patients/${id}/limit-request`, {
        method: "POST",
        credentials: "same-origin",
      });
      if (!r.ok) {
        const b = (await r.json().catch(() => ({}))) as { error?: string };
        throw new Error(b.error ?? "Gagal ngirim.");
      }
      setSt("sent");
    } catch (e) {
      setSt("error");
      setErr(
        e instanceof Error && e.message && e.message !== "Failed to fetch"
          ? e.message
          : "Nggak ada internet. Coba lagi bentar.",
      );
    }
  };

  if (loading)
    return (
      <Card>
        <p className="text-base">Ngambil batas dari terapis…</p>
        <p className="mt-1 text-sm text-muted">
          Butuh internet sekali aja, abis itu bisa offline.
        </p>
      </Card>
    );

  return (
    <Card title="Batas belum diset terapis" icon={ShieldQuestion}>
      <p className="text-base">
        Latihan ini belum punya batas dari terapis, jadi belum bisa di-Start.
        Rehat nggak nebak angkanya sendiri.
      </p>
      <div className="mt-3">
        {st === "sent" ? (
          <p className="text-base font-semibold text-success">
            Udah dikirim. Terapis bakal cek & set batasnya.
          </p>
        ) : (
          <Button
            variant="secondary"
            icon={Send}
            onClick={ask}
            loading={st === "sending"}
            className="w-full"
          >
            Minta terapis cek batas
          </Button>
        )}
        {err && <p className="mt-2 text-sm text-danger">{err}</p>}
      </div>
    </Card>
  );
}
