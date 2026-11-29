"use client";
// SVG fallback for the sensor explainer: same stages, same vectors, drawn as a side view.
// Shown on weak phones, slow networks, reduced motion, and while the 3D bundle is loading,
// so the reader is never looking at an empty box. Updates attributes directly (no re-render).
// Side view: world z -> screen x, world y -> screen −y, 100 px per unit. We look at the phone's
// screen face-on, so phone x and y lie in the drawing plane and phone z points at the reader (⊙).
import { useEffect, useRef } from "react";
import type { Anchors, Drive, SceneHandle } from "./types";
import { SHOW_FROM } from "./types";

const VB = {
  "shoulder-flexion": {
    x: -110,
    y: -140,
    w: 330,
    h: 330,
    pivot: { x: 0, y: 0 },
    phoneAt: { x: 0, y: 45 },
    rest: 90,
  },
  "elbow-flexion": {
    x: -150,
    y: -150,
    w: 340,
    h: 290,
    pivot: { x: 0, y: 0 },
    phoneAt: { x: 40, y: 0 },
    rest: 0,
  },
} as const;

const rot = (p: { x: number; y: number }, deg: number) => {
  // SVG rotate(−θ): counter-clockwise on screen by θ.
  const a = (-deg * Math.PI) / 180;
  return {
    x: p.x * Math.cos(a) - p.y * Math.sin(a),
    y: p.x * Math.sin(a) + p.y * Math.cos(a),
  };
};

