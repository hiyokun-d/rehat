// supabase-js returns the EXISTING channel when one with the same topic is still around
// (RealtimeClient.channel dedupes by topic). The /care room lingers ~1.5 s after leaving, so
// /phone opening the same patient right away got an already-subscribed channel, and adding
// listeners to it throws ("cannot add presence callbacks ... after subscribe()"), which crashed
// the page into the 500 screen. Fix: remove any leftover channel with this topic first, then
// create a fresh one. Only one live channel per patient topic exists per tab at a time, so this
// never evicts something still in use (the evicted owner reconnects on CLOSED if it needs to).
import type {
  RealtimeChannel,
  RealtimeChannelOptions,
  SupabaseClient,
} from "@supabase/supabase-js";

export async function freshChannel(
  supabase: SupabaseClient,
  topic: string,
  opts: RealtimeChannelOptions,
): Promise<RealtimeChannel> {
  const full = `realtime:${topic}`;
  for (const old of supabase.getChannels())
    if (old.topic === full) await supabase.removeChannel(old).catch(() => {});
  return supabase.channel(topic, opts);
}
