// Flying cards: the page's own content (problems, how the phone measures, the demo chapters,
// the system modules, escalation, roles, principles, validation metrics), drawn in the same
// style as the cards in the page and hung along the camera's flight path, in page order.
// While you scroll they drift past at the edges of the view and the camera turns its head
// toward them; while you read they are gone. At the very end the camera pulls back and every
// card is seen at once, out of focus, behind the closing quote.
//
// Text comes from src/lib/landing/content.ts (the same source the page renders), so cards and
// page never disagree.
//
// Cost control (about 40 cards):
// - sharp texture 512x448; the blurred copy for the ending is drawn at quarter size, because a
//   blurred image needs no detail (and upscaling it blurs it further, for free);
// - textures are painted a few per frame, not all at once, so the first frames never stall.
import * as THREE from "three";
import {
  ESCALATION,
  FILM_CHAPTERS,
  PIPELINE_NODES,
  PRINCIPLES,
  PROBLEMS,
  ROLES,
  SENSOR_STAGES,
  VALIDATION_METRICS,
} from "@/lib/landing/content";

/** Layout space: every drawing below uses these units; the canvas is scaled to fit. */
const TEX_W = 640;
const TEX_H = 560;
const SHARP_PX = 512;
const BLUR_PX = 160;
const CARD_W = 2.4;
const CARD_H = (CARD_W * TEX_H) / TEX_W;
const PER_FRAME = 3;

type Art =
  | "gap"
  | "arc"
  | "wave"
  | "steps"
  | "lock"
  | "trace"
  | "breach"
  | "lost"
  | "eq"
  | "code"
  | "list"
  | "metric";
interface CardSpec {
  kicker: string;
  n: string;
  title: string;
  body: string;
  art: Art;
  /** Text drawn inside the illustration (equation, file path, formula, list items). */
  extra?: string;
}

const nn = (i: number) => String(i + 1).padStart(2, "0");

function specs(): CardSpec[] {
  const out: CardSpec[] = [];
  const problemArt: Art[] = ["gap", "arc", "wave"];
  PROBLEMS.forEach((p, i) => {
    out.push({
      kicker: p.kicker,
      n: nn(i),
      title: p.title,
      body: p.body,
      art: problemArt[i % 3],
    });
  });
  SENSOR_STAGES.forEach((st, i) => {
    out.push({
      kicker: "Cara HP mengukur",
      n: nn(i),
      title: st.title,
      body: st.body,
      art: "eq",
      extra: st.eq,
    });
  });
  FILM_CHAPTERS.forEach((f, i) => {
    const art: Art =
      f.event === "breach" ? "breach" : f.event === "lost" ? "lost" : "trace";
    out.push({
      kicker: "Demo simulasi",
      n: nn(i),
      title: f.title,
      body: f.caption,
      art,
    });
  });
  PIPELINE_NODES.slice(0, 6).forEach((nd, i) => {
    out.push({
      kicker: "Sistem",
      n: nn(i),
      title: nd.title,
      body: nd.detail,
      art: "code",
      extra: nd.file,
    });
  });
  ESCALATION.forEach((e, i) => {
    out.push({
      kicker: `Eskalasi L${i + 1}`,
      n: `L${i + 1}`,
      title: e.title,
      body: e.body,
      art: "steps",
    });
  });
  ROLES.forEach((r, i) => {
    out.push({
      kicker: `Peran · ${r.route}`,
      n: nn(i),
      title: r.title,
      body: r.points.slice(2).join(". "),
      art: "list",
      extra: r.points.slice(0, 2).join("|"),
    });
  });
  PRINCIPLES.forEach((p, i) => {
    out.push({
      kicker: "Prinsip",
      n: nn(i),
      title: p.title,
      body: p.body,
      art: i === 0 ? "arc" : "lock",
    });
  });
  // Honest about what is not measured yet: every metric card says so.
  VALIDATION_METRICS.forEach((m, i) => {
    out.push({
      kicker: "Validasi",
      n: nn(i),
      title: m.name,
      body: "Diuji pada orang sehat dulu. Hasil orang sehat tidak membuktikan apa pun untuk pasien stroke.",
      art: "metric",
      extra: `${m.formula}|${m.status}`,
    });
  });
  return out;
}

