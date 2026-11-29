"use client";
// WebGL scene for the sensor explainer. Loaded with next/dynamic only on capable devices with a
// decent connection (useTier); everyone else sees Scene2D with the same content.
// Geometry is deliberately low-poly and the pixel ratio capped: the scene must stay smooth on
// mid-range phones. It renders only when the parent calls render() (parent pauses off-screen).
//
// Pose model (see phoneReadingFor in src/lib/landing/sim.ts for the matching sensor reading):
// the moving segment pivots about world X by φ = −θ. Phone basis is set with makeBasis so the
// screen (phone z) faces out (+X) and the top of the phone (phone y) points to the proximal joint.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { clay, LEN, limb, torso } from "./anatomy";
import { type Anchors, type Drive, type SceneHandle, SHOW_FROM } from "./types";

const COL = {
  ink: 0x0b1f1c,
  teal: 0x0f766e,
  x: 0xeb6834,
  y: 0x2a78d6,
  z: 0x1baf7a,
  table: 0xe9e4d8,
};

function arrow(dir: THREE.Vector3, len: number, color: number, opacity = 1) {
  const a = new THREE.ArrowHelper(
    dir.clone().normalize(),
    new THREE.Vector3(),
    len,
    color,
    len * 0.18,
    len * 0.1,
  );
  for (const m of [a.line.material, a.cone.material] as THREE.Material[]) {
    m.transparent = opacity < 1;
    m.opacity = opacity;
    m.depthTest = false;
  }
  a.renderOrder = 10;
  return a;
}

/** One arm rig: a pivot that rotates, and a phone mount inside it with axes, g0 and gyro ring. */
function buildRig(
  kind: Drive["exercise"],
  mats: Record<string, THREE.Material>,
) {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  const mount = new THREE.Group();
  root.add(pivot);
  pivot.add(mount);

  // Anatomical limbs (sensor/anatomy.ts): lengths from segment-to-height ratios, muscle-shaped.
  const sw = LEN.shoulderWidth;
  if (kind === "shoulder-flexion") {
    const body = torso(mats.body);
    body.position.set(-sw / 2 - 0.05, -0.55, 0);
    root.add(body);
    const upper = limb("upperArm", LEN.upperArm, mats.skin);
    const fore = limb("forearm", LEN.forearm, mats.skin);
    fore.position.y = -LEN.upperArm;
    const hand = limb("hand", LEN.hand, mats.skin, 0.45);
    hand.position.y = -LEN.upperArm - LEN.forearm;
    pivot.add(upper, fore, hand);
    mount.position.set(0.17, -0.45, 0);
    mount.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(
        new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(1, 0, 0),
      ),
    );
  } else {
    const table = new THREE.Mesh(
      new RoundedBoxGeometry(1.6, 0.06, 2.8, 2, 0.03),
      mats.table,
    );
    table.position.set(-0.1, -0.17, 0);
    // Upper arm resting on the table: proximal end at the shoulder, lying along +Z to the elbow.
    const upper = limb("upperArm", LEN.upperArm, mats.skin);
    upper.rotation.x = -Math.PI / 2;
    upper.position.z = -LEN.upperArm;
    const body = torso(mats.body);
    body.position.set(-sw / 2 - 0.05, 0.05, -LEN.upperArm - 0.15);
    root.add(table, upper, body);
    const fore = limb("forearm", LEN.forearm, mats.skin);
    fore.rotation.x = -Math.PI / 2;
    const hand = limb("hand", LEN.hand, mats.skin, 0.45);
    hand.rotation.x = -Math.PI / 2;
    hand.position.z = LEN.forearm;
    pivot.add(fore, hand);
    mount.position.set(0.12, 0, 0.36);
    mount.quaternion.setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(1, 0, 0),
      ),
    );
  }

  // Straps (one-hand velcro bands) around the segment under the phone.
  for (const dz of [-0.16, 0.16]) {
    const shoulderEx = kind === "shoulder-flexion";
    const strap = new THREE.Mesh(
      new THREE.TorusGeometry(shoulderEx ? 0.145 : 0.105, 0.016, 6, 28),
      mats.ink,
    );
    strap.scale.set(1, 1, 0.86);
    if (shoulderEx) {
      strap.rotation.x = Math.PI / 2;
      strap.position.set(0, -0.45 + dz, 0);
    } else strap.position.set(0, 0, 0.36 + dz);
    pivot.add(strap);
  }

  // Phone body + live screen (in the mount's local frame: x right, y top, z out of the screen).
  const phone = new THREE.Mesh(
    new RoundedBoxGeometry(0.3, 0.6, 0.045, 3, 0.04),
    mats.ink,
  );
  const screenCanvas = document.createElement("canvas");
  screenCanvas.width = 128;
  screenCanvas.height = 256;
  const tex = new THREE.CanvasTexture(screenCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.54),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  screen.position.z = 0.024;
  mount.add(phone, screen);

  const axes = new THREE.Group();
  axes.add(
    arrow(new THREE.Vector3(1, 0, 0), 0.5, COL.x),
    arrow(new THREE.Vector3(0, 1, 0), 0.6, COL.y),
    arrow(new THREE.Vector3(0, 0, 1), 0.5, COL.z),
  );
  mount.add(axes);

  // g0: the gravity direction seen in the phone at calibration (θ = 0), glued to the phone.
  const g0Local =
    kind === "shoulder-flexion"
      ? new THREE.Vector3(0, -1, 0)
      : new THREE.Vector3(1, 0, 0);
  const g0 = arrow(g0Local, 0.75, COL.teal, 0.75);
  mount.add(g0);

  // Gyro ring around phone z (the axis it rotates about), with an arrow head.
  const gyro = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: COL.z,
    transparent: true,
    opacity: 0.9,
    depthTest: false,
  });
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.012, 6, 40, Math.PI * 1.4),
    ringMat,
  );
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 10), ringMat);
  const endA = Math.PI * 1.4;
  head.position.set(0.26 * Math.cos(endA), 0.26 * Math.sin(endA), 0);
  head.rotation.z = endA;
  gyro.add(ring, head);
  gyro.position.z = 0.05;
  gyro.renderOrder = 11;
  mount.add(gyro);

  return {
    root,
    pivot,
    mount,
    axes,
    g0,
    g0Local,
    gyro,
    ringMat,
    screenCanvas,
    tex,
  };
}

