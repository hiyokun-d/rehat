// The 1200x630 link-preview card, rendered by next/og (satori) at build time. Kept in one place
// so app/opengraph-image.tsx and app/twitter-image.tsx cannot drift apart.
// satori only understands inline styles and a subset of CSS, so no Tailwind classes here.
// Only Geist Regular ships with next/og, so hierarchy comes from size and colour, not weight.
import type { ReactElement } from "react";

export const OG_SIZE = { width: 1200, height: 630 } as const;

export const OG_ALT =
  "Rehat: latihan lengan di rumah, tetap dalam batas yang ditetapkan terapis.";

const INK = "#0b1f1c";
const INK_2 = "#12302c";
const PAPER = "#f6f4ee";
const MUTED = "#a9c4bd";
const TEAL = "#5eead4";
const ACCENT = "#d9622b";

// Same mark as components/ui/Screen.tsx (rounded blob + pulse line), as a data URI so satori
// renders it without needing SVG element support.
const MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 100 100">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#0f766e"/><stop offset="1" stop-color="#2a78d6"/>
</linearGradient></defs>
<path fill="url(#g)" d="M50,6 C76,6 94,24 94,50 C94,76 76,94 50,94 C24,94 6,76 6,50 C6,24 24,6 50,6 Z"/>
<path d="M24 52 L38 52 L45 36 L55 66 L62 52 L76 52" fill="none" stroke="#ffffff"
stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const MARK = `data:image/svg+xml,${encodeURIComponent(MARK_SVG)}`;

const FOOT = [
  "HP sebagai sensor gerak",
  "Batas gerak diatur terapis",
  "Tanpa alat tambahan",
] as const;

export function renderOgCard(): ReactElement {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "72px 80px",
        background: INK,
        color: PAPER,
        fontFamily: "Geist, sans-serif",
        position: "relative",
      }}
    >
      {/* Soft teal light from the top-left, matching the landing hero stage. */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          backgroundImage:
            "radial-gradient(760px circle at 8% 0%, rgba(15,118,110,0.55), rgba(11,31,28,0) 62%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          backgroundImage:
            "radial-gradient(520px circle at 100% 100%, rgba(217,98,43,0.18), rgba(11,31,28,0) 60%)",
        }}
      />

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 20,
          position: "relative",
        }}
      >
        {/* biome-ignore lint/performance/noImgElement: satori renders a plain <img>, not next/image */}
        <img src={MARK} width={64} height={64} alt="" />
        <div style={{ display: "flex", fontSize: 34, letterSpacing: -0.5 }}>
          Rehat
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 26,
          position: "relative",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 20,
            letterSpacing: 3.4,
            textTransform: "uppercase",
            color: TEAL,
          }}
        >
          Rehabilitasi lengan pasca-stroke di rumah
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            fontSize: 76,
            lineHeight: 1.08,
            letterSpacing: -2.4,
            maxWidth: 980,
          }}
        >
          <span>Latihan di rumah,&nbsp;</span>
          <span style={{ color: TEAL }}>tetap dalam batas</span>
          <span>&nbsp;yang ditetapkan terapis.</span>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 28,
          borderTop: `1px solid ${INK_2}`,
          paddingTop: 26,
          position: "relative",
        }}
      >
        {FOOT.map((item, i) => (
          <div
            key={item}
            style={{ display: "flex", alignItems: "center", gap: 12 }}
          >
            <div
              style={{
                display: "flex",
                width: 8,
                height: 8,
                borderRadius: 4,
                background: i === 2 ? ACCENT : TEAL,
              }}
            />
            <div style={{ display: "flex", fontSize: 22, color: MUTED }}>
              {item}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
