// A short attention chime made with Web Audio (no audio file to download). Used when the nurse
// presses "Bunyikan HP". Browsers only allow sound after the user has tapped the page once, so the
// phone page calls unlockAudioOnFirstTap(). If sound is still blocked, the phone also shows a
// full-screen flash (PingFlash), so a ping is never invisible.
let ctx: AudioContext | null = null;

function audioCtx(): AudioContext | null {
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AC) return null;
  ctx ??= new AC();
  return ctx;
}

/**
 * Browsers (iOS Safari, Chrome on Android) keep an AudioContext muted until it is created or
 * resumed INSIDE a tap. A nurse's ping arrives over the network, never inside a tap, so without
 * this the first chime is silently dropped. Call once on the phone page: the first tap anywhere
 * unlocks sound (and speech on iOS) for the rest of the visit.
 */
export function unlockAudioOnFirstTap(): () => void {
  const unlock = () => {
    try {
      const c = audioCtx();
      if (c) {
        void Promise.resolve(c.resume())
          .then(() => {
            if (c.state === "running") off();
          })
          .catch(() => {});
        // A one-sample silent buffer makes iOS treat the context as started by the user.
        const b = c.createBuffer(1, 1, 22050);
        const src = c.createBufferSource();
        src.buffer = b;
        src.connect(c.destination);
        src.start(0);
      }
      // iOS also needs speech started once from a tap.
      if ("speechSynthesis" in window) {
        const u = new SpeechSynthesisUtterance(" ");
        u.volume = 0;
        window.speechSynthesis.speak(u);
      }
    } catch {}
    if (ctx?.state === "running") off();
  };
  const off = () => {
    window.removeEventListener("pointerdown", unlock, true);
    window.removeEventListener("keydown", unlock, true);
  };
  window.addEventListener("pointerdown", unlock, true);
  window.addEventListener("keydown", unlock, true);
  return off;
}

/** True when sound can play right now (the page was tapped since it opened). */
export const audioReady = () => ctx?.state === "running";

export function playChime(times = 2): void {
  try {
    const ctx = audioCtx();
    if (!ctx) return;
    void ctx.resume();
    const t0 = ctx.currentTime;
    for (let i = 0; i < times; i++) {
      for (const [f, dt] of [
        [880, 0],
        [1320, 0.18],
      ] as const) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        const t = t0 + i * 0.6 + dt;
        o.type = "sine";
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g).connect(ctx.destination);
        o.start(t);
        o.stop(t + 0.4);
      }
    }
  } catch {
    // no sound available; vibration and voice still run
  }
}
