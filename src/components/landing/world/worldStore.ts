// Tiny shared flag: has the 3D world rendered its first frame? The hero swaps its 2D instrument
// card for the 3D phone only once this is true, so nobody ever looks at an empty spot.
import { useSyncExternalStore } from "react";

let ready = false;
const subs = new Set<() => void>();
export function setWorldReady(v: boolean) {
  ready = v;
  for (const s of subs) s();
}
export function useWorldReady() {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => ready,
    () => false,
  );
}
