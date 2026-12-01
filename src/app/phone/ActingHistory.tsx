"use client";
// Riwayat tab while a caregiver exercises FOR a patient: that patient's full report (quick
// report, week strip, per-exercise history, alerts), the same view /care shows. Server checks
// the CareLink (caregiver A asking for patient B = 403); on 403 / offline we just say so.
import { useEffect, useState } from "react";
import type { CaregiverReport } from "@/app/api/_domain/caregiver";
import { ReportView } from "@/app/care/views";
import { Card } from "@/components/ui/Card";

export function ActingHistory({ id }: { id: string }) {
  const [report, setReport] = useState<CaregiverReport | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let off = false;
    setReport(null);
    setFailed(false);
    fetch(`/api/care/patients/${id}/report`, {
      credentials: "same-origin",
      cache: "no-store",
    })
      .then((r) => (r.ok ? (r.json() as Promise<CaregiverReport>) : null))
      .then((b) => {
        if (off) return;
        if (b) setReport(b);
        else setFailed(true);
      })
      .catch(() => !off && setFailed(true));
    return () => {
      off = true;
    };
  }, [id]);
  if (failed)
    return (
      <Card>
        <p className="text-base">Riwayatnya belum bisa dibuka.</p>
        <p className="mt-1 text-sm text-muted">
          Cek internet, atau pastiin kamu masih tersambung ke pasien ini.
        </p>
      </Card>
    );
  return <ReportView report={report} />;
}
