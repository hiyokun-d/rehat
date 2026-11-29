// Landing-page type system (only on /; the apps keep Poppins for continuity with the kit).
// Apple-like, quiet and very readable:
// - Inter Tight: display. Tight, neutral grotesque that holds up at 80px+ headlines.
// - Inter: body. Designed for screens, large x-height, reads well at small sizes on phones.
// - JetBrains Mono: every number, equation and unit, so data looks like data.
// next/font downloads them at build time and serves them from our own server (no runtime calls).
import { Inter, Inter_Tight, JetBrains_Mono } from "next/font/google";

const display = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-l-display",
});
const body = Inter({
  subsets: ["latin"],
  variable: "--font-l-body",
});
const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-l-mono",
  preload: false,
});

export const landingFontVars = [
  display.variable,
  body.variable,
  mono.variable,
].join(" ");
