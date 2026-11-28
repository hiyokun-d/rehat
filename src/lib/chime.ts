// A short attention chime made with Web Audio (no audio file to download). Used when the nurse
// presses "Bunyikan HP". Browsers only allow sound after the user has tapped the page once; the
// phone app is always tapped before a session (start button), so in practice it plays. If the
// AudioContext is blocked, it fails silently and the vibration + voice still happen.
let ctx: AudioContext | null = null;

export function playChime(times = 2): void {
  try {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return;
    ctx ??= new AC();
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
