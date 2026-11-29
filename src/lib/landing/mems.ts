// Background physics: a grid of virtual MEMS accelerometers.
//
// Model (Yazdi, Ayazi & Najafi, "Micromachined inertial sensors", Proc. IEEE 86(8):1640–1659,
// 1998, doi:10.1109/5.704269): an accelerometer is a proof mass on a spring with damping. When
// the frame accelerates by a, the mass lags behind; its displacement x relative to the frame obeys
//
//     ẍ + 2ζω₀ẋ + ω₀²x = −a          (second-order mass–spring–damper)
//
// and at rest x = −a/ω₀², so the sensor's reading ω₀²·(−x) equals the frame acceleration.
// A phone's accelerationIncludingGravity adds gravity to that: what each needle draws is
// f = g_up − ω₀²x  (the specific force the chip would report), pointing "up" when nothing moves.
//
// Honest simplifications, all on purpose and stated on the page:
// - Time is slowed down: real MEMS accelerometers resonate at kHz. We use f₀ ≈ 1.6 Hz so the
//   lag and settling are visible to the eye. The equation is the same; only ω₀ changes.
// - ζ = 1/√2: the maximally-flat (Butterworth) second-order response, a common design target
//   for a flat accelerometer passband. It overshoots ~4% and settles without ringing on.
// - The pointer is not physics: we turn its acceleration into a local input a(p) that fades with
//   distance (Gaussian), so the field reacts where you touch. Scrolling adds a uniform input.
// - Cells are independent (real sensors do not couple), integrated with semi-implicit Euler at a
//   fixed sub-step, which is stable for this stiffness at the step size used.

export const MEMS_F0_HZ = 1.6;
export const MEMS_ZETA = Math.SQRT1_2;
const W0 = 2 * Math.PI * MEMS_F0_HZ;
const SUBSTEP = 1 / 240; // s

export interface MemsField {
  cols: number;
  rows: number;
  spacing: number;
  /** x, y, vx, vy per cell, in "m" of a virtual proof mass (scaled for display). */
  state: Float32Array;
}

export function createField(
  width: number,
  height: number,
  spacing: number,
): MemsField {
  const cols = Math.max(1, Math.ceil(width / spacing) + 1);
  const rows = Math.max(1, Math.ceil(height / spacing) + 1);
  return { cols, rows, spacing, state: new Float32Array(cols * rows * 4) };
}

export interface MemsInput {
  /** Uniform frame acceleration (m/s², screen axes: +x right, +y down). */
  ax: number;
  ay: number;
  /** Local pointer input: position (px), acceleration (m/s²) and radius (px). */
  px: number;
  py: number;
  pax: number;
  pay: number;
  radius: number;
}

/** Advances every cell by dt seconds. Returns the largest |reading − g| (for idle detection). */
export function stepField(f: MemsField, inp: MemsInput, dt: number): number {
  const { cols, rows, spacing, state } = f;
  const steps = Math.min(8, Math.max(1, Math.round(dt / SUBSTEP)));
  const h = dt / steps;
  const k = W0 * W0;
  const c = 2 * MEMS_ZETA * W0;
  const inv2r2 = 1 / (2 * inp.radius * inp.radius);
  let maxDev = 0;
  for (let r = 0; r < rows; r++) {
    for (let q = 0; q < cols; q++) {
      const i = (r * cols + q) * 4;
      const dx = q * spacing - inp.px;
      const dy = r * spacing - inp.py;
      const w = Math.exp(-(dx * dx + dy * dy) * inv2r2);
      const ax = inp.ax + inp.pax * w;
      const ay = inp.ay + inp.pay * w;
      let x = state[i];
      let y = state[i + 1];
      let vx = state[i + 2];
      let vy = state[i + 3];
      for (let s = 0; s < steps; s++) {
        vx += (-ax - c * vx - k * x) * h;
        vy += (-ay - c * vy - k * y) * h;
        x += vx * h;
        y += vy * h;
      }
      state[i] = x;
      state[i + 1] = y;
      state[i + 2] = vx;
      state[i + 3] = vy;
      const dev = Math.abs(k * x) + Math.abs(k * y);
      if (dev > maxDev) maxDev = dev;
    }
  }
  return maxDev;
}

/** The reading a cell would report, as a vector in screen axes (m/s²): f = g_up − ω₀²x. */
export function readingAt(f: MemsField, q: number, r: number, g = 9.81) {
  const i = (r * f.cols + q) * 4;
  const k = W0 * W0;
  return { fx: -k * f.state[i], fy: -g - k * f.state[i + 1] };
}
