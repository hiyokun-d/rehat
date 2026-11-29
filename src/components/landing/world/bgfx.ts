// Background gimmicks for the 3D world, all themed on what Rehat actually does (a phone's
// motion sensor checking angles against a therapist's limit). Everything is quiet while the
// reader is still and comes alive with scroll speed, so it never competes with text.
//
// 1. Dust: ~500 points drifting around the camera; they stretch the sense of depth.
// 2. Sensor axes: little x/y/z gizmos (same colours as the sensor section) turning slowly,
//    as if the world itself were being measured.
// 3. Angle traces: far-away waveforms scrolling sideways against a dashed limit line; any part
//    above the line turns orange (a breach), the rest stays teal. Illustrative shapes only.
// 4. Threads: thin lines linking flying cards along each side. Faint in flight; at the ending they
//    draw the whole page as one connected chain behind the quote.
// 5. Arrival ring: when a section arrives, a ring expands ahead of the camera.
//
// Cost: 4 draw calls + 1 per gizmo, a few hundred vertices updated per frame. No textures.
import * as THREE from "three";
import type { FlyCard } from "./cards";

const DUST = 500;
const GIZMOS = 8;
const TRACES = 3;
const TRACE_N = 160;
const MAX_CARDS = 64;

const C_X = new THREE.Color(0xd9622b);
const C_Y = new THREE.Color(0x2f6fd6);
const C_Z = new THREE.Color(0x169a6b);
const C_OK = new THREE.Color(0x0f766e);
const C_BAD = new THREE.Color(0xd9622b);

