/**
 * 3D view of one action across the simulated keyboard (C4–C5). Meshes are built
 * from the visual spec (mm, body frames) and moved from the physics snapshot through
 * the same forward kinematics as the simulation.
 *
 * Matrices are not recomputed every frame (`matrixAutoUpdate` is off): whatever moves
 * a node here calls `updateMatrix()` itself, and only notes whose state changed are posed.
 *
 * The part meshes are not drawn themselves: PartBatches draws them a material at a time,
 * so whatever moves a mesh also passes it to `batches.sync()`. The springs and straps of
 * every note are one set of line segments.
 */
import * as THREE from 'three';
import type { ActionSpec } from '../spec/types';
import type { ActionVisual, DynamicLink, MaterialId, P2, VisualPrim } from '../spec/visual';
import { Dynamics } from '../physics/dynamics';
import { buildModel, type RegulationValues } from '../physics/model';
import { NOTES, isBlack, snapshotStride } from '../physics/simulation';
import { MaterialLibrary, type MaterialMode } from './materials';
import { PartBatches, type PartLook } from './partBatches';
import { castsShadow, coilPoints, crankGeometry, isTinyPrim, primGeometry, profileGeometry } from './primitives';

export const ACTION_PITCH = 14; // mm between the actions of adjacent notes
/** Full piano keyboard (A0–C8), for the case, rails and static rows. */
export const PIANO_FIRST = 21;
export const PIANO_LAST = 108;
const WHITE_WIDTH = 23.5;
const BLACK_OFFSETS: Record<number, number> = { 1: -2, 3: 2, 6: -3, 8: 0, 10: 3 };
const WHITE_INDEX: Record<number, number> = { 0: 0, 2: 1, 4: 2, 5: 3, 7: 4, 9: 5, 11: 6 };

export interface PartMeshData {
  part: string;
  note: number;
  mat: MaterialId;
  prim?: VisualPrim;
  playable?: boolean;
}

export function noteZ(note: number): number {
  return (note - 66) * ACTION_PITCH;
}

/** Centre of the key cap on the keyboard (mm). */
export function keyboardZ(note: number): number {
  const pc = ((note % 12) + 12) % 12;
  const octave = Math.floor((note - 60) / 12);
  if (pc in WHITE_INDEX) return (WHITE_INDEX[pc] + 7 * octave - 3.5) * WHITE_WIDTH;
  const left = WHITE_INDEX[pc - 1] + 7 * octave;
  return (left - 3) * WHITE_WIDTH + BLACK_OFFSETS[pc];
}

interface NoteNodes {
  note: number;
  root: THREE.Group;
  bodies: THREE.Group[];
  strings: THREE.Group;
  /** Every mesh of the note (bodies, key top, per-note parts, strings). */
  meshes: THREE.Mesh[];
  links: { link: DynamicLink; pts: THREE.Vector3[] }[];
  /** First float of the note's segments in the shared link-line positions. */
  linkStart: number;
}

const LINK_COLORS: Record<DynamicLink['kind'], number> = { coil: 0x8c939a, strap: 0x6b1f1a };

export class ActionView {
  readonly group = new THREE.Group();
  readonly materials = new MaterialLibrary();
  private readonly notes: NoteNodes[] = [];
  private readonly meshes: THREE.Mesh[] = [];
  private readonly followers: { obj: THREE.Object3D; prim: VisualPrim; base: THREE.Vector3 }[] = [];
  private readonly pedalNodes: { obj: THREE.Object3D; pedal: 'sustain' | 'soft'; base: THREE.Vector3 }[] = [];
  private readonly kin: Dynamics;
  private readonly stride: number;
  private selectedNote = 66;
  private selectedPart: string | null = null;
  private hoverPart: string | null = null;
  private xray = false;
  private focusMode = true;
  /** +1 when the camera looks from the high-note side, -1 from the low-note side. */
  private cameraSide = 1;
  /** Whole-piano view: no fading of notes in front of the selected one. */
  private far = false;
  private reg: RegulationValues;
  private readonly actionShift = new THREE.Group();
  /** Last snapshot slice drawn for each note, to skip notes that did not move. */
  private readonly drawn: (Float32Array | null)[] = [];
  private readonly batches: PartBatches;
  private readonly linkLines: THREE.LineSegments;
  private readonly linkA = new THREE.Vector3();
  private readonly linkB = new THREE.Vector3();

