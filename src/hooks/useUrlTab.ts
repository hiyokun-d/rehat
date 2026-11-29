"use client";
// Section state kept in the URL (?tab=...), so a reload or a shared link opens the same section.
// Reads location after mount (no useSearchParams: that needs a Suspense boundary under
// cacheComponents) and writes with replaceState, so tab switches do not fill the back history.
import { useCallback, useEffect, useState } from "react";

export function useUrlTab<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T,
): [T, (v: T) => void] {
  const [tab, setTab] = useState<T>(fallback);
  // biome-ignore lint/correctness/useExhaustiveDependencies: read once on mount
  useEffect(() => {
    const v = new URLSearchParams(location.search).get(key);
    if (v && (allowed as readonly string[]).includes(v)) setTab(v as T);
  }, []);
  const set = useCallback(
    (v: T) => {
      setTab(v);
      const u = new URL(location.href);
      if (v === fallback) u.searchParams.delete(key);
      else u.searchParams.set(key, v);
      history.replaceState(history.state, "", u);
    },
    [key, fallback],
  );
  return [tab, set];
}
