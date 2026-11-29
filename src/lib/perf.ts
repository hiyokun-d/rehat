// Lite mode for weak phones and laptops (e.g. Samsung J2 Prime class: 4 slow cores, 1.5 GB RAM).
// In lite mode the app keeps every screen and every number, but drops the expensive parts:
// blur filters, glass backdrops, floating background orbs and movement (opacity fades stay).
// Decided once per device and remembered; ?lite=1 / ?lite=0 forces it for testing.
const KEY = "rehat.lite";

function hintsSayLow(): boolean {
  const n = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  return (
    ((n.hardwareConcurrency ?? 8) <= 4 && (n.deviceMemory ?? 8) <= 2) ||
    (n.deviceMemory ?? 8) <= 1 ||
    n.connection?.saveData === true ||
    /(^|-)2g$/.test(n.connection?.effectiveType ?? "")
  );
}

/**
 * Raw JS speed: a fixed math loop, best of two runs (the first includes JIT warm-up).
 * Frame timing alone missed weak devices: an idle page holds 60 fps even on a slow CPU
 * (verified: 6x CPU throttle in Chrome never switched lite on). Reference points, measured
 * 29 Nov 2026: Apple M-series ~4 ms, the same with 6x throttle (cheap-Android class) ~20-25 ms.
 * The 14 ms cut-off is a team ASSUMPTION, to be checked on real budget phones.
 */
function cpuMs(): number {
  let best = Number.POSITIVE_INFINITY;
  for (let r = 0; r < 2; r++) {
    const t = performance.now();
    let x = 0;
    for (let i = 0; i < 3e6; i++) x += Math.sqrt(i);
    if (x < 0) console.log(x); // keep the loop from being optimised away
    best = Math.min(best, performance.now() - t);
  }
  return best;
}

/** Average frame time over ~1 s of animation frames. A phone that cannot hold ~30 fps is weak. */
function measureFrames(): Promise<number> {
  return new Promise((res) => {
    let n = 0;
    const t0 = performance.now();
    const step = () => {
      n++;
      const dt = performance.now() - t0;
      if (dt > 1000) res(dt / n);
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

export async function detectLite(): Promise<boolean> {
  const q = new URLSearchParams(location.search).get("lite");
  if (q === "1" || q === "0") {
    try {
      localStorage.setItem(KEY, q);
    } catch {}
    return q === "1";
  }
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "1" || saved === "0") return saved === "1";
  } catch {}
  if (hintsSayLow() || cpuMs() > 14) {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
    return true;
  }
  if (document.visibilityState !== "visible") return false;
  const ms = await measureFrames();
  const lite = ms > 34;
  try {
    localStorage.setItem(KEY, lite ? "1" : "0");
  } catch {}
  return lite;
}
