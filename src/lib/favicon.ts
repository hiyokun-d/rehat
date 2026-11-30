"use client";
// Living favicon: the browser-tab icon is the same R as the header mark, and its face follows
// the same state (LiveMark). Useful when Rehat is in a background tab: a red, flashing face means
// something needs a look, grey with closed eyes means offline.
//
// Browsers do not animate SVG favicons (Chrome shows the first frame), so frames are swapped from
// JS by rewriting the <link rel="icon"> href with a data: URI. Cheap: a ~500-byte string, a few
// times per second at most, only while the state needs motion. Lite mode / reduced motion: one
// static frame per state, no timers. The static file stays src/app/icon.svg.
import { useEffect } from "react";
import type { LiveMarkState } from "@/components/ui/LiveMark";
import { faceColor, LOGO_LEG, LOGO_VIEWBOX } from "@/components/ui/RehatMark";

type Frame = { eyeH?: number; eyeDy?: number; face?: string; fade?: boolean };

function svg(state: LiveMarkState, f: Frame, dark: boolean) {
  const face = f.face ?? faceColor(state);
  const body = dark ? "#ffffff" : "#13224a";
  const h = f.eyeH ?? 49;
  const y = 193 + (49 - h) / 2 + (f.eyeDy ?? 0);
  const eye = (x: number) =>
    `<rect x="${x}" y="${y}" width="16" height="${h}" rx="${Math.min(8, h / 2)}" fill="${face}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_VIEWBOX}"><path d="M438 338 L438 210 A87.5 65 0 0 1 613 210 L613 228 Q613 262 580 284" fill="none" stroke="${body}" stroke-opacity="${f.fade ? 0.45 : 1}" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>${eye(498)}${eye(534)}<path d="${LOGO_LEG}" stroke="${face}" stroke-width="44" stroke-linecap="round"/></svg>`;
}

function apply(state: LiveMarkState, f: Frame, dark: boolean) {
  const href = `data:image/svg+xml,${encodeURIComponent(svg(state, f, dark))}`;
  const links = document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]');
  if (links.length === 0) {
    const l = document.createElement("link");
    l.rel = "icon";
    l.type = "image/svg+xml";
    l.href = href;
    document.head.appendChild(l);
    return;
  }
  for (const l of links) {
    l.type = "image/svg+xml";
    l.href = href;
  }
}

/** Frames per state: [frame, ms] pairs, looped. One frame = static. */
function frames(state: LiveMarkState): [Frame, number][] {
  switch (state) {
    case "calm":
    case "live":
    case "resize":
      return [
        [{}, 3800],
        [{ eyeH: 8 }, 160],
      ];
    case "fast":
    case "loading":
      return [
        [{ eyeDy: -12 }, 300],
        [{}, 300],
      ];
    case "alert":
      return [
        [{}, 450],
        [{ face: "#ffffff" }, 250],
      ];
    case "flat":
      return [[{ eyeH: 8, fade: true }, 0]];
    default:
      return [[{}, 0]];
  }
}

export function useDynamicFavicon(state: LiveMarkState) {
  useEffect(() => {
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const still =
      document.documentElement.hasAttribute("data-lite") ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seq = frames(state);
    if (still || seq.length === 1) {
      apply(state, seq[0][0], dark);
      return;
    }
    let i = 0;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      const [f, ms] = seq[i % seq.length];
      apply(state, f, dark);
      i += 1;
      t = setTimeout(tick, ms);
    };
    tick();
    return () => clearTimeout(t);
  }, [state]);
}
