// The whole product in one line, for readers who will not scroll further than this.
import {
  BellRing,
  ClipboardList,
  Gauge,
  SlidersHorizontal,
} from "lucide-react";
import { Section } from "./primitives";

const STEPS = [
  {
    icon: SlidersHorizontal,
    t: "Terapis atur batas",
    d: "per pasien, per latihan",
  },
  { icon: Gauge, t: "HP di lengan mengukur", d: "sudut + kecepatan" },
  { icon: BellRing, t: "Lewat batas", d: "aba-aba suara, lalu jeda" },
  { icon: ClipboardList, t: "Terapis meninjau", d: "kejadian + ringkasan" },
];

export function GlanceStrip() {
  return (
    <Section className="pb-8">
      <ol className="grid grid-cols-2 gap-px overflow-hidden rounded-[1.4rem] border border-border bg-border lg:grid-cols-4">
        {STEPS.map(({ icon: Icon, t, d }, i) => (
          <li
            key={t}
            className="flex items-start gap-3 bg-surface/95 p-4 sm:p-5"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary-hover">
              <Icon size={20} aria-hidden />
            </span>
            <div className="min-w-0">
              <div className="font-mono text-[0.65rem] text-muted">
                0{i + 1}
              </div>
              <div className="font-semibold leading-tight">{t}</div>
              <div className="text-sm text-muted">{d}</div>
            </div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
