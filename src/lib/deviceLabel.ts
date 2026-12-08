// Pure helpers with no storage dependency, so pages that do not need IndexedDB (the nurse
// dashboard) do not pull Dexie into their bundle. device.ts re-exports them.
export function newId(): string {
  // randomUUID needs a secure context: true on https:// and localhost, which is all we serve.
  return typeof crypto?.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function deviceLabel(ua = navigator.userAgent): string {
  const os = /iPhone|iPad/.test(ua)
    ? "iPhone"
    : /Android/.test(ua)
      ? "Android"
      : /Mac/.test(ua)
        ? "Mac"
        : /Windows/.test(ua)
          ? "Windows"
          : "Perangkat";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /CriOS|Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox|FxiOS/.test(ua)
        ? "Firefox"
        : /Safari/.test(ua)
          ? "Safari"
          : "Browser";
  return `${os} · ${browser}`;
}

/**
 * True when this browser runs on a laptop / desktop, which has no motion sensor to strap on.
 * /phone is tested a lot in a desktop browser, so such a device is labelled "Laptop" in the
 * patient room and never claims a body placement.
 *
 * Why not "wait for a devicemotion sample": iOS sends none before the permission tap, so a real
 * iPhone would look like a laptop until Mulai is pressed.
 * ASSUMPTION (not checked on every browser): Chrome DevTools device mode changes the user agent
 * but leaves navigator.platform at the real OS, which is how an emulated phone is caught here.
 * iPad is never called a laptop: iPadOS reports a Mac platform even on real hardware.
 */
export function isLaptop(
  nav: {
    userAgent: string;
    platform?: string;
    maxTouchPoints?: number;
  } = navigator,
): boolean {
  const ua = nav.userAgent;
  if (/iPad/.test(ua)) return false;
  if (!/Android|iPhone|iPod/.test(ua))
    // iPadOS Safari sends a Mac user agent; a real Mac has no touch points.
    return !(/Macintosh/.test(ua) && (nav.maxTouchPoints ?? 0) > 1);
  // Phone user agent on desktop hardware = a phone emulated in DevTools.
  return /^(Mac|Win)|Linux (x86_64|i686)/.test(nav.platform ?? "");
}
