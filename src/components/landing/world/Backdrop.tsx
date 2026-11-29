"use client";
// Picks the page background by device tier: the 3D world on capable devices with a good
// connection (downloaded only then), the 2D needle canvas everywhere else and while the world
// loads.
import { type ComponentType, useEffect, useState } from "react";
import { MemsBackground } from "../MemsBackground";
import { useTier } from "../useCapability";
import { setWorldReady, useWorldReady } from "./worldStore";

export function Backdrop() {
  const tier = useTier();
  const [World, setWorld] = useState<ComponentType<{
    onReady?: () => void;
  }> | null>(null);
  const ready = useWorldReady();

  useEffect(() => {
    if (tier !== "full" || World) return;
    let alive = true;
    const t = setTimeout(() => {
      alive = false;
    }, 12_000);
    import("./World3D")
      .then((m) => alive && setWorld(() => m.default))
      .catch(() => {})
      .finally(() => clearTimeout(t));
    return () => {
      alive = false;
    };
  }, [tier, World]);

  return (
    <>
      {!ready && <MemsBackground />}
      {World && <World onReady={() => setWorldReady(true)} />}
    </>
  );
}
