// Liveness for the status dot: is our server up, and can it reach the database?
// Public on purpose (the dot also shows on the sign-in page) and therefore says nothing useful
// to an attacker: no versions, hostnames, error text or counts. Only ok / slow / down + latency.
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";

const SLOW_MS = 800; // display rule only: above this the dot turns amber

export async function GET() {
  await connection(); // never prerender: this must run per request
  const t0 = performance.now();
  let db: "ok" | "slow" | "down" = "down";
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, rej) =>
        setTimeout(() => rej(new Error("timeout")), 4000),
      ),
    ]);
    db = performance.now() - t0 > SLOW_MS ? "slow" : "ok";
  } catch {
    db = "down";
  }
  return Response.json(
    { ok: db !== "down", db, ms: Math.round(performance.now() - t0) },
    {
      status: db === "down" ? 503 : 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
