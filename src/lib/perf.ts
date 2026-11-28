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
  if (hintsSayLow()) return true;
  if (document.visibilityState !== "visible") return false;
  const ms = await measureFrames();
  const lite = ms > 34;
  try {
    localStorage.setItem(KEY, lite ? "1" : "0");
  } catch {}
  return lite;
}
