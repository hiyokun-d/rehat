import type { Metadata } from "next";
import { DashboardApp } from "./DashboardApp";

export const metadata: Metadata = { title: "Rehat · Dashboard terapis" };

/** Nurse / therapist workspace. Landing page lives at /. */
export default function DashboardPage() {
  return <DashboardApp />;
}
