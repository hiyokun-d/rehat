import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: "Rehat · Latihan lengan di rumah, terpantau terapis",
  description:
    "Ponsel pasien sebagai sensor sudut dan kecepatan gerak lengan, terhubung ke dashboard terapis dan perawat.",
};

/** Public product landing page. Therapist workspace is at /dashboard; patient app at /phone. */
export default function Home() {
  return <LandingPage />;
}
