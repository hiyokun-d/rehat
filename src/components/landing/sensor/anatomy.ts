// Procedural arm for the 3D explainer: no downloaded model (no licence, no megabytes on a slow
// network), yet shaped like a limb instead of a stack of capsules.
//
// Segment LENGTHS follow the classic body-segment ratios to standing height H from Drillis &
// Contini (1966), as tabulated in Winter, "Biomechanics and Motor Control of Human Movement":
// upper arm 0.186 H, forearm 0.146 H, hand 0.108 H, shoulder width 0.259 H.
// ASSUMPTION: these ratios are quoted from the commonly reproduced table; we did not re-check
// them against the book. They only set the drawing's proportions, nothing is measured with them.
//
// Segment SHAPES are radius profiles along each segment (deltoid cap, biceps belly, the
// brachioradialis bulge below the elbow, tapering to a narrow wrist), revolved with
// LatheGeometry and squashed slightly front-to-back, because limbs are not round. These
// profiles are drawn by eye from surface anatomy: an illustration, not anthropometric data.
import * as THREE from "three";

/** Scene units per unit of standing height: chosen so the upper arm is 0.9 units long. */
export const H = 0.9 / 0.186;
export const LEN = {
  upperArm: 0.186 * H,
  forearm: 0.146 * H,
  hand: 0.108 * H,
  shoulderWidth: 0.259 * H,
};

/** Radius / segment length at fractions t of the segment (0 = proximal end). */
const PROFILE = {
  upperArm: [
    [0, 0.13],
    [0.08, 0.17], // deltoid cap
    [0.22, 0.165],
    [0.42, 0.145],
    [0.58, 0.15], // biceps belly
    [0.82, 0.125],
    [1, 0.11], // elbow
  ],
  forearm: [
    [0, 0.135],
    [0.16, 0.165], // brachioradialis / flexor mass
    [0.4, 0.14],
    [0.7, 0.105],
    [0.92, 0.085],
    [1, 0.09], // wrist
  ],
  hand: [
    [0, 0.17],
    [0.25, 0.22],
    [0.6, 0.2],
    [0.85, 0.15],
    [1, 0.04],
  ],
} as const;

/**
 * A smooth limb segment hanging from its proximal end at the origin along −Y.
 * `flatten` squashes the cross-section in Z (front-back) to make it elliptical.
 */
export function limb(
  kind: keyof typeof PROFILE,
  length: number,
  mat: THREE.Material,
  flatten = 0.86,
) {
  const prof = PROFILE[kind];
  const curve = new THREE.SplineCurve(
    prof.map(([t, r]) => new THREE.Vector2(r * length, -t * length)),
  );
  const pts = curve.getPoints(28);
  // Close the ends so the lathe has caps (radius 0 at both ends).
  pts.unshift(new THREE.Vector2(0.0001, pts[0].y + 0.001));
  pts.push(new THREE.Vector2(0.0001, pts[pts.length - 1].y - 0.001));
  // Lathe expects the profile bottom-to-top (increasing y) for outward-facing normals.
  const geo = new THREE.LatheGeometry(pts.reverse(), 28);
  geo.scale(1, 1, flatten);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/** Torso + neck + head, roughly proportioned, centred on x = −shoulderWidth/2 from the shoulder. */
export function torso(mat: THREE.Material) {
  const g = new THREE.Group();
  const prof: [number, number][] = [
    [0.02, 0.55],
    [0.2, 0.52],
    [0.3, 0.45], // chest
    [0.32, 0.1],
    [0.3, -0.25],
    [0.27, -0.6], // waist
    [0.3, -0.95],
    [0.02, -1.0],
  ];
  const curve = new THREE.SplineCurve(
    prof.map(([r, y]) => new THREE.Vector2(r, y)),
  );
  const geo = new THREE.LatheGeometry(curve.getPoints(30).reverse(), 32);
  geo.scale(1.25, 1, 0.72);
  geo.computeVertexNormals();
  const body = new THREE.Mesh(geo, mat);
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, 0.2, 16),
    mat,
  );
  neck.position.y = 0.62;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 18), mat);
  head.scale.set(0.9, 1.15, 1);
  head.position.y = 0.92;
  g.add(body, neck, head);
  return g;
}

/** Clay-like skin material: soft, slightly glossy, neutral (not a skin tone on purpose). */
export function clay(color = 0xd5dfdb) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.55,
    sheen: 0.6,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(0xffffff),
    clearcoat: 0.15,
  });
}