export function createBgFx(scene: THREE.Scene) {
  const disposables: { dispose(): void }[] = [];

  // 1. Dust -----------------------------------------------------------------------------
  const dustPos = new Float32Array(DUST * 3);
  const dustSeed = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 16;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 9;
    dustPos[i * 3 + 2] = -Math.random() * 24;
    dustSeed[i] = Math.random() * 100;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0x5b8a80,
    size: 0.035,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);
  disposables.push(dustGeo, dustMat);

  // 2. Sensor axes gizmos -----------------------------------------------------------------
  const axisGeo = new THREE.BufferGeometry();
  axisGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1],
      3,
    ),
  );
  axisGeo.setAttribute(
    "color",
    new THREE.Float32BufferAttribute(
      [
        ...C_X.toArray(),
        ...C_X.toArray(),
        ...C_Y.toArray(),
        ...C_Y.toArray(),
        ...C_Z.toArray(),
        ...C_Z.toArray(),
      ],
      3,
    ),
  );
  const axisMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.5,
  });
  const dotGeo = new THREE.SphereGeometry(0.05, 10, 8);
  const dotMat = new THREE.MeshBasicMaterial({
    color: 0x0b1f1c,
    transparent: true,
    opacity: 0.6,
  });
  disposables.push(axisGeo, axisMat, dotGeo, dotMat);
  const gizmos = Array.from({ length: GIZMOS }, (_, i) => {
    const g = new THREE.Group();
    g.add(
      new THREE.LineSegments(axisGeo, axisMat),
      new THREE.Mesh(dotGeo, dotMat),
    );
    g.scale.setScalar(0.35 + (i % 3) * 0.15);
    scene.add(g);
    return {
      g,
      x: (i % 2 ? -1 : 1) * (4.5 + ((i * 1.3) % 2.5)),
      y: ((i * 0.77) % 1.6) * 2 - 1.6,
      z: -i * 3.4,
      spin: new THREE.Vector3(0.21 + i * 0.03, 0.33 - i * 0.02, 0.12),
    };
  });

  // 3. Angle traces -----------------------------------------------------------------------
  const traces = Array.from({ length: TRACES }, (_, k) => {
    const pos = new Float32Array(TRACE_N * 3);
    const col = new Float32Array(TRACE_N * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.4,
    });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    const limGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(1, 0, 0),
    ]);
    const limMat = new THREE.LineDashedMaterial({
      color: 0xb42318,
      dashSize: 0.18,
      gapSize: 0.14,
      transparent: true,
      opacity: 0.35,
    });
    const lim = new THREE.Line(limGeo, limMat);
    lim.frustumCulled = false;
    scene.add(line, lim);
    disposables.push(geo, mat, limGeo, limMat);
    return {
      line,
      lim,
      pos,
      col,
      geo,
      width: 14 + k * 4,
      y: [-2.6, 2.9, -3.4][k],
      dz: 14 + k * 5,
      speed: 0.6 + k * 0.25,
      phase: k * 2.1,
    };
  });

  // 4. Threads between consecutive cards -------------------------------------------------------
  const threadPos = new Float32Array(MAX_CARDS * 2 * 3);
  const threadGeo = new THREE.BufferGeometry();
  threadGeo.setAttribute("position", new THREE.BufferAttribute(threadPos, 3));
  const threadMat = new THREE.LineBasicMaterial({
    color: 0x0f766e,
    transparent: true,
    opacity: 0,
  });
  const threads = new THREE.LineSegments(threadGeo, threadMat);
  threads.frustumCulled = false;
  scene.add(threads);
  disposables.push(threadGeo, threadMat);

  // 5. Arrival ring ---------------------------------------------------------------------------
  const ringGeo = new THREE.RingGeometry(0.98, 1, 96);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x0f766e,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  scene.add(ring);
  disposables.push(ringGeo, ringMat);

  const fwd = new THREE.Vector3();

  const update = (o: {
    now: number;
    camera: THREE.PerspectiveCamera;
    /** 0 = still, 1 = scrolling. */
    flying: number;
    /** 0..1, how far into the ending. */
    endK: number;
    /** ms since the last section arrival. */
    sincePulse: number;
    cards: FlyCard[];
  }) => {
    const { now, camera, flying, endK } = o;
    const cz = camera.position.z;
    const t = now / 1000;
    const live = 0.35 + 0.65 * flying;

    // Dust: recycle points that fall behind (or too far ahead of) the camera.
    for (let i = 0; i < DUST; i++) {
      const j = i * 3;
      let z = dustPos[j + 2];
      if (z > cz + 1) z -= 24;
      else if (z < cz - 23) z += 24;
      dustPos[j + 2] = z;
      dustPos[j] += Math.sin(t * 0.3 + dustSeed[i]) * 0.0015;
      dustPos[j + 1] += Math.cos(t * 0.27 + dustSeed[i]) * 0.0012;
    }
    dustGeo.attributes.position.needsUpdate = true;
    dustMat.size = 0.035 + flying * 0.025;
    dustMat.opacity = 0.3 + flying * 0.3;

    // Gizmos: recycle along the path, spin faster while scrolling.
    for (const gz of gizmos) {
      while (gz.z > cz + 1) gz.z -= GIZMOS * 3.4;
      while (gz.z < cz - GIZMOS * 3.4 + 1) gz.z += GIZMOS * 3.4;
      gz.g.position.set(gz.x, gz.y + Math.sin(t * 0.5 + gz.z) * 0.15, gz.z);
      gz.g.rotation.x += gz.spin.x * 0.016 * (0.4 + 2.5 * flying);
      gz.g.rotation.y += gz.spin.y * 0.016 * (0.4 + 2.5 * flying);
      gz.g.rotation.z += gz.spin.z * 0.016 * (0.4 + 2.5 * flying);
    }
    axisMat.opacity = 0.25 + 0.35 * flying;
    dotMat.opacity = axisMat.opacity;

    // Traces: a rep-like wave scrolling sideways; above the dashed limit it turns orange.
    for (const tr of traces) {
      const z = cz - tr.dz;
      const lim = 0.62;
      for (let i = 0; i < TRACE_N; i++) {
        const u = i / (TRACE_N - 1);
        const ph = u * 9 - t * tr.speed + tr.phase;
        const a =
          ((1 - Math.cos(ph)) / 2) *
          (0.75 + 0.35 * Math.sin(ph * 0.23 + tr.phase));
        tr.pos[i * 3] = (u - 0.5) * tr.width;
        tr.pos[i * 3 + 1] = tr.y + a * 1.1;
        tr.pos[i * 3 + 2] = z;
        const c = a > lim ? C_BAD : C_OK;
        tr.col[i * 3] = c.r;
        tr.col[i * 3 + 1] = c.g;
        tr.col[i * 3 + 2] = c.b;
      }
      tr.geo.attributes.position.needsUpdate = true;
      tr.geo.attributes.color.needsUpdate = true;
      tr.lim.position.set(0, tr.y + lim * 1.1, z);
      tr.lim.scale.x = tr.width / 2;
      tr.lim.computeLineDistances();
      (tr.line.material as THREE.LineBasicMaterial).opacity =
        (0.18 + 0.3 * live) * (1 - endK * 0.6);
      (tr.lim.material as THREE.LineDashedMaterial).opacity =
        (0.15 + 0.2 * live) * (1 - endK * 0.6);
    }

    // Threads: consecutive cards linked; the whole chain shows at the ending.
    const n = Math.min(o.cards.length, MAX_CARDS);
    let k = 0;
    // All cards sit on the right, so linking each to the next gives one calm rail.
    for (let i = 0; i + 1 < n; i++) {
      const a = o.cards[i].group.position;
      const b = o.cards[i + 1].group.position;
      threadPos.set([a.x, a.y, a.z, b.x, b.y, b.z], k);
      k += 6;
    }
    threadGeo.setDrawRange(0, k / 3);
    threadGeo.attributes.position.needsUpdate = true;
    threadMat.opacity = 0.12 * flying * (1 - endK) + 0.2 * endK;

    // Arrival ring: 0.9 s expansion ahead of the camera.
    const rk = o.sincePulse / 900;
    if (rk < 1 && endK < 0.5) {
      camera.getWorldDirection(fwd);
      ring.position.copy(camera.position).addScaledVector(fwd, 7);
      ring.quaternion.copy(camera.quaternion);
      ring.scale.setScalar(0.6 + rk * 4.5);
      ringMat.opacity = 0.22 * (1 - rk) * (1 - rk);
      ring.visible = true;
    } else ring.visible = false;
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };
  return { update, dispose };
}
