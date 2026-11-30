// One global channel into the Dynamic Island, so ANY code can show a state there, even code that
// lives outside a <Screen> (the Toaster, hooks, plain modules). Screen subscribes on mount.
//   showIsland({ tone: "success", title: "Tersimpan" });
//   setIslandPlacement("center");   // move it; "right" is the default
// Why a window event and not React context: context only reaches children of <Screen>, and the
// Toaster wraps Screen from the outside. A browser event has no tree to respect.
import type { LucideIcon } from "lucide-react";
import type { Placement } from "@/lib/live/placement";
import type { LiveMarkState } from "./LiveMark";

export type IslandTone = "info" | "busy" | "success" | "warning" | "danger";
export interface IslandEvent {
  tone?: IslandTone;
  icon?: LucideIcon;
  title: string;
  sub?: string;
  /** Face the R mark shows for this event (default: from the tone). E.g. "lookL" / "lookR". */
  mark?: LiveMarkState;
  /** Show a tiny body figure with this segment lit instead of the R (placement picker). */
  body?: Placement;
  /** How long it stays. 0 = until replaced. Default 2200. */
  ms?: number;
}
export type IslandPlacement = "left" | "center" | "right";

const SHOW = "rehat:island";
const PLACE = "rehat:island-place";
let mounted = 0;

/** True while a <Screen> island is on the page (callers can fall back to something else). */
export const islandMounted = () => mounted > 0;

export function showIsland(e: IslandEvent | null) {
  window.dispatchEvent(new CustomEvent(SHOW, { detail: e }));
}

export function setIslandPlacement(p: IslandPlacement) {
  window.dispatchEvent(new CustomEvent(PLACE, { detail: p }));
}

/** Used by Screen only. Returns the unsubscribe function. */
export function subscribeIsland(
  onShow: (e: IslandEvent | null) => void,
  onPlace: (p: IslandPlacement) => void,
) {
  const s = (ev: Event) =>
    onShow((ev as CustomEvent<IslandEvent | null>).detail);
  const p = (ev: Event) => onPlace((ev as CustomEvent<IslandPlacement>).detail);
  window.addEventListener(SHOW, s);
  window.addEventListener(PLACE, p);
  mounted++;
  return () => {
    window.removeEventListener(SHOW, s);
    window.removeEventListener(PLACE, p);
    mounted--;
  };
}
