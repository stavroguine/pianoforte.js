/** Builds Three.js geometry for the visual primitives (mm units, part's local frame). */
import * as THREE from 'three';
import type { P2, VisualPrim } from '../spec/visual';

export function profileGeometry(pts: readonly P2[], z0: number, z1: number, lite = false): THREE.BufferGeometry {
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const depth = Math.max(0.05, z1 - z0);
  if (lite) {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 3 });
    return g.translate(0, 0, z0);
  }
  const bevel = Math.min(0.35, depth / 6);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: depth - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 6,
  });
  g.translate(0, 0, z0 + bevel);
  return g;
}

export function discGeometry(c: P2, r: number, z0: number, z1: number, segments = 24): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, Math.max(0.05, z1 - z0), segments);
  g.rotateX(Math.PI / 2);
  g.translate(c[0], c[1], (z0 + z1) / 2);
  return g;
}

/** Cylinder between two points of the plane, centred on zc. */
export function rodGeometry(a: P2, b: P2, r: number, zc: number, segments = 14): THREE.BufferGeometry {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  const g = new THREE.CylinderGeometry(r, r, Math.max(0.05, len), segments);
  g.rotateZ(Math.atan2(dy, dx) - Math.PI / 2);
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, zc);
  return g;
}

/**
 * Geometry of a primitive; `spanZ` replaces the z range of keyboard-wide parts.
 * `lite` gives a low-detail version for the static rows of the whole piano.
 */
export function primGeometry(p: VisualPrim, spanZ?: readonly [number, number], lite = false): THREE.BufferGeometry {
  const z = spanZ ?? (p.kind === 'rod' ? [p.zc, p.zc] : p.z);
  switch (p.kind) {
    case 'profile':
      return profileGeometry(p.pts, z[0], z[1], lite);
    case 'disc':
      return discGeometry(p.c, p.r, z[0], z[1], lite ? 10 : 24);
    case 'rod':
      return rodGeometry(p.a, p.b, p.r, p.zc, lite ? 5 : 14);
  }
}

/** Smallest part (mm across, in the action plane) that casts a shadow: each caster costs a draw call in the shadow pass. */
const MIN_SHADOW_SIZE = 25;
/** Thinnest rod (mm radius) that casts a shadow: wires and strings would only cast hairlines. */
const MIN_SHADOW_ROD = 1.5;

/** Whether a primitive is large enough for its shadow to be worth drawing. */
export function castsShadow(p: VisualPrim): boolean {
  switch (p.kind) {
    case 'profile': {
      const xs = p.pts.map((q) => q[0]);
      const ys = p.pts.map((q) => q[1]);
      return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) >= MIN_SHADOW_SIZE;
    }
    case 'disc':
      return 2 * p.r >= MIN_SHADOW_SIZE;
    case 'rod':
      return p.r >= MIN_SHADOW_ROD && Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) >= MIN_SHADOW_SIZE;
  }
}

/** Primitives too small to matter in the static rows (pins, screws, thin wires). */
export function isTinyPrim(p: VisualPrim): boolean {
  return (p.kind === 'disc' && p.r < 2) || (p.kind === 'rod' && p.r < 1.3);
}

/** Shear the front of a key towards its keyboard position (z offset grows from x0 to x1). */
export function crankGeometry(g: THREE.BufferGeometry, dz: number, x0: number, x1: number): void {
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const t = Math.min(1, Math.max(0, (x - x0) / (x1 - x0)));
    pos.setZ(i, pos.getZ(i) + dz * t * t * (3 - 2 * t));
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
}

/** Coil spring polyline between two points (in the plane), as a flat zig-zag. */
export function coilPoints(a: THREE.Vector3, b: THREE.Vector3, turns: number, radius: number, out: THREE.Vector3[]): void {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  dir.normalize();
  const side = new THREE.Vector3(-dir.y, dir.x, 0);
  const n = out.length - 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const phase = Math.sin(t * turns * Math.PI * 2);
    const edge = i === 0 || i === n ? 0 : 1;
    out[i].copy(a).addScaledVector(dir, t * len).addScaledVector(side, phase * radius * edge);
    out[i].z += Math.cos(t * turns * Math.PI * 2) * radius * 0.6 * edge;
  }
}
