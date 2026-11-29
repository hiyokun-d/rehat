"use client";
// What this device can afford. The landing page must work on the weakest phones our patients
// own (src/lib/perf.ts sets <html data-lite> on those), so heavy parts check this first:
// - "lite": static background, no 3D, slower clocks. Every fact on the page stays.
// - "full": WebGL 3D scene, animated physics.
// Slow or metered networks also get "lite": the 3D library is the one big download on the page,
// so it is only fetched when the connection can afford it. The 2D fallback carries the same facts.
import { useReducedMotion } from "motion/react";
import { useEffect, useState, useSyncExternalStore } from "react";

export type Tier = "lite" | "full";

let webgl: boolean | null = null;
function hasWebGL(): boolean {
  if (webgl !== null) return webgl;
  try {
    const c = document.createElement("canvas");
    webgl = !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    webgl = false;
  }
  return webgl;
}

export function useTier(): Tier {
  const reduce = useReducedMotion();
  const [tier, setTier] = useState<Tier>("lite"); // SSR and first paint: the cheap path
  useEffect(() => {
    const root = document.documentElement;
    const decide = () => {
      const n = navigator as Navigator & {
        deviceMemory?: number;
        connection?: { saveData?: boolean; effectiveType?: string };
      };
      const slowNet =
        n.connection?.saveData === true ||
        /(^|-)(2g|3g)$/.test(n.connection?.effectiveType ?? "");
      const weak =
        slowNet ||
        root.dataset.lite !== undefined ||
        (n.hardwareConcurrency ?? 8) <= 4 ||
        (n.deviceMemory ?? 8) <= 2;
      setTier(!weak && !reduce && hasWebGL() ? "full" : "lite");
    };
    decide();
    // MotionRoot decides lite mode asynchronously (it measures frame times), so listen.
    const mo = new MutationObserver(decide);
    mo.observe(root, { attributes: true, attributeFilter: ["data-lite"] });
    return () => mo.disconnect();
  }, [reduce]);
  return tier;
}

const RICH_QUERY = "(pointer: fine) and (min-width: 1024px)";
function subscribeRich(cb: () => void) {
  const mq = window.matchMedia(RICH_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/**
 * Page-wide layout motion (skewing the whole page, tilting whole sections in 3D, cards with
 * preserve-3d) is for desktops only: a large screen AND a mouse, on the "full" tier.
 * Why not phones: those effects turn very tall elements (the whole <main>, each section) into
 * GPU layers. Phone GPUs cannot hold layers that big, so the browser skips painting parts of
 * them: card backgrounds vanish and the background shows through. Phones keep the 3D world,
 * the companion phone and the reveals; only the layout-level transforms are off.
 */
export function useRichMotion(): boolean {
  const tier = useTier();
  const reduce = useReducedMotion();
  const wide = useSyncExternalStore(
    subscribeRich,
    () => window.matchMedia(RICH_QUERY).matches,
    () => false,
  );
  return tier === "full" && !reduce && wide;
}
