"use client";
import { Send } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
// Nurse -> patient phones. One tap for common messages, or type a short one (max 200 chars).
// Goes through the server (audited) and appears + is read aloud on every phone of this patient.
// Not a medical channel: no dosing, no diagnosis; the presets are logistics and encouragement.
import { useIsland } from "@/components/ui/Screen";
import { api, type DashError } from "./_lib/api";

export const PRESETS = [
  "Udah saya lihat. Sebentar lagi saya hubungi ya.",
  "Istirahat dulu ya. Lanjut latihan besok.",
  "Pasang HP-nya lebih kencang di lengan, lalu mulai lagi ya.",
  "Latihan hari ini udah tercatat. Makasih ya.",
];

export function MessagePanel({
  patientId,
  compact = false,
  onSent,
}: {
  patientId: string;
  compact?: boolean;
  onSent?: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const island = useIsland();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  const send = async (t: string) => {
    const msg = t.trim();
    if (!msg) return;
    setBusy(true);
    setNote(null);
    try {
      island({ tone: "busy", title: "Ngirim pesan", ms: 0 });
      const r = await api.message(patientId, msg);
      island(
        r.delivered
          ? { tone: "success", title: "Pesan terkirim", sub: msg.slice(0, 40) }
          : { tone: "warning", title: "Tercatat, tapi belum terkirim live" },
      );
      setNote({
        ok: true,
        text: r.delivered
          ? "Terkirim. Muncul di HP pasien yang lagi buka Rehat."
          : "Tercatat, tapi gagal dikirim live. Coba lagi ya.",
      });
      setText("");
      onSent?.();
    } catch (x) {
      island({ tone: "danger", title: "Pesan gagal", ms: 2000 });
      setNote({ ok: false, text: (x as DashError).message });
    } finally {
      setBusy(false);
    }
  };

  const body = (
    <div className="space-y-3">
      <div className="flex flex-col gap-2">
        {PRESETS.map((p) => (
          <button
            key={p}
            type="button"
            disabled={busy}
            onClick={() => send(p)}
            className="rounded-(--radius-control) bg-surface-2 p-3 text-left text-base hover:bg-border disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 200))}
          placeholder="Tulis pesan singkat"
          aria-label="Pesan untuk pasien"
          className="h-12 min-w-0 flex-1 rounded-(--radius-control) border-2 border-border-control bg-surface px-3 text-base focus:border-primary focus:outline-none"
        />
        <Button type="submit" icon={Send} disabled={busy || !text.trim()}>
          Kirim
        </Button>
      </form>
      {note && (
        <p
          className={
            note.ok ? "text-base text-success" : "text-base text-danger"
          }
        >
          {note.text}
        </p>
      )}
      <p className="text-sm text-muted">
        Pesan akan dibacakan melalui HP pasien dan tersimpan dalam riwayat
        komunikasi. Untuk kondisi darurat medis, gunakan layanan darurat 119.
      </p>
    </div>
  );
  return compact ? body : <Card title="Kirim pesan ke HP pasien">{body}</Card>;
}
