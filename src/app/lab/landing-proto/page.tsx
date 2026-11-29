import type { Metadata } from "next";
import { Suspense } from "react";
import { LandingProtoClient } from "./LandingProtoClient";

export const metadata: Metadata = {
  title: "Rehat · Prototype Landing Page",
  robots: { index: false, follow: false },
};

export default function LandingProtoPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <LandingProtoClient />
    </Suspense>
  );
}
