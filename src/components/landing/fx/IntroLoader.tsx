"use client";
// First-visit loading screen. Progress is real, not a timer: half for the fonts being ready,
// half for the background (the 3D world rendering its first frame, or immediately on lite
// devices that never load it). It waits at least MIN_MS so it doesn't flicker, and lifts after
// MAX_MS no matter what, so a slow network never traps anyone behind it.
//
// Fallbacks: it is server-rendered with a CSS animation that hides it after ~3.4 s even if
// JavaScript never arrives; once per browser session (sessionStorage, wrapped in try/catch);
// reduced motion and lite devices get a short version.
import { useEffect, useRef, useState } from "react";
import { useTier } from "../useCapability";
import { useWorldReady } from "../world/worldStore";

const MIN_MS = 900;
const MAX_MS = 3200;
const KEY = "rehat:intro-seen";

export function IntroLoader() {
  const tier = useTier();
  const world = useWorldReady();
  const [fonts, setFonts] = useState(false);
  const [phase, setPhase] = useState<"load" | "leave" | "gone">("load");
  const [shown, setShown] = useState(0);
  const t0 = useRef(0);

  useEffect(() => {
    t0.current = performance.now();
    let seen = false;
    try {
      seen = sessionStorage.getItem(KEY) === "1";
      sessionStorage.setItem(KEY, "1");
    } catch {}
    if (seen) setPhase("gone");
    document.fonts?.ready
      .then(() => setFonts(true))
      .catch(() => setFonts(true));
    const cap = setTimeout(
      () => setPhase((p) => (p === "load" ? "leave" : p)),
      MAX_MS,
    );
    return () => clearTimeout(cap);
  }, []);

  const bgReady = tier === "lite" || world;
  const target = (fonts ? 50 : 0) + (bgReady ? 50 : 0);

  // Count the number up toward the real progress; leave when both parts are done.
  useEffect(() => {
    if (phase !== "load") return;
    let raf = 0;
    const step = () => {
      setShown((s) => {
        const next = s + Math.max(0.6, (target - s) * 0.12);
        return Math.min(target, next);
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, phase]);

  useEffect(() => {
    if (phase !== "load" || shown < 100) return;
    const wait = Math.max(0, MIN_MS - (performance.now() - t0.current));
    const id = setTimeout(() => setPhase("leave"), wait);
    return () => clearTimeout(id);
  }, [shown, phase]);

  useEffect(() => {
    if (phase !== "leave") return;
    const id = setTimeout(() => setPhase("gone"), 750);
    return () => clearTimeout(id);
  }, [phase]);

  if (phase === "gone") return null;
  return (
    <output
      aria-live="polite"
      aria-label="Memuat halaman"
      data-phase={phase}
      className="rehat-intro fixed inset-0 z-[90] flex flex-col justify-between bg-[#0b1f1c] p-6 text-white sm:p-10"
    >
      <div className="flex justify-between font-mono text-xs uppercase tracking-[0.2em] text-white/50">
        <span>Rehat</span>
        <span>Rehabilitasi lengan di rumah</span>
      </div>
      <div>
        <div className="font-display text-[clamp(4rem,18vw,14rem)] leading-[0.85] font-semibold tracking-tight tabular-nums">
          {Math.round(shown).toString().padStart(3, "0")}
        </div>
        <div className="mt-6 h-px w-full bg-white/15">
          <div
            className="h-full bg-[#5eead4] transition-[width] duration-200"
            style={{ width: `${shown}%` }}
          />
        </div>
        <div className="mt-3 flex justify-between font-mono text-xs text-white/50">
          <span>{fonts ? "huruf siap" : "memuat huruf"}</span>
          <span>
            {tier === "lite"
              ? "mode ringan"
              : bgReady
                ? "ruang 3D siap"
                : "menyiapkan ruang 3D"}
          </span>
        </div>
      </div>
    </output>
  );
}
