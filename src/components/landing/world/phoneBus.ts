// Sections tell the companion phone what the reader is doing (a slider, a toggle, a tab), so its
// screen demonstrates that exact state. One-way, fire-and-forget; with no 3D world, nobody listens.
export interface PhoneBus {
  limitDeg: number;
  sensorOff: boolean;
  netOff: boolean;
  featureTab: string;
  problem: "before" | "after";
}
export const PHONE_EVENT = "rehat:phone";
export function tellPhone(patch: Partial<PhoneBus>) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(PHONE_EVENT, { detail: patch }));
}
