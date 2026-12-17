import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MaterialLibrary } from './materials';
import { PROXY_LAYER, PartBatches } from './partBatches';
import { discGeometry, profileGeometry } from './primitives';

function part(geo: THREE.BufferGeometry, mat: string, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(geo);
  m.userData = { part: 'p', note: 60, mat };
  m.matrixAutoUpdate = false;
  parent.add(m);
  return m;
}

/** parent → a (moved) → b (turned) → meshes, all with explicit local matrices. */
function rig() {
  const parent = new THREE.Group();
  const a = new THREE.Group();
  a.position.set(10, 0, 5);
  a.updateMatrix();
  const b = new THREE.Group();
  b.rotation.z = 0.3;
  b.updateMatrix();
  parent.add(a);
  a.add(b);
  // An extruded profile (no index) and a cylinder (indexed) in the same material.
  const wood = part(profileGeometry([[0, 0], [20, 0], [20, 5], [0, 5]], -2, 2), 'hornbeam', b);
  const pin = part(discGeometry([3, 2], 1, -3, 3), 'hornbeam', b);
  const felt = part(profileGeometry([[0, 0], [8, 0], [8, 8]], -4, 4), 'hammerFelt', a);
  felt.position.set(0, 30, 0);
  felt.updateMatrix();
  return { parent, a, b, wood, pin, felt };
}

describe('PartBatches', () => {
  it('draws the meshes through one opaque and one x-ray batch per material', () => {
    const { parent, wood, pin, felt } = rig();
    const batches = new PartBatches(parent, [wood, pin, felt], new MaterialLibrary());
    expect(batches.group.parent).toBe(parent);
    expect(batches.group.children).toHaveLength(4);
    for (const m of [wood, pin, felt]) {
      expect(m.layers.isEnabled(0)).toBe(false);
      expect(m.layers.isEnabled(PROXY_LAYER)).toBe(true);
      const s = batches.slots(m)!;
      expect(s.normal.batch.getVisibleAt(s.normal.id)).toBe(true);
      expect(s.xray.batch.getVisibleAt(s.xray.id)).toBe(false);
      expect(s.normal.batch.visible).toBe(true);
      expect(s.xray.batch.visible).toBe(false);
    }
    expect(batches.slots(wood)!.normal.batch).toBe(batches.slots(pin)!.normal.batch);
    expect(batches.slots(wood)!.normal.batch).not.toBe(batches.slots(felt)!.normal.batch);
  });

  it('places each instance at its mesh, composed up to the parent', () => {
    const { parent, a, b, wood, felt } = rig();
    const batches = new PartBatches(parent, [wood, felt], new MaterialLibrary());
    b.rotation.z = -0.8;
    b.updateMatrix();
    batches.sync([wood, felt]);
    parent.updateMatrixWorld(true);
    for (const m of [wood, felt]) {
      const s = batches.slots(m)!;
      for (const slot of [s.normal, s.xray]) {
        const got = slot.batch.getMatrixAt(slot.id, new THREE.Matrix4());
        // Batches store matrices as 32-bit floats.
        got.elements.forEach((v, k) => expect(v).toBeCloseTo(m.matrixWorld.elements[k], 5));
      }
    }
    expect(a.children).toContain(felt);
  });

  it('switches a mesh between its batches, or to its own draw, and hides empty batches', () => {
    const { parent, wood, pin, felt } = rig();
    const batches = new PartBatches(parent, [wood, pin, felt], new MaterialLibrary());
    const f = batches.slots(felt)!;
    batches.setLook(felt, 'xray');
    expect(f.normal.batch.getVisibleAt(f.normal.id)).toBe(false);
    expect(f.xray.batch.getVisibleAt(f.xray.id)).toBe(true);
    expect(f.normal.batch.visible).toBe(false);
    expect(f.xray.batch.visible).toBe(true);

    batches.setLook(felt, 'own');
    expect(f.xray.batch.getVisibleAt(f.xray.id)).toBe(false);
    expect(f.xray.batch.visible).toBe(false);
    expect(felt.layers.isEnabled(0)).toBe(true);

    batches.setLook(felt, 'normal');
    expect(f.normal.batch.visible).toBe(true);
    expect(felt.layers.isEnabled(0)).toBe(false);

    // One of two hornbeam parts in x-ray: both hornbeam batches are drawn.
    batches.setLook(wood, 'xray');
    const w = batches.slots(wood)!;
    expect(w.normal.batch.visible).toBe(true);
    expect(w.xray.batch.visible).toBe(true);
  });

  it('keeps shadow casters and the other parts of a material in separate batches', () => {
    const { parent, wood, pin } = rig();
    wood.castShadow = true;
    const batches = new PartBatches(parent, [wood, pin], new MaterialLibrary());
    const w = batches.slots(wood)!;
    const p = batches.slots(pin)!;
    expect(w.normal.batch).not.toBe(p.normal.batch);
    expect(w.normal.batch.castShadow).toBe(true);
    expect(w.xray.batch.castShadow).toBe(true);
    expect(p.normal.batch.castShadow).toBe(false);
    expect(w.normal.batch.material).toBe(p.normal.batch.material);
  });

  it('ignores meshes it does not hold', () => {
    const { parent, wood, pin } = rig();
    const batches = new PartBatches(parent, [wood], new MaterialLibrary());
    expect(batches.slots(pin)).toBeNull();
    expect(() => batches.setLook(pin, 'xray')).not.toThrow();
    expect(() => batches.sync([pin])).not.toThrow();
    expect(pin.layers.isEnabled(0)).toBe(true);
  });
});
