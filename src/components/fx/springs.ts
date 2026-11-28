// One motion vocabulary for the whole app, so every surface moves the same way.
// Rule (ui-conventions + AGENTS.md): motion explains a change and never delays or hides a safety
// message. Effects that break things apart (shatter, burst) are for things going AWAY or a
// finished action; glitch is only for branding / connection state, never on clinical numbers.
export const spring = { type: "spring", stiffness: 380, damping: 30 } as const;
export const soft = { type: "spring", stiffness: 160, damping: 22 } as const;
/** Shape changes: a little weight and overshoot so the morph reads as one object stretching. */
export const morph = {
  type: "spring",
  stiffness: 210,
  damping: 21,
  mass: 0.9,
} as const;
export const fade = { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] } as const;
/** Expo-out: fast start, long soft landing. The "cinematic" curve for blur/shadow settles. */
export const cine = [0.16, 1, 0.3, 1] as const;

// Shadows: resting on the page vs lifted toward the viewer while something moves.
export const SHADOW_REST =
  "0 1px 2px rgba(20,32,29,0.05), 0 8px 24px -12px rgba(20,32,29,0.18)";
export const SHADOW_LIFT =
  "0 2px 6px rgba(20,32,29,0.08), 0 36px 70px -24px rgba(20,32,29,0.45)";
export const glow = (rgb: string) =>
  `0 0 0 6px rgba(${rgb},0.16), 0 22px 44px -14px rgba(${rgb},0.65)`;
