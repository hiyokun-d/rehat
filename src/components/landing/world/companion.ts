// The companion phone: one 3D phone that stays with the reader for the whole page.
//
// Layout contract (why it never covers text): sections RESERVE an empty box for it with
// `data-phone-dock="<mode>"` (see PhoneDock.tsx). Every frame we look at those boxes, pick the
// one most in view, and fit the phone (and, in big boxes, its protractor rings) inside that box
// in screen space. When no reserved box is in view, it docks in a small slot in the header
// (`data-phone-dock="mini"`), so it never disappears. Moving between boxes is an eased flight
// with one turn; while docked, it follows its box exactly (no lag over text while scrolling).
//
// It is drawn on its own transparent canvas ABOVE the content (so it can sit in the header),
// with a fixed camera, so screen pixels map 1:1 to world units on the z = 0 plane.
// The screen shows a different live view per mode, driven by the replayed demo session.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { DEMO_ENVELOPE } from "@/lib/landing/content";
import type { SimFrame as DemoFrame } from "@/lib/landing/sim";
import { PHONE_EVENT, type PhoneBus } from "./phoneBus";

export type DockMode =
  | "hero"
  | "masalah"
  | "sistem"
  | "fitur"
  | "batas"
  | "peran"
  | "prinsip"
  | "coba"
  | "mini";
const PHONE_H = 1.84;
const PHONE_W = 0.9;
const RING_D = 3.9; // outer ring diameter incl. ticks
const HEADER_PX = 72; // a box hidden under the fixed header does not count as "in view"
const FLIGHT_S = 0.9;
const CAM_Z = 10;
const FOV = 30;

interface Pose {
  x: number;
  y: number;
  s: number;
  ring: number;
}
const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

