"use client";
// The patient's own quick report on /phone: the same QuickReport card the caregiver sees in
// /care, worded to "kamu". Reads /api/care/patients/<me>/report, which lets a patient read only
// themself (requireLinked); anyone else gets 403.
import { useEffect, useState } from "react";
import type { CaregiverReport } from "@/app/api/_domain/caregiver";
import { QuickReport } from "@/components/care/QuickReport";
import { Skeleton } from "@/components/ui/Skeleton";

export function MyQuickReport() {
  const [report, setReport] = useState<CaregiverReport | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const me = await fetch("/api/me", { credentials: "same-origin" });
        if (!me.ok) throw new Error();
        const { id } = (await me.json()) as { id: string };
        const r = await fetch(`/api/care/patients/${id}/report`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        if (!r.ok) throw new Error();
        const body = (await r.json()) as CaregiverReport;
        if (!off) setReport(body);
      } catch {
        if (!off) setFailed(true);
      }
    })();
    return () => {
      off = true;
    };
  }, []);
  // Offline / signed out: the history list below still works; no error card for a nice-to-have.
  if (failed) return null;
  if (!report) return <Skeleton className="h-96" />;
  return <QuickReport sessions={report.sessions} name={null} />;
}
