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
