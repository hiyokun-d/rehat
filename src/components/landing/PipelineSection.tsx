"use client";
import { CloudOff, FileCode2, Unplug } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { PIPELINE_EDGES, PIPELINE_NODES } from "@/lib/landing/content";
import { Em, Eyebrow, Heading, Reveal, Section } from "./primitives";
import { useTier } from "./useCapability";
import { PhoneDock } from "./world/PhoneDock";
// "The system": the real module graph as a box-and-line diagram. Each box is a file in this
// repo; click one to see what it does. Two switches break things on purpose, sensor link and
// internet, so the reader sees the two fail-safes: no data -> pause; no internet -> queue.
// Desktop: SVG with animated packets on the lines. Phones: the same graph as a vertical list,
// which is easier to read on a narrow screen than a shrunken diagram.
import { tellPhone } from "./world/phoneBus";

type NodeId = (typeof PIPELINE_NODES)[number]["id"];
const POS: Record<NodeId, { x: number; y: number; w: number }> = {
  sensor: { x: 110, y: 110, w: 160 },
  watchdog: { x: 110, y: 270, w: 160 },
  filter: { x: 300, y: 110, w: 150 },
  envelope: { x: 300, y: 270, w: 150 },
  reps: { x: 480, y: 110, w: 140 },
  cue: { x: 480, y: 270, w: 140 },
  outbox: { x: 635, y: 190, w: 130 },
  api: { x: 820, y: 190, w: 150 },
  dashboard: { x: 1000, y: 190, w: 150 },
};
const H = 62;
const ZONES = [
  {
    id: "phone",
    label: "Di HP pasien (edge, tetap jalan tanpa internet)",
    x: 14,
    w: 692,
  },
  { id: "server", label: "Server", x: 726, w: 188 },
  { id: "clinic", label: "Klinik", x: 920, w: 166 },
] as const;

function edgePath(a: NodeId, b: NodeId) {
  const A = POS[a];
  const B = POS[b];
  // Same row with a box in between: go around underneath instead of through it.
  if (A.y === B.y && Math.abs(B.x - A.x) > 250) {
    const yb = A.y + H / 2 + 22;
    return `M${A.x},${A.y + H / 2} L${A.x},${yb} L${B.x},${yb} L${B.x},${B.y + H / 2}`;
  }
  if (A.x === B.x) return `M${A.x},${A.y + H / 2} L${B.x},${B.y - H / 2}`;
  const x1 = A.x + A.w / 2;
  const x2 = B.x - B.w / 2;
  const mx = (x1 + x2) / 2;
  return `M${x1},${A.y} L${mx},${A.y} L${mx},${B.y} L${x2},${B.y}`;
}