function wrap(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  lh: number,
  maxLines: number,
) {
  const words = text.split(/\s+/);
  let line = "";
  let n = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (c.measureText(test).width > maxW && line) {
      c.fillText(n === maxLines - 1 ? `${line}…` : line, x, y + n * lh);
      n++;
      line = w;
      if (n >= maxLines) return;
    } else line = test;
  }
  if (line && n < maxLines) c.fillText(line, x, y + n * lh);
}

/** The illustration panel, echoing the art in the page's cards. Shapes are illustrative. */
function art(
  c: CanvasRenderingContext2D,
  s: CardSpec,
  x: number,
  y: number,
  w: number,
  h: number,
  step: number,
  font: string,
) {
  const kind = s.art;
  const extra = s.extra ?? "";
  c.fillStyle = "#eef3f2";
  c.beginPath();
  c.roundRect(x, y, w, h, 20);
  c.fill();
  const cx = x + w / 2;
  const cy = y + h / 2;
  c.strokeStyle = "#14201d";
  c.fillStyle = "#14201d";
  c.lineWidth = 3;
  if (kind === "gap") {
    c.setLineDash([8, 8]);
    c.beginPath();
    c.moveTo(x + 80, cy + 10);
    c.lineTo(x + w - 80, cy + 10);
    c.stroke();
    c.setLineDash([]);
    for (const px of [x + 80, x + w - 80]) {
      c.beginPath();
      c.arc(px, cy + 10, 16, 0, Math.PI * 2);
      c.fill();
    }
    c.font = "500 22px ui-monospace, monospace";
    c.textAlign = "center";
    c.fillText("tidak terlihat", cx, cy - 26);
    c.textAlign = "left";
  } else if (kind === "arc") {
    const by = y + h - 22;
    c.strokeStyle = "#c9d6d2";
    c.lineWidth = 6;
    c.beginPath();
    c.arc(cx, by, h * 0.62, Math.PI, 0);
    c.stroke();
    const a = Math.PI + (Math.PI * 2) / 3;
    c.strokeStyle = "#b42318";
    c.setLineDash([6, 6]);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(cx, by);
    c.lineTo(cx + Math.cos(a) * h * 0.66, by + Math.sin(a) * h * 0.66);
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = "#0f766e";
    c.lineWidth = 10;
    c.lineCap = "round";
    const b = Math.PI + Math.PI * 0.58;
    c.beginPath();
    c.moveTo(cx, by);
    c.lineTo(cx + Math.cos(b) * h * 0.55, by + Math.sin(b) * h * 0.55);
    c.stroke();
    c.lineCap = "butt";
  } else if (kind === "wave") {
    c.strokeStyle = "#5c6f6a";
    c.lineWidth = 2.5;
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const px = x + 30 + (i / 60) * (w - 60);
      const py = cy + Math.sin(i * 1.7) * 18 + Math.sin(i * 0.53) * 12;
      if (i) c.lineTo(px, py);
      else c.moveTo(px, py);
    }
    c.stroke();
  } else if (kind === "eq") {
    c.fillStyle = "#0b1f1c";
    c.beginPath();
    c.roundRect(x + 20, cy - 34, w - 40, 68, 14);
    c.fill();
    c.fillStyle = "#e7f3f0";
    c.textAlign = "center";
    let fs = 24;
    c.font = `500 ${fs}px ui-monospace, monospace`;
    while (c.measureText(extra).width > w - 80 && fs > 12) {
      fs -= 1;
      c.font = `500 ${fs}px ui-monospace, monospace`;
    }
    c.fillText(extra, cx, cy + 8);
    c.textAlign = "left";
  } else if (kind === "code") {
    // A tiny editor: file path, then a few faint code lines.
    c.fillStyle = "#0b1f1c";
    c.beginPath();
    c.roundRect(x + 20, y + 20, w - 40, h - 40, 14);
    c.fill();
    c.fillStyle = "#5eead4";
    c.font = "500 19px ui-monospace, monospace";
    c.fillText(extra, x + 40, y + 58);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i % 2 ? "rgba(231,243,240,0.18)" : "rgba(94,234,212,0.28)";
      c.fillRect(
        x + 40 + (i % 2) * 28,
        y + 84 + i * 20,
        (w - 140) * (0.4 + ((i * 37) % 50) / 100),
        8,
      );
    }
  } else if (kind === "list") {
    c.font = `500 21px ${font}`;
    extra.split("|").forEach((item, i) => {
      const ly = y + 56 + i * 66;
      c.fillStyle = "#0f766e";
      c.beginPath();
      c.arc(x + 44, ly - 7, 10, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#0b1f1c";
      wrap(c, item, x + 68, ly, w - 100, 26, 2);
    });
  } else if (kind === "metric") {
    const [formula, status] = extra.split("|");
    c.fillStyle = "#0b1f1c";
    c.textAlign = "center";
    let fs = 26;
    c.font = `500 ${fs}px ui-monospace, monospace`;
    while (c.measureText(formula).width > w - 60 && fs > 12) {
      fs -= 1;
      c.font = `500 ${fs}px ui-monospace, monospace`;
    }
    c.fillText(formula, cx, cy - 10);
    c.font = "600 18px ui-monospace, monospace";
    const pw = c.measureText(status).width + 36;
    c.fillStyle = "#e9e5da";
    c.beginPath();
    c.roundRect(cx - pw / 2, cy + 14, pw, 36, 18);
    c.fill();
    c.fillStyle = "#5c6f6a";
    c.fillText(status, cx, cy + 38);
    c.textAlign = "left";
  } else if (kind === "trace" || kind === "breach" || kind === "lost") {
    // Angle over time against the therapist's limit (dashed).
    const limY = y + 52;
    c.strokeStyle = "#b42318";
    c.setLineDash([6, 6]);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x + 24, limY);
    c.lineTo(x + w - 24, limY);
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = "#0f766e";
    c.lineWidth = 4;
    c.beginPath();
    let pen = false;
    for (let i = 0; i <= 80; i++) {
      const t = i / 80;
      const px = x + 24 + t * (w - 48);
      if (kind === "lost" && t > 0.55) {
        pen = false;
        continue;
      }
      let a = (1 - Math.cos(t * Math.PI * 6)) / 2;
      if (kind === "breach" && t > 0.33 && t < 0.5) a *= 1.35;
      const py = y + h - 26 - a * (h - 96);
      if (pen) c.lineTo(px, py);
      else c.moveTo(px, py);
      pen = true;
    }
    c.stroke();
    if (kind === "lost") {
      c.fillStyle = "#5c6f6a";
      c.font = "500 20px ui-monospace, monospace";
      c.fillText("tidak terpantau", x + w * 0.6, y + h / 2 + 10);
    }
  } else if (kind === "steps") {
    const bw = (w - 80) / 4;
    for (let i = 0; i < 4; i++) {
      c.fillStyle = i <= step ? (i < 2 ? "#0f766e" : "#d9622b") : "#c9d6d2";
      c.beginPath();
      c.roundRect(
        x + 40 + i * bw,
        cy + 30 - (i + 1) * 18,
        bw - 14,
        (i + 1) * 18 + 10,
        8,
      );
      c.fill();
    }
  } else {
    c.strokeStyle = "#0f766e";
    c.lineWidth = 6;
    c.beginPath();
    c.roundRect(cx - 34, cy - 14, 68, 52, 10);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy - 14, 22, Math.PI, 0);
    c.stroke();
  }
}

