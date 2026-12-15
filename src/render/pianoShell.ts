/**
 * The opened instrument around the simulated octave: case, lid, soundboard, plate,
 * all 88 strings, the full keyboard and the static action rows of the 75 other
 * notes (instanced, at rest). Grand: Steinway Model B proportions (211 × 148 cm).
 * Upright: Yamaha U1 proportions (121 cm high, 153 cm wide), upper panel removed.
 *
 * In close views the case and the rows on the camera's side fade out so they never
 * hide the action being studied.
 */
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ActionId } from '../spec/types';
import type { MaterialId } from '../spec/visual';
import { NOTES, isBlack } from '../physics/simulation';
import { type ActionView, PIANO_FIRST, PIANO_LAST, keyboardZ, noteZ } from './actionView';
import type { MaterialLibrary } from './materials';

const SIMULATED = new Set(NOTES);
const CASE_Z0 = -763;
const CASE_Z1 = 717;
const KEYS_Z0 = keyboardZ(PIANO_FIRST) - 11.75;
const KEYS_Z1 = keyboardZ(PIANO_LAST) + 11.75;
const CLOSE_DISTANCE = 2600;
const FLOOR_Y = -700;

type FadeGroup = 'case';

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** Extrude a shape drawn in (x, z) downwards from yTop by `height`. */
function extrudeDown(shape: THREE.Shape, yTop: number, height: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 24 });
  g.rotateX(Math.PI / 2);
  g.translate(0, yTop, 0);
  return g;
}

function signedArea(p: THREE.Vector2[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const q = p[(i + 1) % p.length];
    a += p[i].x * q.y - q.x * p[i].y;
  }
  return a / 2;
}

/** Move every vertex of a closed polygon inwards by d (mitre-free approximation). */
function offsetInward(pts: THREE.Vector2[], d: number): THREE.Vector2[] {
  const sign = signedArea(pts) > 0 ? 1 : -1;
  const n = pts.length;
  return pts.map((p, i) => {
    const t1 = p.clone().sub(pts[(i - 1 + n) % n]).normalize();
    const t2 = pts[(i + 1) % n].clone().sub(p).normalize();
    const nrm = new THREE.Vector2(-(t1.y + t2.y), t1.x + t2.x).normalize().multiplyScalar(sign * d);
    return p.clone().add(nrm);
  });
}

function dedupe(pts: THREE.Vector2[]): THREE.Vector2[] {
  const out = pts.filter((p, i) => i === 0 || p.distanceTo(pts[i - 1]) > 1e-3);
  if (out.length > 1 && out[0].distanceTo(out[out.length - 1]) < 1e-3) out.pop();
  return out;
}

/** Top view of a Model B case in (x towards the player, z towards the treble). */
function grandOutline(): THREE.Vector2[] {
  const s = new THREE.Shape();
  s.moveTo(262, CASE_Z0);
  s.lineTo(-1580, CASE_Z0);
  s.quadraticCurveTo(-1848, CASE_Z0, -1848, -520);
  s.quadraticCurveTo(-1848, -250, -1560, -140);
  s.bezierCurveTo(-1150, 30, -650, 560, -250, CASE_Z1);
  s.lineTo(262, CASE_Z1);
  return dedupe(s.getPoints(40));
}

/** Where the grand's rim arms (and the lid) stop: the back of the cheek blocks, as on the real case. */
const RIM_FRONT_X = -80;
const RIM_WIDTH = 55;

/**
 * Cut the closed case outline open at the keyboard end. The outline starts at the bass front
 * corner and ends at the treble front corner; both are moved back to x = xFront.
 */
function openAtFront(outer: THREE.Vector2[], xFront: number): THREE.Vector2[] {
  const n = outer.length;
  return [new THREE.Vector2(xFront, outer[0].y), ...outer.slice(1, n - 1), new THREE.Vector2(xFront, outer[n - 1].y)];
}

