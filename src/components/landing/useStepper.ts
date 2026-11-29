"use client";
import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import {
  createStepper,
  type StepperOptions,
  stepNext,
  stepReplay,
  stepSelect,
  stepSyncMotion,
} from "@/lib/landing/stepper";

export function useStepper(
  count: number,
  intervalMs = 3400,
  opts: Omit<StepperOptions, "reducedMotion"> = {},
) {
  const reduced = useReducedMotion() === true;
  const [state, setState] = useState(() =>
    createStepper(count, { ...opts, reducedMotion: reduced }),
  );

  useEffect(() => {
    setState((s) => stepSyncMotion(s, reduced));
  }, [reduced]);

  useEffect(() => {
    if (!state.playing) return;
    const id = setInterval(() => setState((s) => stepNext(s)), intervalMs);
    return () => clearInterval(id);
  }, [state.playing, intervalMs]);

  const select = useCallback(
    (index: number) => setState((s) => stepSelect(s, index)),
    [],
  );
  const replay = useCallback(
    () => setState((s) => stepReplay(s, { reducedMotion: reduced })),
    [reduced],
  );

  return { state, select, replay, reduced };
}
