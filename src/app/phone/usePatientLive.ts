"use client";
// The patient's phone in its own live room (patient:<userId>) on Supabase Realtime.
// Only when signed in as a PATIENT; signed out, the phone works exactly as before (local, or the
// LAN relay with a room code).
//
// What goes out: hello, state (max 2/s), breach. NOT telemetry (10 msg/s of raw samples would
// burn the realtime quota and the dashboard does not need it), NOT sessions (they go to
// /api/sync, which is audited and idempotent), NOT recordings (raw data stays on the phone).
// What comes in: "pause" (from the nurse; can only make things safer), "refresh-bundle"
// (re-pull the therapist's versioned limits from the server) and "nurse-msg" (a short text the
// nurse sent through POST /api/patients/:id/message; only the server can send it, from="server")
// and "ping" (nurse pressed "Bunyikan HP": chime + vibration + voice so the patient or caregiver
// looks at the phone). A ping can only get attention; it never starts, stops or changes exercise.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { showIsland } from "@/components/ui/islandBus";
import { useLiveChannel } from "@/hooks/useLiveChannel";
import type { DeviceIdentity } from "@/lib/device";
import type { Placement } from "@/lib/live/placement";
import { CLOUD_RATES, type LivePeer } from "@/lib/live/protocol";
import { HELP_ACKED_EVENT } from "./NurseContact";

export interface NurseMessage {
  text: string;
  from: string;
  at: string;
}

export type PingKind = "chime" | "call" | "find";
const PING_KINDS = new Set<PingKind>(["chime", "call", "find"]);

const FORWARD = new Set(["hello", "state", "breach"]);

export function usePatientLive({
  userId,
  actingFor = null,
  device,
  placement,
  hasSensor = true,
  onPause,
  onRefreshBundle,
  onPing,
}: {
  userId: string | null;
  /** Caregiver login exercising for this linked patient: join THEIR room (RLS checks the link). */
  actingFor?: string | null;
  device: DeviceIdentity | null;
  placement: Placement | null;
  /** false on a laptop / desktop browser: announced as "no sensor", and never with a placement. */
  hasSensor?: boolean;
  onPause: () => void;
  onRefreshBundle: () => void;
  onPing?: (kind: PingKind) => void;
}) {
  const [isPatient, setIsPatient] = useState<boolean | null>(null);
  const [message, setMessage] = useState<NurseMessage | null>(null);
  const handlers = useRef({ onPause, onRefreshBundle, onPing });
  handlers.current = { onPause, onRefreshBundle, onPing };

  // The role decides whose room this is. Only a PATIENT login owns patient:<its own id>.
  useEffect(() => {
    setIsPatient(null);
    if (!userId) return;
    let stale = false;
    fetch("/api/me", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => !stale && setIsPatient(me?.role === "PATIENT"))
      .catch(() => !stale && setIsPatient(false));
    return () => {
      stale = true;
    };
  }, [userId]);

  // When this page opened: every device sorts the room by it, so "HP 1, HP 2" match everywhere.
  // Deferred to useEffect so Next.js Cache Components prerender never evaluates Date.now().
  const [since, setSince] = useState<number | null>(null);
  useEffect(() => {
    setSince(Date.now());
  }, []);
  const me: LivePeer | null = useMemo(
    () =>
      device && since !== null
        ? {
            deviceId: device.id,
            role: "phone",
            label: device.label,
            account: actingFor ? "CAREGIVER" : "PATIENT",
            since,
            ...(hasSensor
              ? placement
                ? { placement }
                : {}
              : { sensor: false }),
          }
        : null,
    [device, placement, actingFor, since, hasSensor],
  );

  const live = useLiveChannel({
    patientId: actingFor ?? userId,
    enabled: !!userId && (isPatient === true || !!actingFor) && !!me,
    me,
    onMessage: (m) => {
      const to = (m.payload as { to?: string }).to;
      if (m.type === "pause" && (!to || to === device?.id))
        handlers.current.onPause();
      if (m.type === "refresh-bundle") handlers.current.onRefreshBundle();
      if (m.type === "ping" && (!to || to === device?.id)) {
        const k = (m.payload as { kind?: PingKind }).kind;
        handlers.current.onPing?.(k && PING_KINDS.has(k) ? k : "chime");
      }
      // Nurse messages come through the server (audited, ownership-checked). Honest limit:
      // broadcast `from` is self-declared, so another member of THIS patient's room (their own
      // phones, linked caregiver) could fake one. Outsiders cannot (RLS). The text is display
      // only and can never change limits or start an exercise.
      if (m.type === "nurse-msg" && m.from === "server") {
        const p = m.payload as Partial<NurseMessage>;
        if (typeof p.text === "string" && p.text.length <= 200)
          setMessage({
            text: p.text,
            from: typeof p.from === "string" ? p.from.slice(0, 80) : "Terapis",
            at: typeof p.at === "string" ? p.at : new Date().toISOString(),
          });
      }
      if (m.type === "help-acked" && m.from === "server") {
        const p = m.payload as { requestId?: string; reason?: string | null };
        window.dispatchEvent(new CustomEvent(HELP_ACKED_EVENT, { detail: p }));
        showIsland({
          tone: "success",
          title: "Bantuan udah ditangani",
          sub:
            typeof p.reason === "string" && p.reason
              ? p.reason.slice(0, 80)
              : "Terapis udah tandai selesai",
        });
      }
    },
  });

  const lastState = useRef(0);
  const lastTag = useRef("");
  const { send: liveSend } = live;
  const send = useCallback(
    <P>(type: string, payload: P) => {
      if (!FORWARD.has(type)) return;
      if (type === "state") {
        const st = payload as { phase?: string; sensor?: string } | null;
        const tag = `${st?.phase ?? ""}:${st?.sensor ?? ""}`;
        const now = performance.now();
        // Flush phase or sensor-status changes immediately; throttle steady-state ticks.
        if (
          tag === lastTag.current &&
          now - lastState.current < CLOUD_RATES.stateEveryMs
        )
          return;
        lastTag.current = tag;
        lastState.current = now;
      }
      liveSend(type, payload);
    },
    [liveSend],
  );

  return {
    state: live.state,
    screens: live.peers.filter((p) => p.role === "screen").length,
    /** This device as announced to the room, and everyone else in it (for the device list). */
    me,
    peers: live.peers,
    error: live.error,
    send,
    isPatient,
    message,
    clearMessage: useCallback(() => setMessage(null), []),
  };
}