  constructor(
    readonly spec: ActionSpec,
    readonly visual: ActionVisual,
    reg: RegulationValues,
  ) {
    this.reg = reg;
    this.kin = new Dynamics(buildModel(spec, reg, { note: 60, black: false }));
    this.stride = snapshotStride(spec);
    // Static nodes: updateMatrix() once so their world matrix is computed when first drawn.
    this.group.matrixAutoUpdate = false;
    this.group.updateMatrix();
    this.actionShift.matrixAutoUpdate = false;
    this.actionShift.updateMatrix();
    this.group.add(this.actionShift);
    for (const note of NOTES) this.notes.push(this.buildNote(note));
    this.buildSpanning();
    // The keyboard-wide rails (note -1) are few and switch between two lengths: drawn as they are.
    this.batches = new PartBatches(this.group, this.notes.flatMap((n) => n.meshes), this.materials);
    this.linkLines = this.buildLinkLines();
    this.applyRegulation(reg);
    this.refreshMaterials();
  }

  private addMesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, data: PartMeshData): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, this.materials.get(data.mat));
    mesh.userData = data;
    // Read by PartBatches too: casters and the rest go into separate batches.
    mesh.castShadow = data.prim ? castsShadow(data.prim) : data.part === 'keytop';
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    parent.add(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  private addPrim(parent: THREE.Object3D, prim: VisualPrim, note: number, spanZ?: readonly [number, number]): THREE.Mesh {
    const mesh = this.addMesh(parent, primGeometry(prim, spanZ), { part: prim.part, note, mat: prim.mat, prim });
    if (prim.follow) this.followers.push({ obj: mesh, prim, base: mesh.position.clone() });
    if (prim.pedal) this.pedalNodes.push({ obj: mesh, pedal: prim.pedal, base: mesh.position.clone() });
    return mesh;
  }

  private buildNote(note: number): NoteNodes {
    const first = this.meshes.length;
    const root = new THREE.Group();
    root.position.z = noteZ(note);
    root.matrixAutoUpdate = false;
    root.updateMatrix();
    this.actionShift.add(root);
    const bodies = this.spec.bodies.map((b) => {
      const g = new THREE.Group();
      g.name = b.id;
      g.matrixAutoUpdate = false;
      root.add(g);
      for (const prim of this.visual.bodies[b.id] ?? []) {
        const mesh = this.addPrim(g, prim, note);
        if (b.id === this.spec.landmarks.key && prim.kind === 'profile') {
          crankGeometry(mesh.geometry, keyboardZ(note) - noteZ(note), this.visual.keyCrank.from, this.visual.keyCrank.to);
        }
      }
      if (b.id === this.spec.landmarks.key) this.addKeytop(g, note);
      return g;
    });
    for (const prim of this.visual.perNote) this.addPrim(root, prim, note);
    const strings = this.buildStrings(note);
    this.group.add(strings);
    const links = this.visual.links.map((link) => ({
      link,
      pts: Array.from({ length: link.kind === 'coil' ? 40 : 2 }, () => new THREE.Vector3()),
    }));
    return { note, root, bodies, strings, meshes: this.meshes.slice(first), links, linkStart: 0 };
  }

  /** The springs and straps of every note as one set of segments (under actionShift, like the notes). */
  private buildLinkLines(): THREE.LineSegments {
    const vertices = this.notes.reduce((s, n) => s + n.links.reduce((t, l) => t + 2 * (l.pts.length - 1), 0), 0);
    const colors = new Float32Array(vertices * 3);
    const c = new THREE.Color();
    let k = 0;
    for (const n of this.notes) {
      n.linkStart = k * 3;
      for (const l of n.links) {
        c.set(LINK_COLORS[l.link.kind]);
        for (let i = 0; i < 2 * (l.pts.length - 1); i++) c.toArray(colors, 3 * k++);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true }));
    lines.frustumCulled = false;
    lines.matrixAutoUpdate = false;
    lines.updateMatrix();
    this.actionShift.add(lines);
    return lines;
  }

  private addKeytop(keyGroup: THREE.Group, note: number): void {
    const black = isBlack(note);
    const pts = black ? this.visual.keytop.black : this.visual.keytop.white;
    const half = black ? 5.6 : 11.2;
    const dz = keyboardZ(note) - noteZ(note);
    const geo = profileGeometry(pts, dz - half, dz + half);
    this.addMesh(keyGroup, geo, { part: 'keytop', note, mat: black ? 'keyBlack' : 'keyWhite', playable: true });
  }

  private buildStrings(note: number): THREE.Group {
    const g = new THREE.Group();
    const s = this.visual.string;
    const n = this.spec.strings.find((x) => x.note === note)?.unison ?? 3;
    for (let i = 0; i < n; i++) {
      const prim: VisualPrim = { kind: 'rod', part: 'string', mat: 'string', a: s.a as P2, b: s.b as P2, r: s.r, zc: (i - (n - 1) / 2) * s.spacing };
      this.addMesh(g, primGeometry(prim), { part: 'string', note, mat: 'string' });
    }
    g.position.z = noteZ(note);
    g.matrixAutoUpdate = false;
    g.updateMatrix();
    return g;
  }

  /** Rails exist twice: the simulated octave's length (close views) and the full keyboard (whole piano). */
  private readonly shortRails: THREE.Mesh[] = [];
  private readonly fullRails: THREE.Mesh[] = [];

  private buildSpanning(): void {
    const short: [number, number] = [noteZ(NOTES[0]) - ACTION_PITCH, noteZ(NOTES[NOTES.length - 1]) + ACTION_PITCH];
    const full: [number, number] = [noteZ(PIANO_FIRST) - ACTION_PITCH, noteZ(PIANO_LAST) + ACTION_PITCH];
    for (const prim of this.visual.spanning) {
      this.shortRails.push(this.addPrim(this.group, prim, -1, short));
      const long = this.addPrim(this.group, prim, -1, full);
      long.visible = false;
      this.fullRails.push(long);
    }
  }

  /** Move followers (screws, buttons, rails) to their regulated positions. */
  applyRegulation(reg: RegulationValues): void {
    this.reg = reg;
    for (const f of this.followers) {
      const fo = f.prim.follow!;
      const def = this.spec.regulation.find((r) => r.id === fo.param);
      const u = (reg[fo.param] ?? def?.factory ?? 0) - (def?.baseline ?? 0);
      f.obj.position.set(f.base.x + fo.dir[0] * fo.perUnit * u, f.base.y + fo.dir[1] * fo.perUnit * u, f.base.z);
      f.obj.updateMatrix();
    }
    this.batches.sync(this.followers.map((f) => f.obj));
    this.kin.setModel(buildModel(this.spec, reg, { note: 60, black: false }));
    this.drawn.fill(null);
  }

  applyPedals(sustain: number, soft: number): void {
    const L = this.spec.landmarks;
    for (const p of this.pedalNodes) {
      const v = p.pedal === 'sustain' ? sustain : soft;
      const t = p.pedal === 'sustain' ? L.sustainTravel : L.softTravel;
      p.obj.position.set(p.base.x + t[0] * 1000 * v, p.base.y + t[1] * 1000 * v, p.base.z);
      p.obj.updateMatrix();
      this.batches.sync([p.obj]);
    }
    // Grand una corda: the whole keyboard and action shift sideways.
    const shift = L.softFeature === null ? soft * this.spec.unaCordaShift * 1000 : 0;
    if (shift === this.actionShift.position.z) return;
    this.actionShift.position.z = shift;
    this.actionShift.updateMatrix();
    for (const n of this.notes) n.root.updateMatrixWorld();
    // Batched instances are placed relative to the whole view, so the shift moves them all.
    this.batches.sync(this.meshes);
  }

  /** Pose the bodies of every note whose state changed (stride = joints + string + depth per note). */
  update(data: Float32Array): void {
    const kin = this.kin;
    const nb = this.spec.bodies.length;
    const dir = this.spec.landmarks.strikeDir;
    this.notes.forEach((n, i) => {
      const o = i * this.stride;
      const slice = data.subarray(o, o + this.stride);
      const last = this.drawn[i];
      if (last && last.every((v, k) => v === slice[k])) return;
      this.drawn[i] = Float32Array.from(slice);
      for (let j = 0; j < nb; j++) kin.q[j] = data[o + j];
      kin.kinematics();
      n.bodies.forEach((g, j) => {
        g.position.set(kin.px[j] * 1000, kin.py[j] * 1000, 0);
        g.rotation.z = kin.phi[j];
        g.updateMatrix();
      });
      const s = data[o + nb] * 1000;
      n.strings.position.set(dir[0] * s, dir[1] * s, noteZ(n.note));
      n.strings.updateMatrix();
      this.batches.sync(n.meshes);
      this.updateLinks(n);
    });
  }

  private linkPoint(end: DynamicLink['a'], n: NoteNodes, out: THREE.Vector3, z: number): void {
    if (end.body === 'ground') {
      out.set(end.p[0], end.p[1], z);
      return;
    }
    const g = n.bodies[this.spec.bodies.findIndex((b) => b.id === end.body)];
    out.set(end.p[0], end.p[1], z).applyMatrix4(g.matrix);
  }

  /** Rewrite a note's springs and straps in the shared segments (body matrices must be current). */
  private updateLinks(n: NoteNodes): void {
    const pos = this.linkLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const out = pos.array as Float32Array;
    const z = noteZ(n.note);
    const { linkA: a, linkB: b } = this;
    let k = n.linkStart;
    const put = (p: THREE.Vector3): void => {
      out[k++] = p.x;
      out[k++] = p.y;
      out[k++] = p.z + z;
    };
    for (const l of n.links) {
      this.linkPoint(l.link.a, n, a, l.link.z);
      this.linkPoint(l.link.b, n, b, l.link.z);
      if (l.link.kind === 'coil') coilPoints(a, b, 7, 1.4, l.pts);
      else {
        l.pts[0].copy(a);
        l.pts[1].copy(b);
      }
      for (let i = 0; i < l.pts.length - 1; i++) {
        put(l.pts[i]);
        put(l.pts[i + 1]);
      }
    }
    pos.needsUpdate = true;
  }

  /** One label anchor per part of a note: the part's first mesh centre, in its parent frame. */
  labelAnchors(note: number): { part: string; object: THREE.Object3D; local: THREE.Vector3 }[] {
    const seen = new Set<string>();
    const out: { part: string; object: THREE.Object3D; local: THREE.Vector3 }[] = [];
    for (const m of this.meshes) {
      const d = m.userData as PartMeshData;
      if (d.note !== note || seen.has(d.part) || !m.parent) continue;
      seen.add(d.part);
      m.geometry.computeBoundingBox();
      const c = m.geometry.boundingBox!.getCenter(new THREE.Vector3()).add(m.position);
      out.push({ part: d.part, object: m.parent, local: c });
    }
    return out;
  }

  pickables(): THREE.Object3D[] {
    return this.meshes;
  }

  setSelection(note: number, part: string | null): void {
    this.selectedNote = note;
    this.selectedPart = part;
    this.refreshMaterials();
  }

  setHover(part: string | null): void {
    if (part === this.hoverPart) return;
    this.hoverPart = part;
    this.refreshMaterials();
  }

  /** Notes between the camera and the selected note are faded; called every frame. */
  setCameraZ(z: number): void {
    const side = z >= noteZ(this.selectedNote) ? 1 : -1;
    if (side !== this.cameraSide) {
      this.cameraSide = side;
      this.refreshMaterials();
    }
  }

  setFar(far: boolean): void {
    if (far === this.far) return;
    this.far = far;
    for (const m of this.shortRails) m.visible = !far;
    for (const m of this.fullRails) m.visible = far;
    this.refreshMaterials();
  }

  /** Offset (mm) of a primitive that follows a regulation value. */
  private followOffset(prim: VisualPrim): [number, number] {
    const fo = prim.follow;
    if (!fo) return [0, 0];
    const def = this.spec.regulation.find((r) => r.id === fo.param);
    const u = (this.reg[fo.param] ?? def?.factory ?? 0) - (def?.baseline ?? 0);
    return [fo.dir[0] * fo.perUnit * u, fo.dir[1] * fo.perUnit * u];
  }

  /**
   * Geometry of one note's action at a given pose (joint angles `q`), in the note's
   * frame, without the key: used to draw the static rows of the other 75 notes.
   */
  restGeometry(q: ArrayLike<number>): { geometry: THREE.BufferGeometry; mat: MaterialId }[] {
    const kin = this.kin;
    for (let j = 0; j < this.spec.bodies.length; j++) kin.q[j] = q[j];
    kin.kinematics();
    const out: { geometry: THREE.BufferGeometry; mat: MaterialId }[] = [];
    const m = new THREE.Matrix4();
    this.spec.bodies.forEach((b, j) => {
      if (b.id === this.spec.landmarks.key) return;
      m.makeRotationZ(kin.phi[j]).setPosition(kin.px[j] * 1000, kin.py[j] * 1000, 0);
      for (const prim of this.visual.bodies[b.id] ?? []) {
        if (isTinyPrim(prim)) continue;
        const [ox, oy] = this.followOffset(prim);
        out.push({ geometry: primGeometry(prim, undefined, true).translate(ox, oy, 0).applyMatrix4(m), mat: prim.mat });
      }
    });
    for (const prim of this.visual.perNote) {
      if (isTinyPrim(prim)) continue;
      const [ox, oy] = this.followOffset(prim);
      out.push({ geometry: primGeometry(prim, undefined, true).translate(ox, oy, 0), mat: prim.mat });
    }
    return out;
  }

  setViewMode(opts: { xray?: boolean; focus?: boolean }): void {
    if (opts.xray !== undefined) this.xray = opts.xray;
    if (opts.focus !== undefined) this.focusMode = opts.focus;
    this.refreshMaterials();
  }

  /**
   * Give every mesh its material for the current selection, hover and view mode, and draw it
   * accordingly: highlighted parts by their own mesh, the others in their batch.
   */
  private refreshMaterials(): void {
    for (const m of this.meshes) {
      const d = m.userData as PartMeshData;
      const sameNote = d.note === this.selectedNote || d.note === -1;
      let look: PartLook = 'own';
      if (d.part === this.selectedPart && sameNote) m.material = this.materials.highlight(d.mat, 'selected');
      else if (d.part === this.hoverPart && sameNote) m.material = this.materials.highlight(d.mat, 'hover');
      else {
        let mode: MaterialMode = 'normal';
        const inFront = d.note >= 0 && (d.note - this.selectedNote) * this.cameraSide > 0;
        if (this.xray && d.part !== this.selectedPart) mode = 'xray';
        else if (this.focusMode && !this.far && inFront) mode = 'xray';
        m.material = this.materials.get(d.mat, mode);
        look = mode === 'xray' ? 'xray' : 'normal';
      }
      this.batches.setLook(m, look);
    }
  }

  /** World position (mm) of a part of a note (centre of its first mesh), or null. */
  partPoint(note: number, part: string): THREE.Vector3 | null {
    const a = this.labelAnchors(note).find((x) => x.part === part);
    if (!a) return null;
    a.object.updateWorldMatrix(true, false);
    return a.object.localToWorld(a.local.clone());
  }

  /** World position (mm) of the focus point of a note, for the camera. */
  focusPoint(note: number): THREE.Vector3 {
    return new THREE.Vector3(this.visual.focus[0], this.visual.focus[1], noteZ(note));
  }

  dispose(): void {
    for (const m of this.meshes) m.geometry.dispose();
    this.batches.dispose();
    this.linkLines.geometry.dispose();
    (this.linkLines.material as THREE.Material).dispose();
    this.materials.dispose();
    this.group.removeFromParent();
  }
}
