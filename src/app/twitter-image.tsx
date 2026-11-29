import { ImageResponse } from "next/og";
import { OG_ALT, OG_SIZE, renderOgCard } from "./_og/og-card";

// Same card as opengraph-image.tsx: X does not fall back to og:image when twitter:image is
// absent, and both files must be route modules, so the shared part lives in ./_og/og-card.
export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(renderOgCard(), { ...OG_SIZE });
}