export default function Scene2D({
  handleRef,
}: {
  handleRef: React.RefObject<SceneHandle | null>;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const r = useRef<Record<string, SVGElement | null>>({});
  const set = (k: string) => (el: SVGElement | null) => {
    r.current[k] = el;
  };

  useEffect(() => {
    handleRef.current = {
      render(d: Drive): Anchors {
        const svg = svgRef.current;
        if (!svg) return {};
        const vb = VB[d.exercise];
        svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
        const e = r.current;
        const shoulder = d.exercise === "shoulder-flexion";
        for (const k of ["fig-s", "fig-e"])
          e[k]?.setAttribute(
            "display",
            (k === "fig-s") === shoulder ? "inline" : "none",
          );
        const piv = e[shoulder ? "piv-s" : "piv-e"];
        piv?.setAttribute("transform", `rotate(${-d.thetaDeg})`);

        const phone = rot(vb.phoneAt, d.thetaDeg);
        const show = (k: string, on: boolean) =>
          e[k]?.setAttribute("opacity", on ? "1" : "0");
        show("g", d.stage >= SHOW_FROM.g);
        show("arc", d.stage >= SHOW_FROM.arc && d.thetaDeg > 1);
        e.g?.setAttribute("transform", `translate(${phone.x} ${phone.y})`);

        // g0 in the phone frame = the segment's "down" at calibration, rotating with the phone.
        const g0dir = rot({ x: 0, y: 1 }, d.thetaDeg);
        const g0tip = { x: phone.x + g0dir.x * 75, y: phone.y + g0dir.y * 75 };
        const arcR = 42;
        const a1 = { x: phone.x + g0dir.x * arcR, y: phone.y + g0dir.y * arcR };
        e["arc-path"]?.setAttribute(
          "d",
          `M${phone.x},${phone.y + arcR} A${arcR},${arcR} 0 0,0 ${a1.x},${a1.y}`,
        );
        const mid = rot({ x: 0, y: arcR }, d.thetaDeg / 2);

        for (const k of ["axes-s", "axes-e"])
          show(k, d.stage >= SHOW_FROM.axes);
        for (const k of ["g0-s", "g0-e"]) show(k, d.stage >= SHOW_FROM.g0);
        for (const k of ["gyro-s", "gyro-e"]) {
          e[k]?.setAttribute(
            "opacity",
            d.stage >= SHOW_FROM.gyro
              ? String(0.3 + Math.min(0.7, Math.abs(d.omegaDegS) / 120))
              : "0",
          );
        }
        const txt = e[shoulder ? "deg-s" : "deg-e"];
        if (txt) txt.textContent = `${Math.round(d.thetaDeg)}°`;

        // Map viewBox units to container pixels (preserveAspectRatio = xMidYMid meet).
        const box = svg.getBoundingClientRect();
        const s = Math.min(box.width / vb.w, box.height / vb.h);
        const ox = (box.width - vb.w * s) / 2;
        const oy = (box.height - vb.h * s) / 2;
        const px = (p: { x: number; y: number }) => ({
          x: ox + (p.x - vb.x) * s,
          y: oy + (p.y - vb.y) * s,
        });
        const local = (lx: number, ly: number) => {
          // Phone-local x/y to the drawing. Shoulder: x back, y up the arm. Elbow: x down, y to the elbow.
          const base = shoulder ? { x: -lx, y: -ly } : { x: -ly, y: lx };
          const q = rot(base, d.thetaDeg);
          return { x: phone.x + q.x, y: phone.y + q.y };
        };
        return {
          phone: px(phone),
          g: px({ x: phone.x, y: phone.y + 75 }),
          g0: px(g0tip),
          arc: px({ x: phone.x + mid.x, y: phone.y + mid.y }),
          gyro: px({ x: phone.x + 26, y: phone.y - 18 }),
          ax: px(local(50, 0)),
          ay: px(local(0, 55)),
          az: px({ x: phone.x + 10, y: phone.y + 10 }),
        };
      },
    };
    return () => {
      handleRef.current = null;
    };
  }, [handleRef]);

  const Phone = ({ k, w, h }: { k: string; w: number; h: number }) => (
    <g>
      <rect
        x={-w / 2}
        y={-h / 2}
        width={w}
        height={h}
        rx="5"
        fill="var(--color-ink)"
      />
      <rect
        x={-w / 2 + 2.5}
        y={-h / 2 + 3}
        width={w - 5}
        height={h - 6}
        rx="3"
        fill="#12302c"
      />
      <text
        ref={set(`deg-${k}`)}
        x="0"
        y="4"
        textAnchor="middle"
        className="fill-white font-mono text-[11px] tabular-nums"
      >
        0°
      </text>
    </g>
  );
  const Axes = ({ k, horiz }: { k: string; horiz: boolean }) => (
    // Phone x / y arrows in the plane, z as ⊙ (pointing at the reader).
    <g ref={set(`axes-${k}`)}>
      <line
        x1="0"
        y1="0"
        x2={horiz ? 0 : -50}
        y2={horiz ? 50 : 0}
        stroke="#eb6834"
        strokeWidth="2.5"
        markerEnd="url(#ah-x)"
      />
      <line
        x1="0"
        y1="0"
        x2={horiz ? -55 : 0}
        y2={horiz ? 0 : -55}
        stroke="#2a78d6"
        strokeWidth="2.5"
        markerEnd="url(#ah-y)"
      />
      <circle
        cx="10"
        cy="10"
        r="5"
        fill="none"
        stroke="#1baf7a"
        strokeWidth="2"
      />
      <circle cx="10" cy="10" r="1.6" fill="#1baf7a" />
    </g>
  );
  const G0 = ({ k, dir }: { k: string; dir: { x: number; y: number } }) => (
    <line
      ref={set(`g0-${k}`)}
      x1="0"
      y1="0"
      x2={dir.x * 75}
      y2={dir.y * 75}
      stroke="var(--color-primary)"
      strokeWidth="2.5"
      strokeDasharray="5 4"
      markerEnd="url(#ah-t)"
    />
  );
  const Gyro = ({ k }: { k: string }) => (
    <path
      ref={set(`gyro-${k}`)}
      d="M 22 -14 A 26 26 0 1 1 -14 -22"
      fill="none"
      stroke="#1baf7a"
      strokeWidth="2.5"
      markerEnd="url(#ah-z)"
    />
  );

  return (
    <svg
      ref={svgRef}
      className="absolute inset-0 h-full w-full"
      role="img"
      aria-label="Diagram sisi: HP di lengan, vektor gravitasi, dan sudut"
    >
      <defs>
        {[
          ["x", "#eb6834"],
          ["y", "#2a78d6"],
          ["z", "#1baf7a"],
          ["t", "#0f766e"],
          ["g", "#0b1f1c"],
        ].map(([id, c]) => (
          <marker
            key={id}
            id={`ah-${id}`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" fill={c} />
          </marker>
        ))}
      </defs>

      {/* Shoulder flexion: shoulder at origin, arm hangs down (screen +y), lifts forward (+x). */}
      <g ref={set("fig-s")}>
        <ellipse
          cx="-38"
          cy="45"
          rx="30"
          ry="62"
          fill="var(--color-figure)"
          opacity="0.6"
        />
        <circle
          cx="-38"
          cy="-40"
          r="20"
          fill="var(--color-figure)"
          opacity="0.6"
        />
        <g ref={set("piv-s")}>
          <line
            x1="0"
            y1="0"
            x2="0"
            y2="165"
            stroke="#c7d3cf"
            strokeWidth="18"
            strokeLinecap="round"
          />
          <g transform="translate(0 45)">
            <G0 k="s" dir={{ x: 0, y: 1 }} />
            <Phone k="s" w={26} h={52} />
            <Axes k="s" horiz={false} />
            <Gyro k="s" />
          </g>
        </g>
        <circle r="11" fill="#c7d3cf" />
      </g>

      {/* Elbow flexion: upper arm flat on the table (−x), forearm from the elbow, flat at 0°. */}
      <g ref={set("fig-e")}>
        <rect
          x="-150"
          y="12"
          width="320"
          height="8"
          rx="3"
          fill="var(--color-figure)"
        />
        <ellipse
          cx="-118"
          cy="-50"
          rx="26"
          ry="55"
          fill="var(--color-figure)"
          opacity="0.6"
        />
        <line
          x1="-90"
          y1="0"
          x2="0"
          y2="0"
          stroke="#c7d3cf"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <g ref={set("piv-e")}>
          <line
            x1="0"
            y1="0"
            x2="82"
            y2="0"
            stroke="#c7d3cf"
            strokeWidth="16"
            strokeLinecap="round"
          />
          <g transform="translate(40 0)">
            <G0 k="e" dir={{ x: 0, y: 1 }} />
            <Phone k="e" w={52} h={26} />
            <Axes k="e" horiz />
            <Gyro k="e" />
          </g>
        </g>
        <circle r="10" fill="#c7d3cf" />
      </g>

      {/* World-space: gravity at the phone, and the θ arc between g and g0. */}
      <g ref={set("g")}>
        <line
          x1="0"
          y1="0"
          x2="0"
          y2="75"
          stroke="var(--color-ink)"
          strokeWidth="3"
          markerEnd="url(#ah-g)"
        />
      </g>
      <g ref={set("arc")}>
        <path
          ref={set("arc-path")}
          fill="none"
          stroke="#eb6834"
          strokeWidth="2.5"
        />
      </g>
    </svg>
  );
}
