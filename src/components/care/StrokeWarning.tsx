"use client";
// Contents of the SOS sheet: call buttons first, then the BE-FAST stroke signs (AGENTS.md L4:
// point to local emergency services, no automated medical advice). The app does NOT judge whether
// this is a stroke; it shows the public warning signs and the number to call.
//
// Sources (docs/RESEARCH.md):
// - BE-FAST adds Balance and Eyes to FAST (Aroor et al., Stroke 2017;48:479-481, PMID 28082668).
// - 119 = Indonesia's national medical emergency line (Kemenkes, Permenkes 19/2016 SPGDT).
//   112 = general emergency line, coverage varies by region, so 119 is the primary button.
// "Time": note when the person was last seen normal; doctors use it to choose treatment.
//
// The exercise screen no longer shows this as a card: it shows one big SOS button
// (<EmergencyCall variant="block">) that opens this in a sheet. One entry point, less to read.
import { Phone, Siren } from "lucide-react";
import { cn } from "@/lib/cn";

// Same look as Button size="xl" (a link, because tel: must be an <a>). whitespace-nowrap keeps
// "119 Ambulans" on one line on narrow phones (it used to wrap to "Telepon / 119").
const CALL =
  "inline-flex min-h-16 w-full items-center justify-center gap-3 whitespace-nowrap rounded-(--radius-control) px-4 text-lg font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const SIGNS = [
  ["B", "Balance", "Tiba-tiba oleng atau pusing banget"],
  ["E", "Eyes", "Tiba-tiba pandangan kabur, dobel, atau gelap"],
  ["F", "Face", "Wajah mencong atau turun sebelah pas senyum"],
  ["A", "Arm", "Lengan atau kaki lemas / mati rasa sebelah"],
  ["S", "Speech", "Bicara pelo, susah ngomong, atau susah ngerti omongan"],
  ["T", "Time", "Langsung telepon 119. Catat jam terakhir masih normal"],
] as const;

export function StrokeWarning({
  className,
  afterCalls,
}: {
  className?: string;
  /** Rendered right under the call buttons (e.g. "Minta bantuan perawat"). */
  afterCalls?: React.ReactNode;
}) {
  return (
    <section
      className={cn("space-y-4", className)}
      aria-labelledby="stroke-warning-title"
    >
      <div className="space-y-2">
        <div className="grid gap-2 sm:grid-cols-2">
          <a
            href="tel:119"
            className={cn(
              CALL,
              "bg-danger text-danger-fg hover:bg-danger-hover",
            )}
          >
            <Phone size={24} aria-hidden />
            119 Ambulans
          </a>
          <a
            href="tel:112"
            className={cn(
              CALL,
              "border border-border bg-surface text-text hover:bg-surface-2",
            )}
          >
            <Phone size={24} aria-hidden />
            112 Darurat
          </a>
        </div>
        {afterCalls}
      </div>

      <div className="rounded-(--radius-card) border-2 border-danger/30 bg-danger-soft p-4">
        <div className="flex items-center gap-3">
          <Siren size={26} className="shrink-0 text-danger" aria-hidden />
          <h2
            id="stroke-warning-title"
            className="text-lg font-bold leading-snug text-danger"
          >
            Tanda-tanda stroke (BE-FAST)
          </h2>
        </div>
        <ul className="mt-3 space-y-2">
          {SIGNS.map(([k, en, id]) => (
            <li key={k} className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-danger text-lg font-bold text-danger-fg">
                {k}
              </span>
              <span className="pt-1 text-base leading-snug text-text">
                <span className="font-semibold">{en}:</span> {id}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm leading-relaxed text-text">
          Muncul satu aja secara tiba-tiba? Itu darurat. Stop latihan dan
          langsung telepon. Rehat nggak bisa menilai stroke.
        </p>
      </div>
    </section>
  );
}
