// Landing-page type system (only on /; the apps keep Poppins for continuity with the kit).
// Apple-like, quiet and very readable, and as light as we can make it for cheap phones:
// - Inter (variable): body AND display. One file covers every weight; headlines get their tight
//   look from letter-spacing. (Inter Tight was a second 44 KB download for the same shapes.)
// - Numbers use the phone's own monospace (SF Mono / Roboto Mono / Menlo): 0 KB to download.
//   (JetBrains Mono cost another ~40 KB.)
// next/font serves Inter from our own server (no runtime calls to Google).
import { Inter } from "next/font/google";

const body = Inter({
  subsets: ["latin"],
  variable: "--font-l-body",
});

export const landingFontVars = body.variable;
