import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import Script from "next/script";
import { PageCurtain } from "@/components/fx/PageCurtain";
import { ScrollEcg } from "@/components/fx/ScrollEcg";
import { MotionRoot } from "@/components/MotionRoot";
import { UnsupportedBody, UnsupportedHead } from "@/components/Unsupported";
import { RehatMark } from "@/components/ui/RehatMark";
import "./globals.css";

// Downloaded at build time and served from our own server: no request to Google at runtime.
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

// Absolute origin for metadata URLs (og:image, og:url, canonical). NEXT_PUBLIC_SITE_URL wins;
// on Vercel the production domain is provided at build time; localhost is the dev fallback.
function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel =
    process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  applicationName: "Rehat",
  title: "Rehat",
  description:
    "Rehabilitasi stroke di rumah: HP sebagai sensor gerak, batas gerak ditetapkan terapis.",
  // og:title / og:description are set per page (app/page.tsx); these fields are shared.
  openGraph: {
    type: "website",
    siteName: "Rehat",
    locale: "id_ID",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0f766e" },
    { media: "(prefers-color-scheme: dark)", color: "#08100e" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: browser extensions add attributes to <html>/<body> before React loads.
    <html
      lang="id"
      className={`${poppins.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <UnsupportedHead />
      </head>
      <body
        className="min-h-full flex flex-col font-sans"
        suppressHydrationWarning
      >
        <UnsupportedBody />
        <ScrollEcg />
        {/* Opening animation (CSS only, lifts itself after ~0.95 s; see .boot-splash). */}
        <div className="boot-splash" aria-hidden="true">
          <RehatMark size={88} state="intro" />
        </div>
        <MotionRoot>
          {children}
          <PageCurtain />
        </MotionRoot>
        {/* beforeInteractive must live in <body> in the App Router; Next hoists it into the
            initial HTML so the saved theme is applied before first paint. */}
        <Script src="/theme-init.js" strategy="beforeInteractive" />
      </body>
    </html>
  );
}