function paint(
  s: CardSpec,
  idx: number,
  font: string,
  px: number,
  blurPx: number,
) {
  const cv = document.createElement("canvas");
  cv.width = px;
  cv.height = Math.round((px * TEX_H) / TEX_W);
  const c = cv.getContext("2d");
  if (!c) return cv;
  c.scale(px / TEX_W, px / TEX_W);
  if (blurPx) c.filter = `blur(${blurPx}px)`;
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.roundRect(6, 6, TEX_W - 12, TEX_H - 12, 40);
  c.fill();
  c.strokeStyle = "rgba(11,31,28,0.14)";
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = "#5c6f6a";
  c.font = "500 20px ui-monospace, monospace";
  c.fillText(s.kicker.toUpperCase().split("").join(" "), 44, 64);
  c.textAlign = "right";
  c.fillText(s.n, TEX_W - 44, 64);
  c.textAlign = "left";
  c.fillStyle = "#0b1f1c";
  c.font = `700 36px ${font}`;
  wrap(c, s.title, 44, 118, TEX_W - 88, 42, 2);
  art(c, s, 44, 186, TEX_W - 88, 190, idx % 4, font);
  c.fillStyle = "#5c6f6a";
  c.font = `400 22px ${font}`;
  wrap(c, s.body, 44, 420, TEX_W - 88, 32, 3);
  return cv;
}