export function createCompanion() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
  camera.position.set(0, 0, CAM_Z);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xbcd3cd, 2.4));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(3, 5, 6);
  scene.add(key);

  const phone = new THREE.Group();
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(PHONE_W, PHONE_H, 0.1, 4, 0.12),
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1f1c,
      roughness: 0.25,
      metalness: 0.4,
      clearcoat: 1,
      clearcoatRoughness: 0.15,
    }),
  );
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 1.72),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
  );
  screen.position.z = 0.052;
  phone.add(body, screen);
  scene.add(phone);

  // Protractor rings + the therapist's limit arc + gravity arrow: only in big boxes.
  const ringMat = new THREE.LineBasicMaterial({
    color: 0x0f766e,
    transparent: true,
    opacity: 0.55,
  });
  const rings: THREE.Group[] = [];
  for (const [r, ticks] of [
    [1.55, 36],
    [1.9, 72],
  ] as const) {
    const ring = new THREE.Group();
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
    ring.add(
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat),
    );
    const tp: THREE.Vector3[] = [];
    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 2;
      const L = i % 9 === 0 ? 0.14 : 0.06;
      tp.push(
        new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0),
        new THREE.Vector3(Math.cos(a) * (r - L), Math.sin(a) * (r - L), 0),
      );
    }
    ring.add(
      new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints(tp),
        ringMat,
      ),
    );
    rings.push(ring);
    scene.add(ring);
  }
  const arcMat = new THREE.MeshBasicMaterial({
    color: 0xb42318,
    transparent: true,
    opacity: 0.85,
  });
  const limitArc = new THREE.Mesh(
    new THREE.TorusGeometry(
      1.55,
      0.018,
      6,
      64,
      ((180 - DEMO_ENVELOPE.maxAngleDeg) * Math.PI) / 180,
    ),
    arcMat,
  );
  scene.add(limitArc);
  const gArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(),
    1.3,
    0x14201d,
    0.22,
    0.12,
  );
  scene.add(gArrow);

  // ---- Docks ----
  let docks: HTMLElement[] = [];
  const refreshDocks = () => {
    docks = Array.from(
      document.querySelectorAll<HTMLElement>("[data-phone-dock]"),
    );
  };
  refreshDocks();
  // Live state from the sections (sliders, toggles, tabs): the screen shows exactly that.
  const bus: PhoneBus = {
    limitDeg: DEMO_ENVELOPE.maxAngleDeg,
    sensorOff: false,
    netOff: false,
    featureTab: "link",
    problem: "before",
  };
  const onBus = (e: Event) =>
    Object.assign(bus, (e as CustomEvent<Partial<PhoneBus>>).detail);
  window.addEventListener(PHONE_EVENT, onBus);
  // New content (a tab switch, a dock that appears once the world is ready) re-reads the docks.
  const mo = new MutationObserver(refreshDocks);
  mo.observe(document.body, { childList: true, subtree: true });

  let W = 1;
  let H = 1;
  let u = 1; // world units per CSS pixel on the z = 0 plane
  const resize = (w: number, h: number) => {
    W = w;
    H = h;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    u = (2 * CAM_Z * Math.tan((FOV * Math.PI) / 360)) / h;
  };

  // Pick the reserved box with the most on-screen area, and fit the phone into the part of it
  // that is on screen (between the header and the bottom edge). As a box scrolls away the phone
  // shrinks with it, then hands over to the next box or to the header slot.
  const target = (): { el: HTMLElement | null; mode: DockMode; pose: Pose } => {
    let best: {
      el: HTMLElement;
      top: number;
      bottom: number;
      left: number;
      width: number;
    } | null = null;
    let bestArea = 0;
    let mini: HTMLElement | null = null;
    for (const el of docks) {
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue; // hidden at this breakpoint
      if (el.dataset.phoneDock === "mini") {
        mini = el;
        continue;
      }
      const top = Math.max(r.top, HEADER_PX);
      const bottom = Math.min(r.bottom, H);
      const h = bottom - top;
      if (h < Math.min(140, r.height * 0.6)) continue; // too little on screen to be useful
      if (h * r.width > bestArea) {
        bestArea = h * r.width;
        best = { el, top, bottom, left: r.left, width: r.width };
      }
    }
    if (best) {
      const { el, top, bottom, left, width } = best;
      const h = bottom - top;
      const mode = el.dataset.phoneDock as DockMode;
      // Protractor rings only around the hero phone; elsewhere the phone itself fills its box
      // so its screen (the demo) is large enough to read.
      const big = mode === "hero" && Math.min(width, h) >= 220;
      const s = big
        ? (Math.min(width, h) * u) / RING_D
        : Math.min((h * u) / (PHONE_H + 0.06), (width * u) / (PHONE_W + 0.04));
      return {
        el,
        mode,
        pose: {
          x: (left + width / 2 - W / 2) * u,
          y: (H / 2 - (top + h / 2)) * u,
          s,
          ring: big ? 1 : 0,
        },
      };
    }
    if (!mini)
      return {
        el: null,
        mode: "mini",
        pose: { x: (W / 2 - 40) * u, y: (H / 2 - 60) * u, s: 0.0001, ring: 0 },
      };
    const r = mini.getBoundingClientRect();
    return {
      el: mini,
      mode: "mini",
      pose: {
        x: (r.left + r.width / 2 - W / 2) * u,
        y: (H / 2 - (r.top + r.height / 2)) * u,
        s: Math.min(
          (r.height * u) / (PHONE_H + 0.06),
          (r.width * u) / (PHONE_W + 0.04),
        ),
        ring: 0,
      },
    };
  };

  const cur: Pose = { x: 0, y: 0, s: 0.0001, ring: 0 };
  let from: Pose = { ...cur };
  let flight = 1; // 0..1, 1 = docked
  let dockEl: HTMLElement | null = null;
  let mode: DockMode = "mini";
  let lastKey = "";

  const update = (
    now: number,
    dt: number,
    f: DemoFrame,
    ptr: { nx: number; ny: number },
  ) => {
    const t = target();
    if (t.el !== dockEl) {
      from = { ...cur };
      flight = dockEl === null && cur.s < 0.001 ? 1 : 0; // first placement: no flight
      dockEl = t.el;
      mode = t.mode;
    }
    flight = Math.min(1, flight + dt / FLIGHT_S);
    const k = ease(flight);
    cur.x = from.x + (t.pose.x - from.x) * k;
    cur.y = from.y + (t.pose.y - from.y) * k;
    cur.s = from.s + (t.pose.s - from.s) * k;
    cur.ring = from.ring + (t.pose.ring - from.ring) * k;
    if (flight >= 1) Object.assign(from, t.pose);

    const live = mode === "hero";
    const th = ((f.angle ?? 0) * Math.PI) / 180;
    const bob = mode === "mini" ? 0 : Math.sin(now / 1400) * 0.04 * cur.s;
    // In flight the phone lifts slightly off the page and dips in size mid-way, so it never
    // looms over the content it crosses. The screen keeps facing the reader the whole way
    // (no full turn: seen from behind it was just a big black slab over the cards).
    const arc = k < 1 ? Math.sin(Math.PI * k) : 0;
    phone.position.set(
      cur.x + arc * 0.6 * Math.sign(t.pose.x - from.x || 1),
      cur.y + bob + arc * 0.5,
      0.4 * cur.ring + arc * 0.6,
    );
    phone.scale.setScalar(cur.s * (1 - 0.35 * arc));
    phone.rotation.set(0, 0, 0);
    // A small lean into the direction of travel, then pointer sway; the hero view tilts with
    // the live angle.
    phone.rotateY(arc * 0.35 * Math.sign(t.pose.x - from.x || 1));
    phone.rotateX(arc * 0.2);
    if (mode !== "mini") {
      phone.rotateY(
        -0.3 * cur.ring + ptr.nx * 0.12 + Math.sin(now / 3100) * 0.06,
      );
      phone.rotateX(-ptr.ny * 0.08 + Math.sin(now / 2300) * 0.05);
    }
    phone.rotateZ(
      live ? th : mode === "mini" ? 0 : Math.sin(now / 2700) * 0.05,
    );

    const showRing = cur.ring > 0.02;
    ringMat.opacity = 0.55 * cur.ring;
    arcMat.opacity = 0.85 * cur.ring;
    for (const [i, r] of rings.entries()) {
      r.visible = showRing;
      r.position.set(cur.x, cur.y, 0);
      r.scale.setScalar(cur.s);
      r.rotation.set(0, -0.25, ((i ? -1 : 1) * now) / 9000);
    }
    limitArc.visible = showRing && (mode === "hero" || mode === "prinsip");
    limitArc.position.set(cur.x, cur.y, 0);
    limitArc.scale.setScalar(cur.s);
    limitArc.rotation.set(
      0,
      -0.25,
      (DEMO_ENVELOPE.maxAngleDeg * Math.PI) / 180 - Math.PI / 2,
    );
    gArrow.visible = showRing && mode === "hero" && flight >= 1;
    gArrow.position.set(cur.x, cur.y - 1.05 * cur.s, 0);
    gArrow.scale.setScalar(cur.s);

    const animated = mode !== "mini" && mode !== "prinsip";
    const key = `${mode}${Math.round(f.angle ?? -1)}${f.phase}${f.over}${animated ? Math.floor(now / 350) : ""}${bus.limitDeg}${bus.sensorOff}${bus.netOff}${bus.featureTab}${bus.problem}`;
    if (key !== lastKey) {
      lastKey = key;
      drawScreen(canvas, mode, f, now, bus);
      tex.needsUpdate = true;
    }
  };

  const dispose = () => {
    window.removeEventListener(PHONE_EVENT, onBus);
    mo.disconnect();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) for (const x of mat) x.dispose();
      else mat?.dispose();
    });
    tex.dispose();
  };

  return { scene, camera, resize, update, dispose };
}

