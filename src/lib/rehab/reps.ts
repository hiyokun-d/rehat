// A rep = go above `upDeg`, then come back below `downDeg`. Two thresholds (hysteresis)
// so noise around a single line cannot count one movement twice.
export interface RepConfig {
  upDeg: number;
  downDeg: number;
}

const DEFAULT_UP_DEG = 30;
const DEFAULT_DOWN_DEG = 10;

/**
 * Derive rep thresholds from the therapist's maxAngleDeg so low-ROM patients (<= 49 deg)
 * still register reps while normal limits (>= 50 deg) keep the 30/10 deg defaults.
 */
export function repThresholdsFor(maxAngleDeg: number): RepConfig {
  if (!Number.isFinite(maxAngleDeg) || maxAngleDeg >= 50) {
    return { upDeg: DEFAULT_UP_DEG, downDeg: DEFAULT_DOWN_DEG };
  }
  const upDeg = Math.min(
    DEFAULT_UP_DEG,
    Math.max(8, Math.round(maxAngleDeg * 0.6)),
  );
  const downDeg = Math.min(
    DEFAULT_DOWN_DEG,
    Math.max(3, Math.round(upDeg * 0.35)),
  );
  return { upDeg, downDeg };
}

export class RepCounter {
  count = 0;
  private up = false;

  cfg: RepConfig;

  constructor(cfg: RepConfig) {
    this.cfg = cfg;
  }

  /** Returns true on the sample that completes a rep. */
  update(angleDeg: number): boolean {
    if (!this.up && angleDeg >= this.cfg.upDeg) this.up = true;
    else if (this.up && angleDeg <= this.cfg.downDeg) {
      this.up = false;
      this.count++;
      return true;
    }
    return false;
  }
}
