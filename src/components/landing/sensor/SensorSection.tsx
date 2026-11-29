"use client";
// "How the phone measures": a pinned, scroll-driven explainer in six stages. Scroll position
// picks the stage and, in stage 4, lifts the arm; later stages swing it so the gyro has
// something to show. One animation loop (here) drives the scene, the callout boxes with their
// leader lines, and the readout strip. Nothing re-renders per frame: values go straight to the
// DOM through refs, so this stays smooth on weak phones.
//
// The readout is not faked: each frame we turn the drawn angle into the reading a phone strapped
// that way would report (phoneReadingFor) and feed it to the real TiltFilter from
// src/lib/rehab/angle.ts, starting from a gravity calibration at θ = 0.
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import {
  type ComponentType,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Slider } from "@/components/ui/Slider";
import { Tabs } from "@/components/ui/Tabs";
import { cn } from "@/lib/cn";
import { EXERCISES, SENSOR_STAGES } from "@/lib/landing/content";
import { type DemoExercise, minJerk, phoneReadingFor } from "@/lib/landing/sim";
import { TiltFilter } from "@/lib/rehab/angle";
import { unit } from "@/lib/rehab/vec";
import { Em, Eyebrow, Heading } from "../primitives";
import { useTier } from "../useCapability";
import Scene2D from "./Scene2D";
import type { AnchorKey, Anchors, Drive, SceneHandle } from "./types";

const N = SENSOR_STAGES.length;

type Callout = {
  id: string;
  anchor: AnchorKey;
  from: number;
  to: number;
  title: string;
  live?: "g" | "calib" | "theta" | "omega" | "fused";
};
const CALLOUTS: Callout[] = [
  {
    id: "phone",
    anchor: "phone",
    from: 0,
    to: 0,
    title: "HP diikat strap, layar keluar",
  },
  { id: "g", anchor: "g", from: 1, to: 1, title: "g, gravitasi", live: "g" },
  {
    id: "g0",
    anchor: "g0",
    from: 2,
    to: 2,
    title: "g₀ disimpan",
    live: "calib",
  },
  {
    id: "arc",
    anchor: "arc",
    from: 3,
    to: 5,
    title: "θ dari posisi awal",
    live: "theta",
  },
  {
    id: "gyro",
    anchor: "gyro",
    from: 4,
    to: 4,
    title: "ω dari giroskop",
    live: "omega",
  },
  {
    id: "fused",
    anchor: "phone",
    from: 5,
    to: 5,
    title: "θ hasil filter",
    live: "fused",
  },
];

type Scene3DType = ComponentType<{
  handleRef: React.RefObject<SceneHandle | null>;
  onFail: () => void;
}>;

