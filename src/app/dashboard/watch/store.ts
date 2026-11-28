"use client";
// Which patients the nurse is watching side by side (the "Ruang pantau"), kept in this browser.
// Max 4: each watched patient keeps one live channel open, and a person cannot follow more than
// a few moving streams at once (ASSUMPTION, check in the nurse interviews).
import { useSyncExternalStore } from "react";

export const MAX_WATCH = 4;
export interface Watched {
  id: string;
  name: string;
  min: boolean;
}
interface WatchState {
  list: Watched[];
  room: boolean;
}

const KEY = "rehat.watch";
let state: WatchState = { list: [], room: false };
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = JSON.parse(
      localStorage.getItem(KEY) ?? "null",
    ) as WatchState | null;
    if (raw && Array.isArray(raw.list))
      state = { list: raw.list.slice(0, MAX_WATCH), room: false };
  } catch {}
}
function commit(next: WatchState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify({ list: next.list }));
  } catch {}
  for (const l of listeners) l();
}

export const watch = {
  add(id: string, name: string) {
    load();
    if (state.list.some((w) => w.id === id)) {
      commit({
        ...state,
        list: state.list.map((w) => (w.id === id ? { ...w, min: false } : w)),
        room: true,
      });
      return true;
    }
    if (state.list.length >= MAX_WATCH) return false;
    commit({ list: [...state.list, { id, name, min: false }], room: true });
    return true;
  },
  remove(id: string) {
    const list = state.list.filter((w) => w.id !== id);
    commit({ list, room: state.room && list.some((w) => !w.min) });
  },
  minimize(id: string, min = true) {
    const list = state.list.map((w) => (w.id === id ? { ...w, min } : w));
    commit({ list, room: min ? state.room && list.some((w) => !w.min) : true });
  },
  /** Move a tile onto another tile's place (drag to rearrange the split). */
  swap(a: string, b: string) {
    const i = state.list.findIndex((w) => w.id === a);
    const j = state.list.findIndex((w) => w.id === b);
    if (i < 0 || j < 0 || i === j) return;
    const list = [...state.list];
    [list[i], list[j]] = [list[j], list[i]];
    commit({ ...state, list });
  },
  setRoom(room: boolean) {
    commit({
      list: room ? state.list.map((w) => ({ ...w, min: false })) : state.list,
      room,
    });
  },
  /** Keep names fresh and drop patients that are no longer on the nurse's list. */
  sync(rows: { id: string; displayName: string }[]) {
    load();
    const by = new Map(rows.map((r) => [r.id, r.displayName]));
    const list = state.list
      .filter((w) => by.has(w.id))
      .map((w) => ({ ...w, name: by.get(w.id) ?? w.name }));
    if (JSON.stringify(list) !== JSON.stringify(state.list))
      commit({ ...state, list });
  },
};

const EMPTY: WatchState = { list: [], room: false };
export function useWatch(): WatchState {
  return useSyncExternalStore(
    (cb) => {
      load();
      listeners.add(cb);
      cb();
      return () => listeners.delete(cb);
    },
    () => (loaded ? state : EMPTY),
    () => EMPTY,
  );
}
