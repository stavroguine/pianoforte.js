/**
 * Draws the action's many small parts in a few draw calls.
 *
 * Each part mesh stays in the scene graph, where picking, labels and the per-mesh logic
 * (materials, regulation, pedals) use it, but on a layer the camera does not draw
 * (PROXY_LAYER). What is drawn instead is a BatchedMesh per material, shadow casting and
 * look: an opaque one and an x-ray one, each holding an instance of every mesh of that
 * material that casts a shadow (or of every one that does not). A mesh is shown in at most
 * one of them, or drawn by itself (back on the camera's layer) when it is highlighted.
 *
 * Instance matrices are the meshes' local matrices composed up to `parent`, under which the
 * batches sit. Callers keep those local matrices current (`matrixAutoUpdate` is off in the
 * action view) and call `sync()` for the meshes they moved.
 */
import * as THREE from 'three';
import type { MaterialId } from '../spec/visual';
import type { MaterialLibrary } from './materials';

/** Layer of the part meshes: the camera does not draw it, the part picker tests it. */
export const PROXY_LAYER = 1;

/** How a part is drawn: in its material's opaque or x-ray batch, or by its own mesh. */
export type PartLook = 'normal' | 'xray' | 'own';

export interface BatchSlot {
  readonly batch: THREE.BatchedMesh;
  readonly id: number;
}

interface Entry {
  readonly normal: BatchSlot;
  readonly xray: BatchSlot;
  look: PartLook;
}

/** Position and normal only, always indexed: a batch needs the same layout for every geometry. */
function batchable(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const position = src.getAttribute('position');
  g.setAttribute('position', position);
  g.setAttribute('normal', src.getAttribute('normal'));
  g.setIndex(src.index ?? Array.from({ length: position.count }, (_, i) => i));
  return g;
}

export class PartBatches {
  readonly group = new THREE.Group();
  private readonly entries = new Map<THREE.Object3D, Entry>();
  /** Shown instances per batch: a batch with none is hidden (it would still cost a draw call). */
  private readonly shown = new Map<THREE.BatchedMesh, number>();
  private readonly scratch = new THREE.Matrix4();

  constructor(
    private readonly parent: THREE.Object3D,
    meshes: readonly THREE.Mesh[],
    materials: MaterialLibrary,
  ) {
    this.group.matrixAutoUpdate = false;
    this.group.updateMatrix();
    parent.add(this.group);
    const groups = new Map<string, { mat: MaterialId; casts: boolean; list: { mesh: THREE.Mesh; geo: THREE.BufferGeometry }[] }>();
    for (const mesh of meshes) {
      const mat = (mesh.userData as { mat: MaterialId }).mat;
      const key = `${mat}:${mesh.castShadow}`;
      const g = groups.get(key) ?? { mat, casts: mesh.castShadow, list: [] };
      g.list.push({ mesh, geo: batchable(mesh.geometry) });
      groups.set(key, g);
    }
    for (const { mat, casts, list } of groups.values()) {
      const vertices = list.reduce((s, x) => s + x.geo.getAttribute('position').count, 0);
      const indices = list.reduce((s, x) => s + x.geo.index!.count, 0);
      const normal = this.addBatch(list.length, vertices, indices, materials.batched(mat, 'normal'), casts);
      const xray = this.addBatch(list.length, vertices, indices, materials.batched(mat, 'xray'), casts);
      for (const { mesh, geo } of list) {
        const entry: Entry = { normal: this.addInstance(normal, geo), xray: this.addInstance(xray, geo), look: 'normal' };
        xray.setVisibleAt(entry.xray.id, false);
        this.entries.set(mesh, entry);
        mesh.layers.set(PROXY_LAYER);
      }
      this.shown.set(normal, list.length);
      this.shown.set(xray, 0);
      xray.visible = false;
    }
    this.sync(meshes);
  }

  private addBatch(count: number, vertices: number, indices: number, material: THREE.Material, casts: boolean): THREE.BatchedMesh {
    const batch = new THREE.BatchedMesh(count, vertices, indices, material);
    // The action is always in view and its parts move: per-instance culling, sorting and the
    // batch's own (static) bounds would only cost time or cull wrongly.
    batch.frustumCulled = false;
    batch.perObjectFrustumCulled = false;
    batch.sortObjects = false;
    batch.castShadow = casts;
    batch.receiveShadow = true;
    batch.matrixAutoUpdate = false;
    batch.updateMatrix();
    this.group.add(batch);
    return batch;
  }

  private addInstance(batch: THREE.BatchedMesh, geo: THREE.BufferGeometry): BatchSlot {
    return { batch, id: batch.addInstance(batch.addGeometry(geo)) };
  }

  /** The two instances of a mesh, or null if it is not batched. */
  slots(mesh: THREE.Object3D): { normal: BatchSlot; xray: BatchSlot } | null {
    const e = this.entries.get(mesh);
    return e ? { normal: e.normal, xray: e.xray } : null;
  }

  /** Copy the meshes' current placement (relative to the parent) into their instances. */
  sync(meshes: Iterable<THREE.Object3D>): void {
    const m = this.scratch;
    for (const mesh of meshes) {
      const e = this.entries.get(mesh);
      if (!e) continue;
      m.copy(mesh.matrix);
      for (let p = mesh.parent; p && p !== this.parent; p = p.parent) m.premultiply(p.matrix);
      e.normal.batch.setMatrixAt(e.normal.id, m);
      e.xray.batch.setMatrixAt(e.xray.id, m);
    }
  }

  setLook(mesh: THREE.Object3D, look: PartLook): void {
    const e = this.entries.get(mesh);
    if (!e || e.look === look) return;
    e.look = look;
    this.show(e.normal, look === 'normal');
    this.show(e.xray, look === 'xray');
    mesh.layers.set(look === 'own' ? 0 : PROXY_LAYER);
  }

  private show(slot: BatchSlot, on: boolean): void {
    if (slot.batch.getVisibleAt(slot.id) === on) return;
    slot.batch.setVisibleAt(slot.id, on);
    const n = (this.shown.get(slot.batch) ?? 0) + (on ? 1 : -1);
    this.shown.set(slot.batch, n);
    slot.batch.visible = n > 0;
  }

  dispose(): void {
    for (const b of this.shown.keys()) b.dispose();
    this.group.removeFromParent();
  }
}
