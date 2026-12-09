"use client";
// One exercise over 28 days, in plain words first, numbers second. Descriptive only: not a
// recovery score, not a diagnosis, and it never changes the program (AGENTS.md).
import { History, MoveRight, TrendingDown, TrendingUp } from "lucide-react";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import type { ExerciseTrend } from "@/lib/care/triage";
import { fmtAgo } from "./_lib/api";

const W = 320;
const H = 120;
const L = 30; // room for the y labels
const fmtDay = (t: string) =>
  new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short" });

export function TrendCard({
  t,
  onHistory,
  title,
}: {
  t: ExerciseTrend;
  onHistory: () => void;
  /** Card title; default the exercise name (Reports puts the patient name first). */
  title?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const pts = t.series;
  const slope = t.slopeDegPerWeek;
  const dir =
    slope === null
      ? null
      : Math.abs(slope) < 0.5
        ? "flat"
        : slope > 0
          ? "up"
          : "down";
  const Icon =
    dir === "up" ? TrendingUp : dir === "down" ? TrendingDown : MoveRight;
  const headline =
    dir === null
      ? "Sesinya belum cukup buat lihat arahnya."
      : dir === "flat"
        ? "Puncak sudut cenderung stabil."
        : `Puncak sudut cenderung ${dir === "up" ? "naik" : "turun"} ${Math.abs(slope ?? 0).toFixed(1)}° per minggu.`;
  const diff =
    t.latestMaxDeg != null && t.medianMaxDeg != null
      ? t.latestMaxDeg - t.medianMaxDeg
      : null;
  const baselineDiff =
    t.sessions >= 2 && t.latestMaxDeg != null && t.baselineMaxDeg != null
      ? t.latestMaxDeg - t.baselineMaxDeg
      : null;

  const ys = pts.map((p) => p.maxDeg);
  const y0 = Math.floor((Math.min(...ys, t.medianMaxDeg ?? 999) - 5) / 5) * 5;
  const y1 = Math.ceil((Math.max(...ys, t.medianMaxDeg ?? 0) + 5) / 5) * 5;
  const xs = pts.map((p) => Date.parse(p.t));
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs, x0 + 1);
  const sx = (x: number) => L + ((x - x0) / (x1 - x0)) * (W - L - 6);
  const sy = (y: number) =>
    H - 18 - ((y - y0) / Math.max(1, y1 - y0)) * (H - 26);
  const h = hover != null ? pts[hover] : null;

  return (
    <Card title={title ?? t.exercise}>
      <p className="flex items-start gap-2 text-base font-semibold">
        <Icon size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden />
        {headline}
      </p>
      <p className="mt-1 text-sm text-muted">
        {t.sessions} sesi dalam 28 hari
        {pts.length ? ` · terakhir ${fmtAgo(pts[pts.length - 1].t)}` : ""}
      </p>

      {pts.length >= 2 ? (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="mt-3 w-full"
          role="img"
          aria-label={`Puncak sudut ${t.exercise} per sesi`}
        >
          {[y0, (y0 + y1) / 2, y1].map((v) => (
            <g key={v}>
              <line
                x1={L}
                x2={W}
                y1={sy(v)}
                y2={sy(v)}
                stroke="var(--color-border)"
                strokeWidth="1"
              />
              <text
                x={L - 4}
                y={sy(v) + 3}
                textAnchor="end"
                fontSize="9"
                fill="var(--color-muted)"
              >
                {Math.round(v)}°
              </text>
            </g>
          ))}
          {t.medianMaxDeg != null && (
            <line
              x1={L}
              x2={W}
              y1={sy(t.medianMaxDeg)}
              y2={sy(t.medianMaxDeg)}
              stroke="var(--color-primary)"
              strokeDasharray="4 3"
              strokeWidth="1.2"
            />
          )}
          <polyline
            fill="none"
            stroke="var(--color-series-1)"
            strokeWidth="2"
            points={pts
              .map((p) => `${sx(Date.parse(p.t))},${sy(p.maxDeg)}`)
              .join(" ")}
          />
          {pts.map((p, i) => (
            // biome-ignore lint/a11y/noStaticElementInteractions: hover only shows the same value as the title
            <circle
              key={p.t}
              cx={sx(Date.parse(p.t))}
              cy={sy(p.maxDeg)}
              r={hover === i || i === pts.length - 1 ? 5 : 3.5}
              fill={
                i === pts.length - 1
                  ? "var(--color-primary)"
                  : "var(--color-series-1)"
              }
              stroke="var(--color-surface)"
              strokeWidth="1.5"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <title>{`${fmtDay(p.t)}: ${p.maxDeg.toFixed(1)}°`}</title>
            </circle>
          ))}
          <text x={L} y={H - 4} fontSize="9" fill="var(--color-muted)">
            {fmtDay(pts[0].t)}
          </text>
          <text
            x={W}
            y={H - 4}
            fontSize="9"
            textAnchor="end"
            fill="var(--color-muted)"
          >
            {fmtDay(pts[pts.length - 1].t)}
          </text>
        </svg>
      ) : (
        <p className="mt-3 text-sm text-muted">Grafik muncul setelah 2 sesi.</p>
      )}
      <p className="min-h-5 truncate text-xs text-muted">
        {h
          ? `${fmtDay(h.t)} · puncak ${h.maxDeg.toFixed(1)}°`
          : "Garis putus = median 28 hari · titik = puncak tiap sesi"}
      </p>

      <div className="mt-2 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-surface-2 p-3">
          <div className="text-xs text-muted">Sesi terakhir (ROM)</div>
          <div className="text-2xl font-bold tabular-nums">
            {t.latestMaxDeg ?? "–"}°
          </div>
          {diff != null && (
            <div className="text-xs text-muted">
              {Math.abs(diff) < 0.5
                ? "sama dengan median"
                : `${Math.abs(diff).toFixed(1)}° ${diff > 0 ? "di atas" : "di bawah"} median`}
            </div>
          )}
          {baselineDiff != null && (
            <div className="text-xs text-muted">
              {Math.abs(baselineDiff) < 0.5
                ? "sama dengan sesi awal"
                : `${Math.abs(baselineDiff).toFixed(1)}° ${baselineDiff > 0 ? "naik" : "turun"} dari sesi awal`}
            </div>
          )}
        </div>
        <div className="rounded-xl bg-surface-2 p-3">
          <div className="text-xs text-muted">Kehalusan gerak</div>
          <div className="text-2xl font-bold tabular-nums">
            {t.smoothnessSparc ?? "–"}
          </div>
          <div className="text-xs text-muted">
            {t.smoothnessSparc == null
              ? "Butuh min. 3 rep dalam 1 sesi"
              : "makin dekat 0 makin halus"}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={onHistory}
        className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-sm font-semibold text-primary hover:bg-primary/15"
      >
        <History size={15} aria-hidden /> Lihat riwayat sesi
      </button>
    </Card>
  );
}