export function PipelineSection() {
  const [sel, setSel] = useState<NodeId>("envelope");
  const [sensorOff, setSensorOff] = useState(false);
  const [netOff, setNetOff] = useState(false);
  useEffect(() => tellPhone({ sensorOff, netOff }), [sensorOff, netOff]);
  const tier = useTier();
  const node = PIPELINE_NODES.find((n) => n.id === sel) ?? PIPELINE_NODES[0];

  const broken = (a: string, b: string) =>
    (sensorOff && a === "sensor" && b !== "watchdog") ||
    (netOff && a === "outbox");
  const alarm = (id: string) =>
    (sensorOff && (id === "watchdog" || id === "cue")) ||
    (netOff && id === "outbox");
  const dim = (id: string) =>
    (netOff && (id === "api" || id === "dashboard")) ||
    (sensorOff && ["filter", "reps", "envelope"].includes(id));
  const note = (id: string) =>
    sensorOff && id === "cue"
      ? "JEDA"
      : netOff && id === "outbox"
        ? "antre"
        : null;

  const Toggle = ({
    on,
    set,
    icon: Icon,
    label,
  }: {
    on: boolean;
    set: (v: boolean) => void;
    icon: typeof Unplug;
    label: string;
  }) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => set(!on)}
      className={cn(
        "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors",
        on
          ? "border-danger bg-danger text-danger-fg"
          : "border-border bg-surface text-text hover:bg-surface-2",
      )}
    >
      <Icon size={16} aria-hidden />
      {label}
    </button>
  );

  return (
    <Section id="sistem" className="py-20 sm:py-32">
      <Reveal>
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <Eyebrow n="04">Sistem</Eyebrow>
            <Heading className="mt-4 max-w-3xl">
              Keputusan keselamatan dibuat <Em>di HP</Em>, bukan di server.
            </Heading>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
              Sekilas: sensor → sudut → bandingkan dengan batas terapis →
              aba-aba → catat. Klik kotak untuk melihat filenya. Putuskan sensor
              atau internet untuk melihat apa yang terjadi.
            </p>
          </div>
          <div className="flex flex-col items-start gap-4 lg:items-end">
            <PhoneDock mode="sistem" className="hidden h-52 w-32 lg:block" />
            <div className="flex flex-wrap gap-2">
              <Toggle
                on={sensorOff}
                set={setSensorOff}
                icon={Unplug}
                label="Putuskan sensor"
              />
              <Toggle
                on={netOff}
                set={setNetOff}
                icon={CloudOff}
                label="Putuskan internet"
              />
            </div>
          </div>
        </div>
      </Reveal>

      {/* Desktop diagram */}
      <Reveal delay={0.1} className="mt-10 hidden md:block">
        <div className="rounded-[1.6rem] border border-border bg-surface/85 p-4">
          <svg
            viewBox="0 0 1100 360"
            className="w-full"
            role="img"
            aria-label="Diagram alur modul Rehat dari sensor HP sampai dashboard terapis"
          >
            {ZONES.map((z) => (
              <g key={z.id}>
                <rect
                  x={z.x}
                  y="18"
                  width={z.w}
                  height="330"
                  rx="18"
                  fill="none"
                  stroke="var(--color-border)"
                  strokeDasharray="5 5"
                />
                <text
                  x={z.x + 14}
                  y="40"
                  className="fill-muted font-mono text-[11px]"
                >
                  {z.label}
                </text>
              </g>
            ))}
            {PIPELINE_EDGES.map(([a, b]) => {
              const id = `e-${a}-${b}`;
              const br = broken(a, b);
              return (
                <g key={id}>
                  <path
                    id={id}
                    d={edgePath(a as NodeId, b as NodeId)}
                    fill="none"
                    stroke={br ? "var(--color-danger)" : "var(--color-muted)"}
                    strokeOpacity={br ? 0.9 : 0.45}
                    strokeWidth="1.5"
                    strokeDasharray={br ? "4 5" : undefined}
                  />
                  {tier === "full" &&
                    !br &&
                    !(
                      sensorOff &&
                      a !== "watchdog" &&
                      a !== "outbox" &&
                      a !== "api"
                    ) &&
                    !(netOff && a === "api") && (
                      <circle r="3.5" fill="var(--color-primary)">
                        <animateMotion
                          dur={`${1.6 + (a.length % 3) * 0.3}s`}
                          repeatCount="indefinite"
                        >
                          <mpath href={`#${id}`} />
                        </animateMotion>
                      </circle>
                    )}
                </g>
              );
            })}
            {PIPELINE_NODES.map((n) => {
              const p = POS[n.id];
              const on = sel === n.id;
              const al = alarm(n.id);
              const nt = note(n.id);
              return (
                // biome-ignore lint/a11y/useSemanticElements: <button> is not valid inside SVG
                <g
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={on}
                  onClick={() => setSel(n.id)}
                  onKeyDown={(e) =>
                    (e.key === "Enter" || e.key === " ") && setSel(n.id)
                  }
                  className="cursor-pointer"
                  opacity={dim(n.id) ? 0.4 : 1}
                >
                  <rect
                    x={p.x - p.w / 2}
                    y={p.y - H / 2}
                    width={p.w}
                    height={H}
                    rx="12"
                    fill={
                      on
                        ? "var(--color-ink)"
                        : al
                          ? "var(--color-danger-soft)"
                          : "var(--color-surface)"
                    }
                    stroke={
                      al
                        ? "var(--color-danger)"
                        : on
                          ? "var(--color-ink)"
                          : "var(--color-border)"
                    }
                    strokeWidth={on || al ? 1.5 : 1}
                  />
                  <text
                    x={p.x}
                    y={p.y - 4}
                    textAnchor="middle"
                    className={cn(
                      "font-mono text-[13px] font-semibold",
                      on ? "fill-white" : "fill-text",
                    )}
                  >
                    {n.title}
                  </text>
                  <text
                    x={p.x}
                    y={p.y + 14}
                    textAnchor="middle"
                    className={cn(
                      "text-[11px]",
                      on ? "fill-white/70" : "fill-muted",
                    )}
                  >
                    {n.sub}
                  </text>
                  {nt && (
                    <g>
                      <rect
                        x={p.x + p.w / 2 - 44}
                        y={p.y - H / 2 - 11}
                        width="50"
                        height="20"
                        rx="10"
                        fill="var(--color-danger)"
                      />
                      <text
                        x={p.x + p.w / 2 - 19}
                        y={p.y - H / 2 + 3}
                        textAnchor="middle"
                        className="fill-white font-mono text-[10px] font-semibold"
                      >
                        {nt}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
          <motion.div
            key={sel}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 grid gap-3 rounded-2xl bg-ink p-5 text-primary-fg sm:grid-cols-[14rem_1fr]"
          >
            <div>
              <div className="font-mono text-base font-semibold">
                {node.title}
              </div>
              <div className="mt-1 inline-flex items-center gap-1.5 font-mono text-xs text-primary-soft/80">
                <FileCode2 size={13} aria-hidden />
                {node.file}
              </div>
            </div>
            <p className="leading-relaxed text-white/80">{node.detail}</p>
          </motion.div>
        </div>
      </Reveal>

      {/* Phone list */}
      <div className="mt-8 space-y-5 md:hidden">
        {ZONES.map((z) => (
          <div key={z.id}>
            <div className="mb-2 font-mono text-xs text-muted">{z.label}</div>
            <ol className="relative space-y-2 border-l border-dashed border-border pl-4">
              {PIPELINE_NODES.filter((n) => n.zone === z.id).map((n) => {
                const on = sel === n.id;
                const al = alarm(n.id);
                const nt = note(n.id);
                return (
                  <li key={n.id} className={cn(dim(n.id) && "opacity-40")}>
                    <button
                      type="button"
                      aria-expanded={on}
                      onClick={() => setSel(n.id)}
                      className={cn(
                        "w-full rounded-xl border px-3 py-2.5 text-left",
                        on
                          ? "border-ink bg-ink text-primary-fg"
                          : al
                            ? "border-danger bg-danger-soft"
                            : "border-border bg-surface",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-sm font-semibold">
                          {n.title}
                        </span>
                        {nt ? (
                          <span className="rounded-full bg-danger px-2 py-0.5 font-mono text-[0.65rem] text-danger-fg">
                            {nt}
                          </span>
                        ) : (
                          <span
                            className={cn(
                              "text-xs",
                              on ? "text-white/60" : "text-muted",
                            )}
                          >
                            {n.sub}
                          </span>
                        )}
                      </div>
                      {on && (
                        <div className="mt-2 space-y-1.5">
                          <p className="text-sm leading-relaxed text-white/80">
                            {n.detail}
                          </p>
                          <div className="font-mono text-[0.7rem] text-primary-soft/80">
                            {n.file}
                          </div>
                        </div>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
    </Section>
  );
}
