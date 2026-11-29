import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";

const TITLE = "Rehat · Latihan lengan di rumah, terpantau terapis";
const DESCRIPTION =
  "Ponsel pasien sebagai sensor sudut dan kecepatan gerak lengan, terhubung ke dashboard terapis dan perawat.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  // Link previews (WhatsApp, X, Discord). The image comes from app/opengraph-image.tsx.
  openGraph: {
    type: "website",
    siteName: "Rehat",
    locale: "id_ID",
    url: "/",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

/** Public product landing page. Therapist workspace is at /dashboard; patient app at /phone. */
export default function Home() {
  return <LandingPage />;
}
