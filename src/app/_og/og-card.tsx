// The 1200x630 link-preview card, rendered by next/og (satori) at build time. Kept in one place
// so app/opengraph-image.tsx and app/twitter-image.tsx cannot drift apart.
// satori only understands inline styles and a subset of CSS, so no Tailwind classes here.
// Only Geist Regular ships with next/og, so hierarchy comes from size and colour, not weight.
import type { ReactElement } from "react";

export const OG_SIZE = { width: 1200, height: 630 } as const;

export const OG_ALT =
  "Rehat: latihan lengan di rumah, tetap dalam batas dari terapis.";

const INK = "#0b1f1c";
const INK_2 = "#12302c";
const PAPER = "#f6f4ee";
const MUTED = "#a9c4bd";
const TEAL = "#5eead4";
const ACCENT = "#d9622b";

// The R logo (same drawing as components/ui/RehatMark.tsx), white body on the dark card, as a
// data URI so satori renders it without needing SVG element support.
const MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="387 113.5 260 260">
<path d="M438 338 L438 210 A87.5 65 0 0 1 613 210 L613 228 Q613 262 580 284" fill="none" stroke="#ffffff" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="498" y="193" width="16" height="49" rx="8" fill="#2fb39a"/>
<rect x="534" y="193" width="16" height="49" rx="8" fill="#2fb39a"/>
<path d="M528 290 L574 340" stroke="#2fb39a" stroke-width="40" stroke-linecap="round"/>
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
          Latihan lengan pasca-stroke di rumah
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
          <span>&nbsp;dari terapis.</span>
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
