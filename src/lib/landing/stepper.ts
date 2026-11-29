// Pure state machine for interactive landing-page walkthroughs (Hero 3-step card and
// "Putar alur" 3-step flow). Kept free of React/timers so transitions and reduced-motion
// invariants are directly unit-testable.

export interface StepperState {
  readonly index: number;
  readonly count: number;
  readonly playing: boolean;
  readonly loop: boolean;
}

export interface StepperOptions {
  autoPlay?: boolean;
  reducedMotion?: boolean;
  loop?: boolean;
}

export function createStepper(
  count: number,
  opts: StepperOptions = {},
): StepperState {
  const safeCount = Math.max(1, Math.floor(count));
  const reduced = opts.reducedMotion === true;
  const autoPlay = opts.autoPlay !== false;
  return {
    index: 0,
    count: safeCount,
    playing: autoPlay && !reduced && safeCount > 1,
    loop: opts.loop === true,
  };
}

/** Advances one step when playing; pauses at the final step unless `loop` is enabled. */
export function stepNext(state: StepperState): StepperState {
  if (!state.playing || state.count <= 1) return state;
  const next = state.index + 1;
  if (next < state.count) return { ...state, index: next };
  if (state.loop) return { ...state, index: 0 };
  return { ...state, playing: false };
}

/** Manual selection pauses auto-play so the reader can inspect the step uninterrupted. */
export function stepSelect(state: StepperState, index: number): StepperState {
  const clamped = Math.max(0, Math.min(state.count - 1, Math.floor(index)));
  return { ...state, index: clamped, playing: false };
}

/** Replays from step 0; stays static if the user prefers reduced motion. */
export function stepReplay(
  state: StepperState,
  opts: { reducedMotion?: boolean } = {},
): StepperState {
  return {
    ...state,
    index: 0,
    playing: !opts.reducedMotion && state.count > 1,
  };
}

export function stepSyncMotion(
  state: StepperState,
  reducedMotion: boolean,
): StepperState {
  if (!reducedMotion || !state.playing) return state;
  return { ...state, playing: false };
}
