"use client";
// One shared live room per patient for the whole dashboard tab.
//
// Why not just useLiveChannel in every component: supabase-js returns the SAME channel object for
// the same topic, and removing a channel is async. So when the patient detail window and a watch
// tile (or the island's live activity) for the same patient are open together, two hooks would
// fight over one channel and one unmount would cut the other off. Here every user of a patient
// shares one channel (reference counted) and one copy of the phone data, and the channel lingers
// a moment after the last user leaves so a quick close + reopen does not race the async removal.
import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { PhoneLive } from "@/app/dashboard/LivePanel";
import type { LiveState } from "@/hooks/useLiveChannel";
import { freshChannel } from "@/lib/live/channel";
import {
  LIVE_EVENT,
  type LiveMsg,
  type LivePeer,
  parseLiveMsg,
  patientTopic,
} from "@/lib/live/protocol";
import type { BreachEvent } from "@/lib/rehab/envelope";
import type { PhoneState } from "@/lib/rehab/messages";
import { createClient } from "@/lib/supabase/client";

export interface RoomSnap {
  state: LiveState;
  peers: LivePeer[];
  phones: Record<string, PhoneLive>;
}

interface Room {
  topic: string;
  me: LivePeer;
  refs: number;
  ch: RealtimeChannel | null;
  snap: RoomSnap;
  listeners: Set<() => void>;
  linger?: ReturnType<typeof setTimeout>;
  closing: Promise<unknown> | null;
  stopped: boolean;
}

const LINGER_MS = 1500;
const HISTORY_MS = 60_000;
const OFF: RoomSnap = { state: "off", peers: [], phones: {} };
const rooms = new Map<string, Room>();

function set(room: Room, patch: Partial<RoomSnap>) {
  room.snap = { ...room.snap, ...patch };
  for (const l of room.listeners) l();
}

function onMsg(room: Room, m: LiveMsg) {
  const now = Date.now();
  const cur = room.snap.phones[m.from] ?? {
    deviceId: m.from,
    state: null,
    receivedAt: 0,
    breaches: [],
    history: [],
    firstSeen: now,
  };
  if (m.type === "state") {
    const st = m.payload as PhoneState;
    set(room, {
      phones: {
        ...room.snap.phones,
        [m.from]: {
          ...cur,
          state: st,
          receivedAt: now,
          // ~2 state messages/s per phone: keep the last 60 s for sparklines.
          history: [
            ...cur.history,
            { at: now, angle: st.angleDeg, vel: st.velDegS, phase: st.phase },
          ].filter((h) => now - h.at < HISTORY_MS),
        },
      },
    });
  } else if (m.type === "breach") {
    set(room, {
      phones: {
        ...room.snap.phones,
        [m.from]: {
          ...cur,
          breaches: [
            { ...(m.payload as BreachEvent), at: now },
            ...cur.breaches,
          ].slice(0, 20),
        },
      },
    });
  }
}

async function open(room: Room) {
  if (room.closing) await room.closing.catch(() => {});
  room.closing = null;
  if (room.refs === 0) return;
  room.stopped = false;
  const supabase = createClient();
  set(room, { state: "connecting" });
  const me = room.me;
  const ch = await freshChannel(supabase, room.topic, {
    config: {
      private: true, // RLS on realtime.messages decides who may join
      broadcast: { self: false, ack: false },
      presence: { key: me.deviceId },
    },
  });
  if (room.stopped || room.refs === 0) {
    supabase.removeChannel(ch).catch(() => {});
    return;
  }
  room.ch = ch;
  ch.on("broadcast", { event: LIVE_EVENT }, ({ payload }) => {
    const m = parseLiveMsg(payload);
    if (m) onMsg(room, m);
  }).on("presence", { event: "sync" }, () => {
    const st = ch.presenceState<LivePeer>();
    const list = Object.values(st)
      .map((metas) => metas[metas.length - 1])
      .filter(Boolean) as unknown as LivePeer[];
    set(room, { peers: list.filter((p) => p.deviceId !== me.deviceId) });
  });
  await supabase.realtime.setAuth().catch(() => {});
  if (room.stopped) return;
  ch.subscribe(async (status) => {
    if (room.stopped) return;
    if (status === "SUBSCRIBED") {
      set(room, { state: "open" });
      await ch.track(me).catch(() => {});
    } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT")
      set(room, { state: "error" });
    else if (status === "CLOSED") {
      // Closed under us (e.g. another page took this topic over via freshChannel) while still
      // in use: open a new one, otherwise the room would show "connecting" forever.
      set(room, { state: "connecting" });
      if (room.ch === ch && room.refs > 0) {
        room.ch = null;
        setTimeout(() => {
          if (!room.stopped && room.refs > 0 && !room.ch) void open(room);
        }, 500);
      }
    }
  });
}