// ---- Screen faces ---------------------------------------------------------------------------
// Each dock mode is a small, honest demo of what that section explains. All numbers come from
// the replayed session or from what the reader set on the page; limits are labelled examples.
const INK = "#0b1f1c";
const TEAL = "#5eead4";
const RED = "#f97066";
const AMBER = "#fbbf24";
const DIM = "#1d3d38";
const SOFT = "#cfe9e3";
const MUTED = "#8fb3ab";

function phaseText(f: DemoFrame): [string, string] {
  if (f.phase === "running")
    return f.over ? ["LEWAT BATAS", RED] : ["TERPANTAU", TEAL];
  if (f.phase === "paused") return ["DIJEDA", AMBER];
  if (f.phase === "lost") return ["TIDAK TERPANTAU", AMBER];
  if (f.phase === "calibrating") return ["KALIBRASI", TEAL];
  return ["SELESAI", TEAL];
}

function gauge(
  c: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  deg: number | null,
  over: boolean,
  lw: number,
  limit?: number,
) {
  c.lineCap = "round";
  c.lineWidth = lw;
  c.strokeStyle = DIM;
  c.beginPath();
  c.arc(cx, cy, r, Math.PI, 0);
  c.stroke();
  if (deg !== null) {
    c.strokeStyle = over ? RED : TEAL;
    c.beginPath();
    c.arc(
      cx,
      cy,
      r,
      Math.PI,
      Math.PI + (Math.min(180, Math.max(0, deg)) / 180) * Math.PI,
    );
    c.stroke();
  }
  if (limit !== undefined) {
    const a = Math.PI + (Math.min(180, limit) / 180) * Math.PI;
    c.strokeStyle = RED;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * (r - lw), cy + Math.sin(a) * (r - lw));
    c.lineTo(cx + Math.cos(a) * (r + lw), cy + Math.sin(a) * (r + lw));
    c.stroke();
  }
}