/** The rim as a U-shaped band: tail and both sides, open where the keyboard and action come out. */
function openRim(outer: THREE.Vector2[], width: number, xFront: number): THREE.Shape {
  const n = outer.length;
  const inner = offsetInward(outer, width);
  const outside = openAtFront(outer, xFront);
  const inside = [new THREE.Vector2(xFront, outer[0].y + width), ...inner.slice(1, n - 1), new THREE.Vector2(xFront, outer[n - 1].y - width)];
  return new THREE.Shape([...outside, ...inside.reverse()]);
}

function stringLength(action: ActionId, note: number): number {
  const c4 = action === 'grand' ? 0.62 : 0.53;
  const max = action === 'grand' ? 1.62 : 1.08;
  return Math.min(max, Math.max(0.05, c4 * 2 ** (-((note - 60) * 0.92) / 12)));
}

function unison(note: number): number {
  return note < 30 ? 1 : note < 49 ? 2 : 3;
}

export class PianoShell {
  readonly group = new THREE.Group();
  /** Case parts: hidden in close views so they never stand between the camera and the action. */
  private readonly casing: THREE.Object3D[] = [];
  /** Static rows and keys, hidden on the camera's side in close views. */
  private readonly rows: { mesh: THREE.Object3D; group: 'bass' | 'treble' }[] = [];
  private rowsBuilt = false;
  private mode = '';

  constructor(
    readonly action: ActionId,
    private readonly mats: MaterialLibrary,
  ) {
    if (action === 'grand') this.buildGrand();
    else this.buildUpright();
    this.buildKeyboardCase();
    this.buildStrings();
  }