export function SensorSection() {
  const wrap = useRef<HTMLElement>(null);
  const stageBox = useRef<HTMLDivElement>(null);
  const h2d = useRef<SceneHandle | null>(null);
  const h3d = useRef<SceneHandle | null>(null);
  const overlay = useRef<SVGSVGElement>(null);
  const boxes = useRef<Record<string, HTMLDivElement | null>>({});
  const lives = useRef<Record<string, HTMLSpanElement | null>>({});
  const tags = useRef<Record<string, HTMLSpanElement | null>>({});
  const read = useRef<Record<string, HTMLSpanElement | null>>({});

  const [stage, setStage] = useState(0);
  const [exercise, setExercise] = useState<DemoExercise>("shoulder-flexion");
  const [manual, setManual] = useState<number | null>(null);
  const tier = useTier();
  const [S3, setS3] = useState<Scene3DType | null>(null);
  const [use3d, setUse3d] = useState(false);
  const onFail = useCallback(() => {
    setUse3d(false);
    setS3(null);
  }, []);

  const { scrollYProgress } = useScroll({
    target: wrap,
    offset: ["start start", "end end"],
  });
  const live = useRef({ stage: 0, u: 0, exercise, manual, yaw: 0 });
  useEffect(() => {
    live.current.exercise = exercise;
    live.current.manual = manual;
  }, [exercise, manual]);
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const f = Math.min(N - 0.001, Math.max(0, p * N));
    live.current.stage = Math.floor(f);
    live.current.u = f - Math.floor(f);
    if (Math.floor(f) !== stage) {
      setStage(Math.floor(f));
      if (Math.floor(f) < 3) setManual(null);
    }
  });

  // Fetch the 3D bundle only on capable devices with a decent connection, only when the
  // section is near, and give up after 10 s (the SVG scene simply stays).
  useEffect(() => {
    if (tier !== "full" || S3) return;
    const el = wrap.current;
    if (!el) return;
    let alive = true;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const timer = setTimeout(() => {
          alive = false;
        }, 10_000);
        import("./Scene3D")
          .then((m) => {
            if (!alive) return;
            setS3(() => m.default);
            setUse3d(true);
          })
          .catch(() => {})
          .finally(() => clearTimeout(timer));
      },
      { rootMargin: "800px 0px" },
    );
    io.observe(el);
    return () => {
      alive = false;
      io.disconnect();
    };
  }, [tier, S3]);

  // The one loop: drive -> scene.render -> anchors -> callouts + readouts.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let raf = 0;
    let prevT = 0;
    let prevTheta = 0;
    let omega = 0;
    let filterEx: DemoExercise | null = null;
    let filter: TiltFilter | null = null;
    let fused = 0;
    let lastText = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const L = live.current;
      const dt = prevT ? Math.min(0.1, (now - prevT) / 1000) : 1 / 60;
      prevT = now;

      // Angle per stage: still until calibrated, scroll lifts it in stage 3, then it swings.
      let theta = 0;
      if (L.manual !== null) theta = L.manual;
      else if (L.stage === 3) theta = 85 * minJerk(L.u).s;
      else if (L.stage >= 4)
        theta = 50 + 38 * Math.sin((now / 1000) * ((2 * Math.PI) / 2.8));
      const w = (theta - prevTheta) / dt;
      omega = 0.7 * omega + 0.3 * w;
      prevTheta = theta;

      if (filterEx !== L.exercise) {
        filterEx = L.exercise;
        const r0 = phoneReadingFor(L.exercise, 0, 0);
        filter = new TiltFilter(unit({ x: r0.ax, y: r0.ay, z: r0.az }));
      }
      // The gyro gets the true rate of this frame. Smoothing is for display only: a lagged
      // rate would disagree with gravity and teach the filter the wrong gyro sign.
      const rd = phoneReadingFor(L.exercise, theta, w);
      const noise = () => (Math.random() - 0.5) * 0.08;
      const out = filter?.update({
        t: now,
        ax: rd.ax + noise(),
        ay: rd.ay + noise(),
        az: noise(),
        gx: noise(),
        gy: noise(),
        gz: rd.gz + noise() * 4,
      });
      fused = out?.angleDeg ?? 0;

      const d: Drive = {
        exercise: L.exercise,
        thetaDeg: theta,
        omegaDegS: omega,
        stage: L.stage,
        yawDeg: L.yaw,
      };
      const scene = h3d.current ?? h2d.current;
      const anchors: Anchors = scene?.render(d) ?? {};
      placeCallouts(anchors, L.stage);

      // Text at ~12 fps is plenty for reading and cheap.
      if (now - lastText > 80) {
        lastText = now;
        const t = (k: string, v: string) => {
          const n = read.current[k];
          if (n) n.textContent = v;
          const m = lives.current[k];
          if (m) m.textContent = v;
        };
        t("ax", rd.ax.toFixed(2));
        t("ay", rd.ay.toFixed(2));
        t("az", "0.00");
        t("gz", rd.gz.toFixed(0));
        t("theta", `${theta.toFixed(0)}°`);
        t("fused", `${fused.toFixed(1)}°`);
        t("omega", `${Math.abs(omega).toFixed(0)}°/s`);
        t("g", "9,81 m/s² ↓");
        t(
          "calib",
          L.stage === 2
            ? `${Math.min(3, L.u * 3.6).toFixed(1)} / 3,0 s`
            : "3,0 / 3,0 s",
        );
        t(
          "sign",
          filter?.gyroSign ? (filter.gyroSign > 0 ? "+1" : "−1") : "belajar…",
        );
      }
    };

    const placeCallouts = (a: Anchors, st: number) => {
      const box = stageBox.current;
      const svg = overlay.current;
      if (!box || !svg) return;
      const W = box.clientWidth;
      const H = box.clientHeight;
      const compact = W < 560;
      let path = "";
      let dots = "";
      for (const c of CALLOUTS) {
        const el = boxes.current[c.id];
        const p = a[c.anchor];
        const on = st >= c.from && st <= c.to && !!p;
        if (!el) continue;
        el.style.opacity = on ? "1" : "0";
        if (!on || !p) continue;
        const bw = el.offsetWidth;
        const bh = el.offsetHeight;
        const right = p.x < W * 0.55;
        const gap = compact ? 22 : 48;
        let x = right ? p.x + gap : p.x - gap - bw;
        let y = p.y - bh - (compact ? 18 : 28);
        x = Math.max(8, Math.min(W - bw - 8, x));
        y = Math.max(8, Math.min(H - bh - 8, y));
        el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        // Leader line: from the anchor, diagonal to the box's near bottom corner.
        const ex = right ? x : x + bw;
        const ey = y + bh;
        path += `M${p.x},${p.y} L${ex},${ey} `;
        dots += `M${p.x - 3.5},${p.y} a3.5,3.5 0 1,0 7,0 a3.5,3.5 0 1,0 -7,0 `;
      }
      svg.querySelector("[data-l]")?.setAttribute("d", path);
      svg.querySelector("[data-d]")?.setAttribute("d", dots);
      for (const k of ["ax", "ay", "az"] as const) {
        const tg = tags.current[k];
        const p = a[k];
        if (!tg) continue;
        tg.style.opacity = p ? "1" : "0";
        if (p)
          tg.style.transform = `translate3d(${p.x + 4}px, ${p.y - 18}px, 0)`;
      }
    };

    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      prevT = 0;
      if (e.isIntersecting) raf = requestAnimationFrame(loop);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  // Horizontal drag orbits the 3D camera; vertical stays page scroll (touch-action: pan-y).
  const drag = useRef<number | null>(null);
  const goTo = (i: number) => {
    const el = wrap.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + ((i + 0.5) / N) * span, behavior: "smooth" });
  };
  const ex = EXERCISES.find((e) => e.id === exercise) ?? EXERCISES[0];

  return (
    <section
      id="sensor"
      ref={wrap}
      className="relative scroll-mt-0"
      style={{ height: `${N * 85 + 100}vh` }}
    >
      <div className="sticky top-0 flex h-dvh flex-col overflow-hidden px-4 pt-16 pb-3 sm:px-6 sm:pt-20 lg:pb-8">
        <div className="mx-auto grid h-full w-full max-w-6xl min-h-0 grid-rows-[auto_1fr_auto] gap-3 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:grid-rows-[1fr] lg:gap-10">
          {/* Stage text: full list on desktop, only the active stage on phones. */}
          <div className="flex min-h-0 flex-col lg:justify-center">
            <Eyebrow n="02">Cara HP mengukur</Eyebrow>
            <Heading className="mt-3 hidden lg:block lg:!text-4xl [@media(max-height:760px)]:!hidden">
              Sudut lengan dari <Em>arah gravitasi</Em>.
            </Heading>
            <ol className="mt-3 space-y-1 lg:mt-8">
              {SENSOR_STAGES.map((s, i) => {
                const on = i === stage;
                return (
                  <li key={s.id} className={cn(!on && "hidden lg:block")}>
                    <button
                      type="button"
                      onClick={() => goTo(i)}
                      aria-current={on ? "step" : undefined}
                      className={cn(
                        "w-full rounded-2xl text-left transition-colors lg:px-4 lg:py-2.5",
                        on
                          ? "lg:bg-surface lg:shadow-(--shadow-card)"
                          : "opacity-45 hover:opacity-80",
                      )}
                    >
                      <div className="flex items-baseline gap-3">
                        <span className="font-mono text-xs tabular-nums text-primary">
                          0{i + 1}
                        </span>
                        <span className="font-display text-lg font-semibold leading-snug sm:text-xl">
                          {s.title}
                        </span>
                      </div>
                      {on && (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="mt-1.5 lg:pl-7"
                        >
                          <p className="text-sm leading-relaxed text-muted sm:text-base">
                            {s.body}
                          </p>
                          <div className="mt-2 inline-block rounded-lg bg-ink px-2.5 py-1 font-mono text-xs text-primary-soft sm:text-sm">
                            {s.eq}
                          </div>
                        </motion.div>
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
            <div className="mt-2 flex gap-1.5 lg:hidden" aria-hidden>
              {SENSOR_STAGES.map((s, i) => (
                <span
                  key={s.id}
                  className={cn(
                    "h-1 flex-1 rounded-full",
                    i <= stage ? "bg-primary" : "bg-border",
                  )}
                />
              ))}
            </div>
          </div>

          {/* Scene + callouts */}
          <div className="relative min-h-0 overflow-hidden rounded-[1.6rem] border border-border bg-surface/80">
            <div
              ref={stageBox}
              className="absolute inset-0 touch-pan-y"
              onPointerDown={(e) => {
                drag.current = e.clientX;
              }}
              onPointerMove={(e) => {
                if (drag.current === null || !use3d) return;
                live.current.yaw = Math.max(
                  -70,
                  Math.min(
                    70,
                    live.current.yaw + (e.clientX - drag.current) * 0.35,
                  ),
                );
                drag.current = e.clientX;
              }}
              onPointerUp={() => {
                drag.current = null;
              }}
              onPointerLeave={() => {
                drag.current = null;
              }}
            >
              <div className={cn("absolute inset-0", use3d && "invisible")}>
                <Scene2D handleRef={h2d} />
              </div>
              {S3 && use3d && <S3 handleRef={h3d} onFail={onFail} />}

              <svg
                ref={overlay}
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
              >
                <path
                  data-l=""
                  fill="none"
                  stroke="var(--color-ink)"
                  strokeWidth="1"
                />
                <path data-d="" fill="var(--color-accent)" />
              </svg>
              {(["ax", "ay", "az"] as const).map((k, i) => (
                <span
                  key={k}
                  ref={(n) => {
                    tags.current[k] = n;
                  }}
                  className="pointer-events-none absolute top-0 left-0 font-mono text-xs font-semibold"
                  style={{ color: ["#eb6834", "#2a78d6", "#1baf7a"][i] }}
                >
                  {k[1]}
                </span>
              ))}
              {CALLOUTS.map((c) => (
                <div
                  key={c.id}
                  ref={(n) => {
                    boxes.current[c.id] = n;
                  }}
                  className="pointer-events-none absolute top-0 left-0 max-w-[11rem] rounded-xl border border-ink/80 bg-surface px-2.5 py-1.5 opacity-0 shadow-sm transition-opacity duration-300 sm:max-w-[14rem] sm:px-3 sm:py-2"
                >
                  <div className="text-xs font-semibold leading-tight sm:text-sm">
                    {c.title}
                  </div>
                  {c.live ? (
                    <span
                      ref={(n) => {
                        lives.current[c.live as string] = n;
                      }}
                      className="font-mono text-sm tabular-nums text-primary sm:text-base"
                    />
                  ) : (
                    <div className="mt-0.5 text-[0.7rem] leading-snug text-muted sm:text-xs">
                      {ex.placement}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-2.5 sm:p-3">
              <div className="pointer-events-auto scale-90 origin-top-left sm:scale-100">
                <Tabs
                  items={EXERCISES.map((e) => ({ id: e.id, label: e.label }))}
                  value={exercise}
                  onChange={(v) => setExercise(v)}
                />
              </div>
              <span className="rounded-full bg-surface/90 px-2.5 py-1 font-mono text-[0.65rem] text-muted">
                {use3d ? "3D · geser untuk memutar" : "2D · hemat data"}
              </span>
            </div>

            {stage >= 3 && (
              <div className="absolute inset-x-3 bottom-3 rounded-2xl border border-border bg-surface/95 px-3 py-2 sm:inset-x-auto sm:right-3 sm:w-72">
                <Slider
                  label="Coba gerakkan lengan"
                  value={Math.round(manual ?? prevThetaFor(stage))}
                  min={0}
                  max={130}
                  unit="°"
                  onChange={setManual}
                />
              </div>
            )}
          </div>

          {/* Readout strip: the numbers a phone in this pose reports, and what our filter makes of them. */}
          <div className="grid grid-cols-4 gap-x-3 gap-y-1 rounded-2xl border border-ink-line bg-ink px-3 py-2 text-primary-fg sm:grid-cols-7 lg:col-span-2 lg:px-5">
            {[
              ["aₓ", "ax", "m/s²"],
              ["a_y", "ay", "m/s²"],
              ["a_z", "az", "m/s²", "hidden sm:block"],
              ["ω_z", "gz", "°/s"],
              ["θ gerak", "theta", "", "hidden sm:block"],
              ["θ filter", "fused", ""],
              ["tanda ω", "sign", "", "hidden sm:block"],
            ].map(([l, k, u, cls]) => (
              <div key={k} className={cls}>
                <div className="font-mono text-[0.6rem] uppercase tracking-[0.1em] text-white/50">
                  {l}
                </div>
                <div className="font-mono text-sm tabular-nums sm:text-base">
                  <span
                    ref={(n) => {
                      read.current[k] = n;
                    }}
                  >
                    --
                  </span>
                  {u && (
                    <span className="ml-0.5 text-[0.65rem] text-white/50">
                      {u}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="mx-auto mt-1.5 hidden w-full max-w-6xl font-mono text-[0.65rem] text-muted lg:block">
          {ex.note} Data sintetis dari pose yang digambar, diproses TiltFilter
          yang sama dengan aplikasi.
        </p>
      </div>
    </section>
  );
}

/** Slider starting point when the reader grabs it: roughly where the animation was. */
function prevThetaFor(stage: number) {
  return stage === 3 ? 60 : 50;
}