function title(c: CanvasRenderingContext2D, t: string) {
  c.fillStyle = TEAL;
  c.font = "600 18px ui-sans-serif, sans-serif";
  c.textAlign = "center";
  c.fillText(t, 128, 60);
}

function card(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
) {
  c.fillStyle = fill;
  c.beginPath();
  c.roundRect(x, y, w, h, 14);
  c.fill();
}

function text(
  c: CanvasRenderingContext2D,
  t: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = "center",
) {
  c.font = font;
  c.fillStyle = color;
  c.textAlign = align;
  c.fillText(t, x, y);
}

function drawScreen(
  cv: HTMLCanvasElement,
  mode: DockMode,
  f: DemoFrame,
  now: number,
  bus: PhoneBus,
) {
  const c = cv.getContext("2d");
  if (!c) return;
  c.fillStyle = INK;
  c.fillRect(0, 0, 256, 512);
  const [pText, pCol] = phaseText(f);
  const deg = f.angle === null ? "--" : `${Math.round(f.angle)}°`;
  const tick = Math.floor(now / 350);

  switch (mode) {
    case "mini":
      gauge(c, 128, 290, 90, f.angle, f.over, 26);
      text(c, deg, 128, 400, "700 72px ui-monospace, monospace", "#fff");
      return;

    case "hero":
      title(c, "REHAT");
      gauge(c, 128, 230, 86, f.angle, f.over, 14, DEMO_ENVELOPE.maxAngleDeg);
      text(c, deg, 128, 330, "600 64px ui-monospace, monospace", "#fff");
      text(c, pText, 128, 390, "600 22px ui-sans-serif, sans-serif", pCol);
      return;

    case "masalah": {
      // Between visits: without Rehat the home week is blank; with it, every session is logged.
      const after = bus.problem === "after";
      title(c, after ? "DENGAN REHAT" : "TANPA REHAT");
      const days = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
      const log = [
        "selesai",
        "selesai",
        "tidak sanggup",
        "selesai",
        "ditunda",
        "selesai",
        "lewat batas",
      ];
      days.forEach((d, i) => {
        const y = 92 + i * 52;
        card(c, 22, y, 212, 42, after ? "#12302c" : "#0f2723");
        text(
          c,
          d,
          38,
          y + 27,
          "600 16px ui-sans-serif, sans-serif",
          after ? SOFT : "#3f5f59",
          "left",
        );
        const shown = after && i <= tick % 9;
        text(
          c,
          after ? (shown ? log[i] : "") : "?",
          218,
          y + 27,
          "500 15px ui-sans-serif, sans-serif",
          log[i] === "lewat batas" ? RED : log[i] === "selesai" ? TEAL : AMBER,
          "right",
        );
      });
      text(
        c,
        after ? "terapis melihat minggu ini" : "terapis tidak melihat",
        128,
        478,
        "500 15px ui-sans-serif, sans-serif",
        MUTED,
      );
      return;
    }

    case "sistem": {
      title(c, "DI HP INI");
      const stages = [
        "Sensor",
        "Filter sudut",
        "Hitung rep",
        "Cek batas",
        "Aba-aba",
        "Antre kirim",
      ];
      const hot = bus.sensorOff ? 0 : tick % stages.length;
      stages.forEach((st, i) => {
        const y = 92 + i * 50;
        const dead = bus.sensorOff && i > 0;
        const on = i === hot;
        card(
          c,
          28,
          y,
          200,
          40,
          on ? (bus.sensorOff ? AMBER : TEAL) : dead ? "#0f2723" : "#12302c",
        );
        text(
          c,
          i === 5 && bus.netOff ? `Antre kirim · ${3 + (tick % 4)}` : st,
          128,
          y + 26,
          "600 17px ui-sans-serif, sans-serif",
          on ? INK : dead ? "#3f5f59" : SOFT,
        );
      });
      if (bus.sensorOff) {
        text(
          c,
          "TIDAK TERPANTAU",
          128,
          422,
          "700 22px ui-sans-serif, sans-serif",
          AMBER,
        );
        text(
          c,
          "latihan dijeda",
          128,
          452,
          "500 16px ui-sans-serif, sans-serif",
          SOFT,
        );
      } else {
        text(c, deg, 128, 432, "600 34px ui-monospace, monospace", "#fff");
        text(
          c,
          bus.netOff
            ? "offline: tersimpan, dikirim nanti"
            : "tetap jalan tanpa internet",
          128,
          470,
          "500 14px ui-sans-serif, sans-serif",
          bus.netOff ? AMBER : MUTED,
        );
      }
      return;
    }

    case "fitur": {
      const tab = bus.featureTab;
      if (tab === "link") {
        title(c, "TAUTKAN HP");
        card(c, 48, 100, 160, 160, "#fff");
        c.fillStyle = INK;
        for (let i = 0; i < 64; i++)
          if ((i * 37 + (i >> 3) * 11) % 3 === 0)
            c.fillRect(60 + (i % 8) * 17, 112 + (i >> 3) * 17, 14, 14);
        text(
          c,
          "Terapis ingin menautkan HP ini.",
          128,
          300,
          "500 15px ui-sans-serif, sans-serif",
          SOFT,
        );
        card(c, 34, 330, 188, 52, tick % 6 < 3 ? TEAL : "#99f6e4");
        text(c, "Setuju", 128, 363, "700 20px ui-sans-serif, sans-serif", INK);
        text(
          c,
          "pasien yang menyetujui",
          128,
          470,
          "500 14px ui-sans-serif, sans-serif",
          MUTED,
        );
        return;
      }
      if (tab === "triage" || tab === "alert") {
        title(c, tab === "alert" ? "PERINGATAN" : "TERKIRIM KE TERAPIS");
        card(c, 22, 96, 212, 130, "#3a1512");
        text(
          c,
          "Lewat batas sudut",
          128,
          136,
          "700 18px ui-sans-serif, sans-serif",
          RED,
        );
        text(
          c,
          "103° > 90°",
          128,
          172,
          "600 26px ui-monospace, monospace",
          "#fff",
        );
        text(
          c,
          "batas dari terapis",
          128,
          204,
          "500 14px ui-sans-serif, sans-serif",
          SOFT,
        );
        card(
          c,
          22,
          246,
          212,
          54,
          tab === "alert" && tick % 6 < 3 ? TEAL : "#12302c",
        );
        text(
          c,
          tab === "alert" ? "Tandai ditangani" : "Latihan dijeda",
          128,
          280,
          "600 17px ui-sans-serif, sans-serif",
          tab === "alert" && tick % 6 < 3 ? INK : SOFT,
        );
        text(
          c,
          "tercatat: pasien",
          128,
          470,
          "500 14px ui-sans-serif, sans-serif",
          MUTED,
        );
        return;
      }
      if (tab === "envelope") {
        title(c, "BATAS BARU");
        text(c, "v2", 128, 150, "700 30px ui-monospace, monospace", TEAL);
        text(
          c,
          `${bus.limitDeg}°`,
          128,
          250,
          "700 72px ui-monospace, monospace",
          "#fff",
        );
        card(c, 34, 300, 188, 50, tick % 6 < 3 ? TEAL : "#12302c");
        text(
          c,
          "Sinkron",
          128,
          331,
          "600 18px ui-sans-serif, sans-serif",
          tick % 6 < 3 ? INK : SOFT,
        );
        text(
          c,
          "CONTOH · BUKAN NILAI KLINIS",
          128,
          470,
          "600 12px ui-monospace, monospace",
          AMBER,
        );
        return;
      }
      title(c, "HARI INI");
      ["Fleksi bahu", "Fleksi siku"].forEach((name, i) => {
        const y = 96 + i * 178;
        card(c, 22, y, 212, 160, "#12302c");
        text(
          c,
          name,
          38,
          y + 34,
          "600 20px ui-sans-serif, sans-serif",
          "#fff",
          "left",
        );
        ["Selesai", "Tidak sanggup", "Tunda"].forEach((b, j) => {
          const on = tick % 6 === i * 3 + j;
          card(
            c,
            34,
            y + 50 + j * 34,
            188,
            28,
            j === 0 ? (on ? "#99f6e4" : TEAL) : on ? "#2c5a53" : DIM,
          );
          text(
            c,
            b,
            128,
            y + 69 + j * 34,
            "600 14px ui-sans-serif, sans-serif",
            j === 0 ? INK : SOFT,
          );
        });
      });
      text(
        c,
        "tidak sanggup bukan gagal",
        128,
        476,
        "500 14px ui-sans-serif, sans-serif",
        MUTED,
      );
      return;
    }

    case "batas": {
      // The reader's own limit from the sliders, checked against the same replayed movement.
      const over = f.angle !== null && f.angle > bus.limitDeg;
      title(c, "BATAS DARI ANDA");
      gauge(c, 128, 230, 86, f.angle, over, 14, bus.limitDeg);
      text(c, deg, 128, 320, "600 56px ui-monospace, monospace", "#fff");
      text(
        c,
        `batas ${bus.limitDeg}°`,
        128,
        360,
        "600 18px ui-monospace, monospace",
        RED,
      );
      text(
        c,
        over ? "LEWAT BATAS" : "DALAM BATAS",
        128,
        404,
        "700 20px ui-sans-serif, sans-serif",
        over ? RED : TEAL,
      );
      text(
        c,
        "CONTOH · BUKAN NILAI KLINIS",
        128,
        470,
        "600 12px ui-monospace, monospace",
        AMBER,
      );
      return;
    }

    case "peran": {
      // The escalation the prototype runs: L1 cue on the phone, L2 pause + push to companion.
      const step = tick % 12;
      title(c, "PENDAMPING");
      card(c, 22, 96, 212, 96, step < 4 ? "#12302c" : "#3a1512");
      text(
        c,
        step < 4 ? "L1 · aba-aba suara" : "L2 · dijeda",
        128,
        136,
        "700 18px ui-sans-serif, sans-serif",
        step < 4 ? TEAL : RED,
      );
      text(
        c,
        step < 4 ? "pasien diingatkan" : "pemberitahuan dikirim",
        128,
        168,
        "500 15px ui-sans-serif, sans-serif",
        SOFT,
      );
      if (step >= 4) {
        card(c, 22, 214, 212, 110, "#12302c");
        text(
          c,
          "Rehat",
          40,
          246,
          "700 15px ui-sans-serif, sans-serif",
          TEAL,
          "left",
        );
        text(
          c,
          "Latihan Ibu dijeda:",
          40,
          276,
          "500 15px ui-sans-serif, sans-serif",
          "#fff",
          "left",
        );
        text(
          c,
          "melewati batas terapis",
          40,
          302,
          "500 15px ui-sans-serif, sans-serif",
          "#fff",
          "left",
        );
      }
      if (step >= 8) {
        card(c, 34, 344, 188, 50, TEAL);
        text(
          c,
          "Sudah saya cek",
          128,
          376,
          "600 17px ui-sans-serif, sans-serif",
          INK,
        );
      }
      text(
        c,
        "terapis yang memutuskan",
        128,
        476,
        "500 14px ui-sans-serif, sans-serif",
        MUTED,
      );
      return;
    }

    case "coba": {
      title(c, "COBA DI HP ANDA");
      const k = (now % 1600) / 1600;
      c.strokeStyle = TEAL;
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(68, 120, 120, 120, 16);
      c.stroke();
      c.fillStyle = TEAL;
      c.fillRect(74, 126 + k * 108, 108, 3);
      text(
        c,
        "Pindai QR",
        128,
        300,
        "700 26px ui-sans-serif, sans-serif",
        "#fff",
      );
      text(
        c,
        "tanpa instal",
        128,
        336,
        "500 16px ui-sans-serif, sans-serif",
        SOFT,
      );
      text(
        c,
        "data sensor tidak dikirim",
        128,
        470,
        "500 14px ui-sans-serif, sans-serif",
        MUTED,
      );
      return;
    }

    default: {
      // prinsip: the limit belongs to the therapist; numbers are illustrative.
      title(c, "BATAS ANDA");
      c.strokeStyle = TEAL;
      c.lineWidth = 6;
      c.beginPath();
      c.roundRect(98, 150, 60, 48, 8);
      c.stroke();
      c.beginPath();
      c.arc(128, 150, 20, Math.PI, 0);
      c.stroke();
      text(
        c,
        `${DEMO_ENVELOPE.maxAngleDeg}°`,
        128,
        300,
        "700 84px ui-monospace, monospace",
        "#fff",
      );
      text(
        c,
        "diatur terapis Anda",
        128,
        340,
        "600 18px ui-sans-serif, sans-serif",
        SOFT,
      );
      text(
        c,
        "CONTOH · BUKAN NILAI KLINIS",
        128,
        470,
        "600 13px ui-monospace, monospace",
        AMBER,
      );
    }
  }
}