  private add(geo: THREE.BufferGeometry, mat: MaterialId, fade?: FadeGroup, parent: THREE.Object3D = this.group): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, this.mats.get(mat));
    if (fade) this.casing.push(mesh);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private buildGrand(): void {
    const outer = grandOutline();
    const inner = offsetInward(outer, RIM_WIDTH);
    this.add(extrudeDown(openRim(outer, RIM_WIDTH, RIM_FRONT_X), 215, 335), 'lacquer', 'case');

    const clip = (pts: THREE.Vector2[], xMax: number): THREE.Vector2[] => dedupe(pts.map((p) => new THREE.Vector2(Math.min(p.x, xMax), p.y)));
    this.add(extrudeDown(new THREE.Shape(clip(inner, -300)), 60, 8), 'spruce', 'case');
    const plate = new THREE.Shape(clip(offsetInward(inner, 20), -340));
    for (const [x, z, rx, rz] of [[-720, -380, 170, 95], [-1150, -430, 150, 85], [-930, 120, 150, 70], [-560, 250, 110, 70]]) {
      plate.holes.push(new THREE.Path().absellipse(x, z, rx, rz, 0, Math.PI * 2, true, 0));
    }
    this.add(extrudeDown(plate, 165, 16), 'castIron', 'case');
    this.add(box(-150, -70, 182, 196, CASE_Z0 + 55, CASE_Z1 - 55), 'castIron', 'case');

    // Lid, hinged on the bass spine, propped open.
    const lidPts = openAtFront(outer, RIM_FRONT_X).map((p) => new THREE.Vector2(p.x, p.y - CASE_Z0));
    const lid = new THREE.Group();
    lid.position.set(0, 215, CASE_Z0);
    lid.rotation.x = -0.6;
    this.group.add(lid);
    this.add(extrudeDown(new THREE.Shape(lidPts), 18, 18), 'lacquer', 'case', lid);
    const zrel = 380 - CASE_Z0;
    const top = new THREE.Vector3(-750, 215 + zrel * Math.sin(0.6), CASE_Z0 + zrel * Math.cos(0.6));
    this.add(this.rod(new THREE.Vector3(-750, 215, 380), top, 10), 'lacquer', 'case');

    for (const [x, z] of [[120, -690], [120, 640], [-1560, -330]]) {
      this.add(new THREE.CylinderGeometry(42, 32, 540, 20).translate(x, -390, z), 'lacquer', 'case');
      this.add(new THREE.SphereGeometry(28, 16, 12).translate(x, FLOOR_Y + 28, z), 'brass', 'case');
    }
    this.add(box(150, 190, -650, -120, -70, 24), 'lacquer', 'case');
    for (const z of [-70, -23, 24]) this.add(box(150, 320, -668, -655, z - 11, z + 11), 'brass', 'case');
  }

  private buildUpright(): void {
    this.add(box(-345, 70, FLOOR_Y, 515, CASE_Z0, CASE_Z0 + 22), 'lacquer', 'case');
    this.add(box(-345, 70, FLOOR_Y, 515, CASE_Z1 - 22, CASE_Z1), 'lacquer', 'case');
    const lid = new THREE.Group();
    lid.position.set(-345, 515, 0);
    lid.rotation.z = 0.45;
    this.group.add(lid);
    this.add(box(0, 415, 0, 20, CASE_Z0, CASE_Z1), 'lacquer', 'case', lid);
    this.add(box(-345, -325, -650, 500, CASE_Z0 + 22, CASE_Z1 - 22), 'spruce', 'case');
    const plate = new THREE.Shape([
      new THREE.Vector2(-(CASE_Z1 - 40), -640), new THREE.Vector2(-(CASE_Z0 + 40), -640),
      new THREE.Vector2(-(CASE_Z0 + 40), 470), new THREE.Vector2(-(CASE_Z1 - 40), 470),
    ]);
    for (const [z, y, rz, ry] of [[-350, -250, 200, 260], [250, -150, 230, 220], [-150, 250, 260, 120]]) {
      plate.holes.push(new THREE.Path().absellipse(-z, y, rz, ry, 0, Math.PI * 2, true, 0));
    }
    const pg = new THREE.ExtrudeGeometry(plate, { depth: 16, bevelEnabled: false, curveSegments: 24 });
    pg.rotateY(Math.PI / 2);
    pg.translate(-262, 0, 0);
    this.add(pg, 'castIron', 'case');
    this.add(box(-262, -200, 470, 500, CASE_Z0 + 40, CASE_Z1 - 40), 'castIron', 'case');
    this.add(box(48, 70, -650, -120, CASE_Z0 + 22, CASE_Z1 - 22), 'lacquer', 'case');
    this.add(box(-345, 70, FLOOR_Y, FLOOR_Y + 30, CASE_Z0, CASE_Z1), 'lacquer', 'case');
    for (const z0 of [CASE_Z0, CASE_Z1 - 60]) this.add(box(70, 330, FLOOR_Y, FLOOR_Y + 60, z0, z0 + 60), 'lacquer', 'case');
    for (const z of [-90, -23, 44]) this.add(box(60, 170, -688, -676, z - 12, z + 12), 'brass', 'case');
  }

  private buildKeyboardCase(): void {
    this.add(box(-260, 262, -120, -46, CASE_Z0, CASE_Z1), 'lacquer', 'case');
    this.add(box(232, 266, -46, -6, KEYS_Z0 - 5, KEYS_Z1 + 5), 'lacquer', 'case');
    this.add(box(-80, 266, -46, 45, CASE_Z0, KEYS_Z0 - 5), 'lacquer', 'case');
    this.add(box(-80, 266, -46, 45, KEYS_Z1 + 5, CASE_Z1), 'lacquer', 'case');
  }

  private rod(a: THREE.Vector3, b: THREE.Vector3, r: number): THREE.BufferGeometry {
    const len = a.distanceTo(b);
    const g = new THREE.CylinderGeometry(r, r, len, 12);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    g.applyQuaternion(q);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    return g.translate(mid.x, mid.y, mid.z);
  }

  /** Every string of the instrument except the simulated octave (drawn by the action view). */
  private buildStrings(): void {
    const steel: number[] = [];
    const copper: number[] = [];
    for (let n = PIANO_FIRST; n <= PIANO_LAST; n++) {
      if (SIMULATED.has(n)) continue;
      const L = stringLength(this.action, n) * 1000;
      const u = unison(n);
      const target = n < 45 ? copper : steel;
      for (let i = 0; i < u; i++) {
        const z = noteZ(n) + (i - (u - 1) / 2) * 2.3;
        if (this.action === 'grand') {
          const xa = -219.6 + 0.12 * L;
          target.push(xa, 171.1, z, xa - L, 171.1, z);
        } else {
          const top = 262 + 0.125 * L;
          target.push(-223.5, top, z, -223.5, Math.max(-600, top - L), z);
        }
      }
    }
    for (const [pts, color] of [[steel, 0xb9bfc5], [copper, 0xa8683a]] as const) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const m = new THREE.LineBasicMaterial({ color });
      this.group.add(new THREE.LineSegments(g, m));
    }
  }

  /** Static rows of the other notes, at the pose `q` (taken from a key at rest). */
  buildRows(view: ActionView, q: ArrayLike<number>): void {
    if (this.rowsBuilt) return;
    this.rowsBuilt = true;
    const parts = view.restGeometry(q);
    const byMat = new Map<MaterialId, THREE.BufferGeometry[]>();
    for (const p of parts) {
      const g = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry;
      byMat.set(p.mat, [...(byMat.get(p.mat) ?? []), g]);
    }
    const bass = range(PIANO_FIRST, NOTES[0] - 1);
    const treble = range(NOTES[NOTES.length - 1] + 1, PIANO_LAST);
    const m = new THREE.Matrix4();
    for (const [mat, geos] of byMat) {
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      for (const [notes, group] of [[bass, 'bass'], [treble, 'treble']] as const) {
        const inst = new THREE.InstancedMesh(merged, this.mats.get(mat), notes.length);
        notes.forEach((n, i) => inst.setMatrixAt(i, m.makeTranslation(0, 0, noteZ(n))));
        this.addRow(inst, group);
      }
    }
    this.buildStaticKeys(q[0], bass, 'bass');
    this.buildStaticKeys(q[0], treble, 'treble');
  }

  private addRow(mesh: THREE.Object3D, group: 'bass' | 'treble'): void {
    this.rows.push({ mesh, group });
    this.group.add(mesh);
    this.mode = '';
  }

  private buildStaticKeys(keyAngle: number, notes: number[], group: 'bass' | 'treble'): void {
    const stick = new THREE.BoxGeometry(438.5, 21, 11).translate(-1.75, 10.5, 0);
    const white = new THREE.BoxGeometry(151.5, 5.1, 22.5).translate(152.75, 23.55, 0);
    const black = new THREE.BoxGeometry(92, 12, 11.2).translate(132, 27, 0);
    const rot = new THREE.Matrix4().makeRotationZ(keyAngle);
    const at = (z: number): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(0, 0, z).multiply(rot);
    const sticks = new THREE.InstancedMesh(stick, this.mats.get('maple'), notes.length);
    notes.forEach((n, i) => sticks.setMatrixAt(i, at(noteZ(n))));
    this.addRow(sticks, group);
    for (const [geo, mat, isB] of [[white, 'keyWhite', false], [black, 'keyBlack', true]] as const) {
      const list = notes.filter((n) => isBlack(n) === isB);
      const inst = new THREE.InstancedMesh(geo, this.mats.get(mat), list.length);
      list.forEach((n, i) => inst.setMatrixAt(i, at(keyboardZ(n))));
      this.addRow(inst, group);
    }
  }

  /** Hide the case and the static rows in close views. Returns true in the whole-piano view. */
  update(camera: THREE.Camera, target: THREE.Vector3): boolean {
    const close = camera.position.distanceTo(target) < CLOSE_DISTANCE;
    const mode = close ? 'close' : 'far';
    if (mode !== this.mode) {
      this.mode = mode;
      // Close views show only the simulated octave (plus strings): clearer sections.
      for (const m of this.casing) m.visible = !close;
      for (const r of this.rows) r.mesh.visible = !close;
    }
    return !close;
  }

  /**
   * Whole-piano view: target authored in instrument coordinates, camera offset in world space
   * (where the treble is at −z). Both views look from the treble side, where the grand's lid opens.
   */
  pianoView(): { target: THREE.Vector3; offset: THREE.Vector3 } {
    return this.action === 'grand'
      ? { target: new THREE.Vector3(-800, 80, -23), offset: new THREE.Vector3(3400, 2500, -4300) }
      : { target: new THREE.Vector3(-120, -60, -23), offset: new THREE.Vector3(3900, 1400, -2900) };
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments) o.geometry.dispose();
    });
    this.group.removeFromParent();
  }
}

function range(a: number, b: number): number[] {
  return Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
}