export interface FlyCard {
  group: THREE.Group;
  sharp: THREE.MeshBasicMaterial;
  blur: THREE.MeshBasicMaterial;
  p: number; // page progress where it flies past
  side: 1 | -1;
  /** Lane offsets so the stream is not a rigid zig-zag: extra distance out, height, tilt. */
  ox: number;
  oy: number;
  yaw: number;
  base: THREE.Vector3;
  seed: number;
}

/** Deterministic 0..1 noise from an index (same layout on every load). */
const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * `compact` (phones and small screens): half the cards and smaller textures, about a fifth of
 * the GPU memory. Phone GPUs share memory with the page itself; running out is what makes
 * browsers skip painting parts of the page.
 */
export function createCards(scene: THREE.Scene, compact = false) {
  const sharpPx = compact ? 384 : SHARP_PX;
  const geo = new THREE.PlaneGeometry(CARD_W, CARD_H);
  const font = (() => {
    const h = document.querySelector(".landing h2");
    return h ? getComputedStyle(h).fontFamily : "ui-sans-serif, sans-serif";
  })();
  const list = compact ? specs().filter((_, i) => i % 2 === 0) : specs();
  const cards: FlyCard[] = [];
  let next = 0;

  /** Paint and add up to PER_FRAME cards. Call every frame until it returns false. */
  const pump = () => {
    if (next >= list.length) return false;
    const end = Math.min(list.length, next + PER_FRAME);
    for (; next < end; next++) {
      const i = next;
      const s = list[i];
      const texA = new THREE.CanvasTexture(paint(s, i, font, sharpPx, 0));
      texA.anisotropy = 4;
      const texB = new THREE.CanvasTexture(paint(s, i, font, BLUR_PX, 4));
      texB.generateMipmaps = false;
      texB.minFilter = THREE.LinearFilter;
      for (const t of [texA, texB]) t.colorSpace = THREE.SRGBColorSpace;
      const mat = (map: THREE.Texture) =>
        new THREE.MeshBasicMaterial({
          map,
          transparent: true,
          toneMapped: false,
          side: THREE.DoubleSide,
          depthWrite: false,
          opacity: 0,
        });
      const sharp = mat(texA);
      const blur = mat(texB);
      const group = new THREE.Group();
      const back = new THREE.Mesh(geo, blur);
      back.position.z = -0.002;
      group.add(new THREE.Mesh(geo, sharp), back);
      scene.add(group);
      const r1 = hash(i);
      const r2 = hash(i + 50);
      cards.push({
        group,
        sharp,
        blur,
        // Spread evenly over the page (just after the hero to just before the ending).
        p: 0.06 + (i / Math.max(1, list.length - 1)) * 0.84,
        // Right side only: the left column of every section holds the reading text.
        side: 1,
        ox: r1 * 1.4,
        oy: (r2 - 0.5) * 1.8,
        yaw: 0.35 + r1 * 0.35,
        base: new THREE.Vector3(),
        seed: i * 1.7,
      });
    }
    return true;
  };

  const dispose = () => {
    geo.dispose();
    for (const c of cards) {
      c.sharp.map?.dispose();
      c.blur.map?.dispose();
      c.sharp.dispose();
      c.blur.dispose();
    }
  };
  return { cards, pump, dispose };
}
