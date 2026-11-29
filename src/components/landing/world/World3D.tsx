"use client";
// The immersive layer (capable devices only, loaded lazily): one fixed WebGL canvas behind the
// whole page: a 3D field of virtual accelerometer needles; the camera flies a path keyed to
// scroll position; the pointer nudges both the camera (parallax) and the needles. A second,
// transparent canvas above the content carries the companion phone (companion.ts).
//
// The needles are the same physics as the 2D background (src/lib/landing/mems.ts, a damped
// mass-spring per sensor, Yazdi et al. 1998), now as instanced 3D meshes: each needle hangs
// along the apparent gravity its proof mass reports. The phone replays the demo session (the
// real pipeline output), so its tilt, screen and colour are live data, not a canned loop.
//
// Budget: two needle layers (~1.1k instances), one draw call each; DPR capped at 1.5; the loop
// stops when the tab is hidden; nothing is downloaded (no textures, no models, no fonts).
import { useEffect, useRef } from "react";
import * as THREE from "three";
import {
  createField,
  type MemsField,
  readingAt,
  stepField,
} from "@/lib/landing/mems";
import { demoSession, frameAt } from "@/lib/landing/sim";
import { createBgFx } from "./bgfx";
import { createCards } from "./cards";
import { createCompanion } from "./companion";

const G = 9.81;

/** Camera keyframes over page progress (0..1). Positions in world units, look = target. */
const PATH: {
  p: number;
  pos: [number, number, number];
  look: [number, number, number];
}[] = [
  { p: 0.0, pos: [0.2, 0.1, 7.2], look: [0.2, -0.1, 0] },
  { p: 0.08, pos: [-1.8, 1.4, 6.0], look: [1.2, 0, 0] },
  { p: 0.2, pos: [3.4, -0.6, 5.0], look: [0, -0.4, -1] },
  { p: 0.45, pos: [0.0, 4.2, 6.5], look: [0, 0, -2] },
  { p: 0.62, pos: [-3.6, 0.8, 4.2], look: [0.5, 0, -1.5] },
  { p: 0.8, pos: [2.2, -1.6, 5.4], look: [-0.5, 0.3, -1] },
  { p: 1.0, pos: [0.0, 0.4, 3.6], look: [0, 0, 0] },
];
// Path through the keyframes: centripetal Catmull-Rom curves, so the camera keeps moving
// THROUGH each keyframe (continuous velocity). The old per-segment smoothstep stopped at every
// keyframe, which read as stop-and-go.
const posCurve = new THREE.CatmullRomCurve3(
  PATH.map((k) => new THREE.Vector3(...k.pos)),
  false,
  "centripetal",
);
const lookCurve = new THREE.CatmullRomCurve3(
  PATH.map((k) => new THREE.Vector3(...k.look)),
  false,
  "centripetal",
);
/** Page progress -> curve parameter (keyframes are spaced unevenly in p). */
function pToU(p: number) {
  let i = 0;
  while (i < PATH.length - 2 && p > PATH[i + 1].p) i++;
  const k = Math.min(
    1,
    Math.max(0, (p - PATH[i].p) / (PATH[i + 1].p - PATH[i].p)),
  );
  return (i + k) / (PATH.length - 1);
}
function sampleTrack(
  p: number,
  out: { pos: THREE.Vector3; look: THREE.Vector3 },
) {
  const u = pToU(p);
  posCurve.getPoint(u, out.pos);
  lookCurve.getPoint(u, out.look);
}

/**
 * Critically damped smoothing that is exact for any frame time (the "SmoothDamp" form from
 * Game Programming Gems 4, ch. 1.10). Unlike a fixed lerp or explicit Euler, it never jitters
 * when frames are uneven, and it carries velocity, so stops are soft.
 */
function smoothDamp(
  cur: number,
  target: number,
  vel: { v: number },
  time: number,
  dt: number,
) {
  const omega = 2 / time;
  const x = omega * dt;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = cur - target;
  const temp = (vel.v + omega * change) * dt;
  vel.v = (vel.v - omega * temp) * e;
  return target + (change + temp) * e;
}
function dampVec(
  cur: THREE.Vector3,
  target: THREE.Vector3,
  vel: { x: { v: number }; y: { v: number }; z: { v: number } },
  time: number,
  dt: number,
) {
  cur.set(
    smoothDamp(cur.x, target.x, vel.x, time, dt),
    smoothDamp(cur.y, target.y, vel.y, time, dt),
    smoothDamp(cur.z, target.z, vel.z, time, dt),
  );
}
const vel3 = () => ({ x: { v: 0 }, y: { v: 0 }, z: { v: 0 } });
const ease = (t: number) => t * t * (3 - 2 * t);