function drawScreen(c: HTMLCanvasElement, deg: number) {
  const ctx = c.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#0b1f1c";
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = "#24453f";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(64, 120, 40, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = "#5eead4";
  ctx.beginPath();
  ctx.arc(64, 120, 40, Math.PI, Math.PI + (Math.min(180, deg) / 180) * Math.PI);
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "600 30px ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.fillText(`${Math.round(deg)}°`, 64, 170);
  ctx.fillStyle = "#5eead4";
  ctx.font = "500 13px ui-sans-serif, sans-serif";
  ctx.fillText("REHAT", 64, 40);
}

export default function Scene3D({
  handleRef,
  onFail,
}: {
  handleRef: React.RefObject<SceneHandle | null>;
  /** WebGL refused (blocked, lost, out of memory): the parent falls back to the SVG scene. */
  onFail: () => void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const dpr = window.devicePixelRatio || 1;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: dpr < 2,
        alpha: true,
        powerPreference: "low-power",
      });
    } catch {
      onFail();
      return;
    }
    renderer.domElement.addEventListener("webglcontextlost", () => onFail());
    renderer.setPixelRatio(Math.min(dpr, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xc9d8d3, 2.4));
    const sun = new THREE.DirectionalLight(0xffffff, 1.8);
    sun.position.set(3, 5, 4);
    scene.add(sun);

    const mats: Record<string, THREE.Material> = {
      skin: clay(),
      body: clay(0xe4ebe8),
      ink: new THREE.MeshStandardMaterial({
        color: COL.ink,
        roughness: 0.4,
        metalness: 0.2,
      }),
      table: new THREE.MeshStandardMaterial({
        color: COL.table,
        roughness: 0.95,
      }),
    };
    const rigs = {
      "shoulder-flexion": buildRig("shoulder-flexion", mats),
      "elbow-flexion": buildRig("elbow-flexion", mats),
    } as const;
    for (const r of Object.values(rigs)) scene.add(r.root);

    // World-space helpers that follow the phone: gravity g and the θ arc between g and g0.
    const gArrow = arrow(new THREE.Vector3(0, -1, 0), 0.75, COL.ink);
    scene.add(gArrow);
    const ARC_N = 32;
    const arcGeo = new THREE.BufferGeometry();
    arcGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array((ARC_N + 1) * 3), 3),
    );
    const arcLine = new THREE.Line(
      arcGeo,
      new THREE.LineBasicMaterial({ color: COL.x, depthTest: false }),
    );
    arcLine.renderOrder = 12;
    scene.add(arcLine);

    let w = 1;
    let h = 1;
    const ro = new ResizeObserver(() => {
      w = el.clientWidth || 1;
      h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    });
    ro.observe(el);

    const v = new THREE.Vector3();
    const phonePos = new THREE.Vector3();
    const project = (p: THREE.Vector3) => {
      v.copy(p).project(camera);
      return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    };
    let lastScreenDeg = -1;

    handleRef.current = {
      render(d: Drive): Anchors {
        const rig = rigs[d.exercise];
        for (const [k, r] of Object.entries(rigs))
          r.root.visible = k === d.exercise;
        const th = (d.thetaDeg * Math.PI) / 180;
        rig.pivot.rotation.x = -th;

        // Camera: oblique from the front-right so the screen (facing +X) and the sagittal
        // movement are both visible. Portrait screens move the camera back to fit the figure.
        const shoulder = d.exercise === "shoulder-flexion";
        const target = shoulder
          ? new THREE.Vector3(0, -0.45, 0.3)
          : new THREE.Vector3(0, 0.15, -0.1);
        const az = ((62 + d.yawDeg) * Math.PI) / 180;
        const el2 = (14 * Math.PI) / 180;
        const r = (shoulder ? 6.0 : 5.6) * Math.max(1, 0.95 / camera.aspect);
        camera.position.set(
          target.x + r * Math.sin(az) * Math.cos(el2),
          target.y + r * Math.sin(el2),
          target.z + r * Math.cos(az) * Math.cos(el2),
        );
        camera.lookAt(target);

        rig.root.updateMatrixWorld(true);
        rig.mount.getWorldPosition(phonePos);

        rig.axes.visible = d.stage >= SHOW_FROM.axes;
        gArrow.visible = d.stage >= SHOW_FROM.g;
        gArrow.position.copy(phonePos);
        rig.g0.visible = d.stage >= SHOW_FROM.g0;
        arcLine.visible = d.stage >= SHOW_FROM.arc && d.thetaDeg > 1;
        rig.gyro.visible = d.stage >= SHOW_FROM.gyro;
        rig.ringMat.opacity =
          0.25 + Math.min(0.75, Math.abs(d.omegaDegS) / 120);
        rig.gyro.scale.setScalar(d.omegaDegS >= 0 ? 1 : -1);

        // Arc from g (down) to g0 (down rotated with the segment) in the plane of motion.
        const pos = arcGeo.attributes.position as THREE.BufferAttribute;
        const R = 0.42;
        for (let i = 0; i <= ARC_N; i++) {
          const a = (i / ARC_N) * th;
          pos.setXYZ(
            i,
            phonePos.x,
            phonePos.y - R * Math.cos(a),
            phonePos.z + R * Math.sin(a),
          );
        }
        pos.needsUpdate = true;

        const deg = Math.round(d.thetaDeg);
        if (deg !== lastScreenDeg) {
          lastScreenDeg = deg;
          drawScreen(rig.screenCanvas, deg);
          rig.tex.needsUpdate = true;
        }

        renderer.render(scene, camera);

        const local = (x: number, y: number, z: number) =>
          rig.mount.localToWorld(new THREE.Vector3(x, y, z));
        return {
          phone: project(phonePos),
          g: project(phonePos.clone().add(new THREE.Vector3(0, -0.75, 0))),
          g0: project(
            local(
              rig.g0Local.x * 0.75,
              rig.g0Local.y * 0.75,
              rig.g0Local.z * 0.75,
            ),
          ),
          arc: project(
            new THREE.Vector3(
              phonePos.x,
              phonePos.y - R * Math.cos(th / 2),
              phonePos.z + R * Math.sin(th / 2),
            ),
          ),
          gyro: project(
            local(
              0.26 * Math.cos(0.7 * Math.PI),
              0.26 * Math.sin(0.7 * Math.PI),
              0.05,
            ),
          ),
          ax: project(local(0.55, 0, 0)),
          ay: project(local(0, 0.66, 0)),
          az: project(local(0, 0, 0.55)),
        };
      },
    };

    return () => {
      handleRef.current = null;
      ro.disconnect();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) for (const x of mat) x.dispose();
        else mat?.dispose();
      });
      for (const r of Object.values(rigs)) r.tex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [handleRef, onFail]);

  return <div ref={mountRef} className="absolute inset-0 touch-pan-y" />;
}
