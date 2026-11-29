// Contract between the sensor explainer section and whichever scene draws it (3D WebGL or the
// 2D SVG fallback). The section owns the one animation loop and calls render() each frame;
// a scene only draws and reports where its labelled points are, in container pixels, so the
// callout boxes and leader lines work the same on top of either scene.
import type { DemoExercise } from "@/lib/landing/sim";

export interface Drive {
  exercise: DemoExercise;
  thetaDeg: number; // true segment angle from the start pose
  omegaDegS: number; // its rate (signed)
  stage: number; // 0..5, see SENSOR_STAGES
  yawDeg: number; // user orbit (3D only)
}

export type AnchorKey =
  | "phone"
  | "g"
  | "g0"
  | "arc"
  | "gyro"
  | "ax"
  | "ay"
  | "az";
export type Anchors = Partial<Record<AnchorKey, { x: number; y: number }>>;

export interface SceneHandle {
  render(d: Drive): Anchors;
}

/** Which stage first shows each element (a stage shows everything from earlier stages). */
export const SHOW_FROM = {
  axes: 0,
  g: 1,
  g0: 2,
  arc: 3,
  gyro: 4,
} as const;
