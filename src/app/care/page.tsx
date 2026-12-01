import type { Metadata } from "next";
import { CareApp } from "./CareApp";

export const metadata: Metadata = {
  title: "Rehat Care",
  description:
    "Dashboard pendamping: live, report, dan penjelasannya, dari HP.",
};

export default function CarePage() {
  return <CareApp />;
}