interface Layer {
  mesh: THREE.InstancedMesh;
  field: MemsField;
  z: number;
  x0: number;
  y0: number;
  sp: number; // cell spacing in world units
  dirty?: boolean; // moved (recycled): matrices must be rebuilt once
}

export default function World3D({ onReady }: { onReady?: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const frontHost = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: dpr < 1.5,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      onReady?.();
      return;
    }
    renderer.setPixelRatio(dpr);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);
    Object.assign(renderer.domElement.style, {
      width: "100%",
      height: "100%",
      display: "block",
    });

    const scene = new THREE.Scene();
    // The field must fade into the page, and the page colour depends on the OS scheme.
    // Read the tokens instead of hardcoding a light value (globals.css owns both palettes).
    const rootStyle = getComputedStyle(document.documentElement);
    const tokenColor = (name: string, fallback: number) => {
      const value = rootStyle.getPropertyValue(name).trim();
      return new THREE.Color(value || fallback);
    };
    scene.fog = new THREE.Fog(tokenColor("--color-bg", 0xeef3f2), 4, 22);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xbcd3cd, 2.2));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(4, 6, 5);
    scene.add(key);
    const rim = new THREE.PointLight(0x5eead4, 18, 12);
    rim.position.set(-3, 1.5, 2);
    scene.add(rim);

    // ---- Needle field: two layers of instanced thin capsules ----
    const needleGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 4, 1);
    needleGeo.translate(0, -0.5, 0); // pivot at the top: it hangs like a plumb line
    const needleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.6,
    });
    const layers: Layer[] = [];
    const makeLayer = (z: number, w: number, h: number, sp: number) => {
      const field = createField(w / sp, h / sp, 1); // field units = cells
      const n = field.cols * field.rows;
      // Own material per plane so each can fade by its distance to the camera.
      const mesh = new THREE.InstancedMesh(needleGeo, needleMat.clone(), n);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
      const layer: Layer = { mesh, field, z, x0: -w / 2, y0: h / 2, sp };
      layers.push(layer);
      return layer;
    };
    // Depth flight: the camera travels THROUGH stacked needle planes as you scroll (the
    // "camera moves through real Z depth" pattern of award-winning WebGL sites). Planes that
    // pass behind the camera are recycled to the far end, where fog hides the swap, so the
    // field is endless with a fixed budget (LAYERS x ~620 instances).
    const LAYERS = 6;
    const GAP = 4.5; // world units between planes
    for (let i = 0; i < LAYERS; i++) makeLayer(-1.2 - i * GAP, 22, 12.5, 0.62);
    // Resting needles are pale so body text in front stays easy to read; only moving ones gain colour.
    let ink = tokenColor("--color-needle", 0xb7c7c2);
    const teal = new THREE.Color(0x0f766e);
    const hot = new THREE.Color(0xd9622b);
    const col = new THREE.Color();
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, -1, 0);
    const dir = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();

    // ---- The companion phone: own canvas above the content (companion.ts) ----
    const front = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    front.setPixelRatio(dpr);
    front.outputColorSpace = THREE.SRGBColorSpace;
    front.toneMapping = THREE.ACESFilmicToneMapping;
    frontHost.current?.appendChild(front.domElement);
    Object.assign(front.domElement.style, {
      width: "100%",
      height: "100%",
      display: "block",
    });
    const companion = createCompanion();
    const { run } = demoSession();

    // The needle field dims behind sections that bring their own visuals (3D explainer, film).
    const busy = new Set<Element>();
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          if (e.intersectionRatio > 0.35) busy.add(e.target);
          else busy.delete(e.target);
        }
        el.style.opacity = busy.size ? "0.12" : "1";
      },
      { threshold: [0, 0.35, 0.6] },
    );
    // New content arriving: when a section enters, the field gets a short jolt (like setting
    // a phone down) and the camera eases in a little. Each section only once per entry.
    let pulseAt = -1e9;
    const seen = new WeakSet<Element>();
    const arrive = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          if (e.isIntersecting && !seen.has(e.target)) {
            seen.add(e.target);
            pulseAt = performance.now();
          } else if (!e.isIntersecting) seen.delete(e.target);
        }
      },
      { rootMargin: "0px 0px -30% 0px" },
    );
    for (const sec of document.querySelectorAll("main section"))
      arrive.observe(sec);
    for (const id of ["sensor", "demo"]) {
      const s = document.getElementById(id);
      if (s) io.observe(s);
    }

    // ---- Input: scroll progress, scroll acceleration, pointer ----
    const ptr = {
      nx: 0,
      ny: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      ax: 0,
      ay: 0,
      t: 0,
      has: false,
    };
    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      const dt = Math.max(0.008, (now - ptr.t) / 1000);
      ptr.nx = (e.clientX / window.innerWidth) * 2 - 1;
      ptr.ny = -((e.clientY / window.innerHeight) * 2 - 1);
      if (ptr.has) {
        const vx = (e.clientX - ptr.x) / dt;
        const vy = (e.clientY - ptr.y) / dt;
        ptr.ax = 0.6 * ptr.ax + 0.4 * ((vx - ptr.vx) / dt);
        ptr.ay = 0.6 * ptr.ay + 0.4 * ((vy - ptr.vy) / dt);
        ptr.vx = vx;
        ptr.vy = vy;
      }
      ptr.x = e.clientX;
      ptr.y = e.clientY;
      ptr.t = now;
      ptr.has = true;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    // Idle drift: after a few seconds without input the camera orbits slowly around its path
    // point. Small and slow on purpose: the page should breathe, not move under the text.
    let lastInput = performance.now();
    const markInput = () => {
      lastInput = performance.now();
    };
    window.addEventListener("pointermove", markInput, { passive: true });
    window.addEventListener("scroll", markInput, { passive: true });
    // Real phone gravity from the "Coba sekarang" section drives the needle field too.
    const ext = { ax: 0, ay: 0 };
    const onGravity = (e: Event) => {
      const d = (e as CustomEvent<{ gx: number; gy: number } | null>).detail;
      ext.ax = d ? -d.gx : 0;
      ext.ay = d ? G - d.gy : 0;
    };
    window.addEventListener("rehat:gravity", onGravity);

    let W = 1;
    let H = 1;
    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      renderer.setSize(W, H, false);
      front.setSize(W, H, false);
      companion.resize(W, H);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener("resize", resize);

    const track = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
    const camPos = new THREE.Vector3(0.6, 0.2, 7.2);
    const camLook = new THREE.Vector3(1.6, 0, 0);
    const camVel = vel3();
    const lookVel = vel3();
    const spVel = { v: 0 };
    const fovVel = { v: 0 };
    let sp = 0; // smoothed page progress: the camera follows this, not the raw scroll
    let fovNow = 38;
    let endK = 0;
    let flying = 0; // 0 = reader is still, 1 = scrolling: cards step forward only in motion
    const {
      cards,
      pump: pumpCards,
      dispose: disposeCards,
    } = createCards(
      scene,
      !window.matchMedia("(pointer: fine) and (min-width: 1024px)").matches,
    );
    const bgfx = createBgFx(scene);
    const cardLook = new THREE.Vector3();
    const tmpV = new THREE.Vector3();
    const ndc = new THREE.Vector3();
    const endPos = new THREE.Vector3();
    const endLook = new THREE.Vector3();
    const fog = scene.fog as THREE.Fog;
    // The toggle changes the tokens at runtime; refresh the two WebGL colours so the field
    // keeps fading into the page instead of staying in the palette it was created with.
    const themeObserver = new MutationObserver(() => {
      fog.color.copy(tokenColor("--color-bg", 0xeef3f2));
      ink = tokenColor("--color-needle", 0xb7c7c2);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    const TRAVEL = 40; // world units of Z travelled from top to bottom of the page
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane();
    const hit = new THREE.Vector3();
    const scr = { y: window.scrollY, v: 0, a: 0 };
    let last = 0;
    let raf = 0;
    let readySent = false;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const doc = document.documentElement;
      const p = Math.min(
        1,
        Math.max(0, window.scrollY / Math.max(1, doc.scrollHeight - H)),
      );
      const v = (scr.y - window.scrollY) / dt;
      scr.a = 0.75 * scr.a + 0.25 * ((v - scr.v) / dt);
      scr.v = v;
      scr.y = window.scrollY;

      // 1) Smooth the scroll itself (0.45 s), so wheel steps and trackpad noise never reach
      //    the camera as jerks. The page still scrolls natively; only the 3D view eases.
      sp = smoothDamp(sp, p, spVel, 0.45, dt);

      // 2) Where the path says the camera should be.
      sampleTrack(sp, track);
      track.pos.x += ptr.nx * 0.45;
      track.pos.y += ptr.ny * 0.25;
      const idleK = Math.min(1, Math.max(0, (now - lastInput - 3500) / 3000));
      if (idleK > 0) {
        const a = now / 7000;
        track.pos.x += Math.sin(a) * 0.9 * idleK;
        track.pos.y += Math.cos(a * 0.7) * 0.35 * idleK;
      }
      const pulse = Math.exp(-(now - pulseAt) / 350);
      track.pos.z -= pulse * 0.4;
      const travel = sp * TRAVEL;
      track.pos.z -= travel;
      track.look.z -= travel;

      // 3) Flying cards: place each on the path ahead of its section; the camera turns its
      //    head toward the card it is passing and slides a little to the other side.
      let best = 0;
      flying +=
        (Math.min(1, Math.abs(spVel.v) * 10) - flying) *
        (1 - Math.exp(-dt * 3));
      cardLook.set(0, 0, 0);
      let bestSide = 0;
      for (const [i, c] of cards.entries()) {
        const z = posCurve.getPoint(pToU(c.p), tmpV).z - c.p * TRAVEL - 6.8;
        // In the ending the right-hand stream fans out across the whole width (5 columns), so
        // the pulled-back view shows a wall of cards rather than one narrow column.
        const fanX = ((i % 5) - 2) * 2.9 + (c.ox - 0.7) * 0.6;
        c.base.set(
          c.side * (3.3 + c.ox) * (1 - endK) + fanX * endK,
          c.oy * (1 + endK * 0.6),
          z,
        );
        const bob = Math.sin(now / 1900 + c.seed) * 0.08;
        c.group.position.set(c.base.x, c.base.y + bob, c.base.z);
        c.group.rotation.set(
          Math.sin(now / 2600 + c.seed) * 0.04,
          -c.side * c.yaw,
          c.side * 0.035,
        );
        const dz = camPos.z - z;
        const w = Math.exp(-(((dz - 6.2) / 2.4) ** 2));
        if (w > best) {
          best = w;
          bestSide = c.side;
          cardLook.copy(c.group.position);
        }
        // Readability: cards fade in from the fog and out just before the camera reaches them.
        const near = Math.min(1, Math.max(0, (dz - 3.2) / 1.8));
        // Readability rule: a card is only visible while it sits in the outer part of the
        // screen. Projected towards the centre (where the text column is) it fades away.
        ndc.copy(c.group.position).project(camera);
        const edge = Math.min(1, Math.max(0, (Math.abs(ndc.x) - 0.66) / 0.22));
        // Cards exist only in motion: they fly past while you scroll and are gone while you read,
        // so they never sit behind text you are reading.
        c.sharp.opacity = 0.5 * flying * near * edge * (1 - endK);
        c.blur.opacity = 0.9 * endK;
      }
      if (best > 0.01) {
        track.look.lerp(cardLook, best * 0.2 * (0.4 + 0.6 * flying));
        track.pos.x -= bestSide * best * 0.5;
      }

      // 4) The ending: as the closing section scrolls in, the camera pulls far back and up,
      //    the fog opens, and every card is seen at once, out of focus, behind the quote.
      const outro = document.getElementById("penutup");
      endK = 0;
      if (outro && cards.length) {
        const r = outro.getBoundingClientRect();
        endK = ease(
          Math.min(
            1,
            Math.max(0, (H - r.top) / Math.max(1, r.height - H * 0.2)),
          ),
        );
        const first = cards[0].base.z;
        const lastZ = cards[cards.length - 1].base.z;
        const mid = (first + lastZ) / 2;
        endPos.set(Math.sin(now / 9000) * 1.5, 5.5, first + 9 + endK * 4);
        endLook.set(0, -0.5, mid);
        track.pos.lerp(endPos, endK);
        track.look.lerp(endLook, endK);
      }
      fog.near = 4 + endK * 16;
      fog.far = 22 + endK * 48;

      // 5) Chase the target with exact critically damped smoothing (0.32 s): fluid, no
      //    overshoot, frame-rate independent.
      dampVec(camPos, track.pos, camVel, 0.32, dt);
      dampVec(camLook, track.look, lookVel, 0.38, dt);
      camera.position.copy(camPos);
      camera.lookAt(camLook);
      // Speed reads as speed: FOV widens a little with (smoothed) scroll speed; slight bank.
      const speed = Math.min(1, Math.abs(spVel.v) * 2.2);
      fovNow = smoothDamp(fovNow, 38 + speed * 12 + endK * 6, fovVel, 0.4, dt);
      if (Math.abs(camera.fov - fovNow) > 0.01) {
        camera.fov = fovNow;
        camera.updateProjectionMatrix();
      }
      camera.rotateZ(-ptr.nx * 0.03 - camVel.x.v * 0.015);
      // Recycle planes that went behind the camera to the far end of the stack.
      for (const L of layers) {
        const z0 = L.z;
        while (L.z > camera.position.z + 0.5) L.z -= LAYERS * GAP;
        while (L.z < camera.position.z - LAYERS * GAP + 0.5)
          L.z += LAYERS * GAP;
        if (L.z !== z0) L.dirty = true;
      }

      companion.update(now, dt, frameAt(run, now % run.durationMs), ptr);

      // Needles: pointer acceleration projected into each layer as a local input.
      ray.setFromCamera(new THREE.Vector2(ptr.nx, ptr.ny), camera);
      const PX = 1 / 900;
      const clamp = (x: number) => Math.max(-25, Math.min(25, x));
      for (const L of layers) {
        const sp = L.sp;
        // Budget: planes beyond the fog are hidden; far planes keep their last pose and only
        // the near ones (where the pointer and detail are visible) run the physics each frame.
        const dz = camera.position.z - L.z;
        L.mesh.visible = dz > 0.9 && dz < 22;
        // Fade a plane in as the camera approaches it from far, and out just before the camera
        // passes through it, so needles never fill the screen as thick blurry bars.
        (L.mesh.material as THREE.MeshBasicMaterial).opacity =
          0.6 * Math.min(1, Math.max(0, (dz - 0.9) / 2.2)) * (1 - endK * 0.75);
        if (!L.mesh.visible || (dz > 12 && !L.dirty)) continue;
        L.dirty = false;
        plane.set(new THREE.Vector3(0, 0, 1), -L.z);
        const got = ptr.has && ray.ray.intersectPlane(plane, hit);
        const px = got ? (hit.x - L.x0) / sp : -1e6;
        const py = got ? (L.y0 - hit.y) / sp : -1e6;
        // The phone also acts on the field: its swing is a local source around it.
        stepField(
          L.field,
          {
            ax: ext.ax + Math.sin(now / 1700) * 0.25,
            ay:
              ext.ay +
              Math.max(-3, Math.min(3, scr.a * PX * 0.4)) +
              pulse * 2.2 * Math.sin((now - pulseAt) / 60),
            px,
            py,
            pax: clamp(ptr.ax * PX),
            pay: clamp(ptr.ay * PX),
            radius: 3.2,
          },
          dt,
        );
        const { cols, rows } = L.field;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const i = r * cols + c;
            const rd = readingAt(L.field, c, r, G);
            dir
              .set(-rd.fx, rd.fy, Math.sin(c * 0.7 + now / 1300) * 0.6 * 0.3)
              .normalize();
            q.setFromUnitVectors(up, dir);
            pos.set(L.x0 + c * sp, L.y0 - r * sp, L.z);
            const dev = Math.min(1, Math.hypot(rd.fx, rd.fy + G) / 6);
            scl.set(1, sp * (0.55 + dev * 0.5), 1);
            m4.compose(pos, q, scl);
            L.mesh.setMatrixAt(i, m4);
            col
              .copy(ink)
              .lerp(teal, Math.min(1, dev * 2.2))
              .lerp(hot, Math.max(0, dev - 0.5) * 2);
            L.mesh.setColorAt(i, col);
          }
        }
        L.mesh.instanceMatrix.needsUpdate = true;
        if (L.mesh.instanceColor) L.mesh.instanceColor.needsUpdate = true;
      }
      ptr.ax *= 0.85;
      ptr.ay *= 0.85;

      pumpCards();
      bgfx.update({
        now,
        camera,
        flying,
        endK,
        sincePulse: now - pulseAt,
        cards,
      });
      renderer.render(scene, camera);
      front.render(companion.scene, companion.camera);
      if (!readySent) {
        readySent = true;
        onReady?.();
      }
    };
    raf = requestAnimationFrame(tick);
    const onVis = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (!document.hidden) raf = requestAnimationFrame(tick);
    };
    document.addEventListener("visibilitychange", onVis);
    renderer.domElement.addEventListener("webglcontextlost", () =>
      cancelAnimationFrame(raf),
    );

    return () => {
      io.disconnect();
      themeObserver.disconnect();
      disposeCards();
      bgfx.dispose();
      arrive.disconnect();
      companion.dispose();
      front.dispose();
      front.domElement.remove();
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointermove", markInput);
      window.removeEventListener("scroll", markInput);
      window.removeEventListener("rehat:gravity", onGravity);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) for (const x of mat) x.dispose();
        else mat?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [onReady]);

  // Two layers: the needle field behind the content, the companion phone above it (it docks in
  // boxes the sections leave empty, and in the header). Neither takes pointer events.
  return (
    <>
      <div
        ref={host}
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-700"
      />
      <div
        ref={frontHost}
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[60]"
      />
    </>
  );
}
