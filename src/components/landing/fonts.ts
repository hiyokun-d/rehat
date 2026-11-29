// Landing-page type system (only on /; the apps keep Poppins for continuity with the kit).
// - Bricolage Grotesque: display. Optical-size axis, ink traps and slightly uneven widths give
//   headlines a human, printed feel instead of the geometric-sans default.
// - Instrument Sans: body. Narrow-ish and calm, reads well at small sizes on phones.
// - Instrument Serif (italic): only for a few emphasised words, like a pencilled annotation.
// - JetBrains Mono: every number, equation and file path, so data looks like data.
// next/font downloads them at build time and serves them from our own server (no runtime calls).
import {
  Bricolage_Grotesque,
  Instrument_Sans,
  Instrument_Serif,
  JetBrains_Mono,
} from "next/font/google";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-l-display",
  axes: ["opsz", "wdth"],
});
const body = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-l-body",
});
const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: "italic",
  variable: "--font-l-serif",
  preload: false,
});
const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-l-mono",
  preload: false,
});

export const landingFontVars = [
  display.variable,
  body.variable,
  serif.variable,
  mono.variable,
].join(" ");