function close(room: Room) {
  room.stopped = true;
  const ch = room.ch;
  room.ch = null;
  set(room, { state: "off", peers: [] });
  if (ch) room.closing = createClient().removeChannel(ch);
}

function acquire(patientId: string, me: LivePeer): Room {
  const topic = patientTopic(patientId);
  let room = rooms.get(topic);
  if (!room) {
    room = {
      topic,
      me,
      refs: 0,
      ch: null,
      snap: OFF,
      listeners: new Set(),
      closing: null,
      stopped: true,
    };
    rooms.set(topic, room);
  }
  room.refs++;
  if (room.linger) {
    clearTimeout(room.linger);
    room.linger = undefined;
  } else if (room.refs === 1) {
    room.me = me;
    void open(room);
  }
  return room;
}

function release(room: Room) {
  room.refs--;
  if (room.refs > 0) return;
  room.linger = setTimeout(() => {
    room.linger = undefined;
    if (room.refs === 0) close(room);
  }, LINGER_MS);
}

/**
 * Join a patient's room without reading it (presence only), e.g. the nurse dashboard being
 * "online" for caregivers. Shares the same refcounted room as usePatientRoom. Returns release.
 */
export function holdRoom(patientId: string, me: LivePeer): () => void {
  const room = acquire(patientId, me);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    release(room);
  };
}

/** Live data of one patient's room, shared by every component that asks for it. */
export function usePatientRoom(patientId: string | null, me: LivePeer | null) {
  const topic = patientId ? patientTopic(patientId) : null;
  const deviceId = me?.deviceId ?? null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: me is identified by deviceId
  useEffect(() => {
    if (!patientId || !me) return;
    const room = acquire(patientId, me);
    return () => release(room);
  }, [patientId, deviceId]);

  const subscribe = useCallback(
    (cb: () => void) => {
      if (!topic) return () => {};
      // The room exists once the effect above ran; subscribe lazily if it did not yet.
      let room = rooms.get(topic);
      let tries = 0;
      let t: ReturnType<typeof setTimeout> | undefined;
      const attach = () => {
        room = rooms.get(topic);
        if (room) {
          room.listeners.add(cb);
          cb();
        } else if (tries++ < 20) t = setTimeout(attach, 50);
      };
      attach();
      return () => {
        clearTimeout(t);
        room?.listeners.delete(cb);
      };
    },
    [topic],
  );
  const snap = useSyncExternalStore(
    subscribe,
    () => (topic ? (rooms.get(topic)?.snap ?? OFF) : OFF),
    () => OFF,
  );

  const send = useCallback(
    <P>(type: string, payload: P) => {
      const room = topic ? rooms.get(topic) : undefined;
      const ch = room?.ch;
      if (!ch || !room) return;
      const msg: LiveMsg<P> = {
        type,
        from: room.me.deviceId,
        t: Date.now(),
        payload,
      };
      ch.send({ type: "broadcast", event: LIVE_EVENT, payload: msg }).catch(
        () => {},
      );
    },
    [topic],
  );

  return { ...snap, send };
}
