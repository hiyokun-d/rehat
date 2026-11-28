"use client";
// The patient detail (live, program, history with Dexie, QR, charts) is only needed after a
// patient is opened, so it is a separate chunk. The skeleton has the detail's shape, so the
// opening window never shows an empty frame while the chunk loads.
import dynamic from "next/dynamic";
import { Sk } from "@/components/fx/Morph";

export const PatientView = dynamic(
  () => import("./PatientView").then((m) => m.PatientView),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-4" aria-busy>
        <Sk className="h-10 w-56" />
        <Sk className="h-12 w-full max-w-2xl" />
        <Sk className="h-72" />
      </div>
    ),
  },
);
