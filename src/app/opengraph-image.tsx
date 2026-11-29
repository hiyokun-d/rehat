import { ImageResponse } from "next/og";
import { OG_ALT, OG_SIZE, renderOgCard } from "./_og/og-card";

// Link-preview card for the landing page. Generated once at build time.
export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(renderOgCard(), { ...OG_SIZE });
}
