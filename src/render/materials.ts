/** Physically based materials for the action parts (wood, felts, leathers, metals). */
import * as THREE from 'three';
import type { MaterialId } from '../spec/visual';

interface MaterialDef {
  color: number;
  roughness: number;
  metalness: number;
}

const DEFS: Record<MaterialId, MaterialDef> = {
  hornbeam: { color: 0xd9c49c, roughness: 0.62, metalness: 0 },
  maple: { color: 0xe7d6b1, roughness: 0.58, metalness: 0 },
  walnut: { color: 0x7b5032, roughness: 0.55, metalness: 0 },
  keybed: { color: 0x5d3a22, roughness: 0.6, metalness: 0 },
  feltRed: { color: 0xa1322a, roughness: 0.95, metalness: 0 },
  feltGreen: { color: 0x2f5b3c, roughness: 0.95, metalness: 0 },
  feltBlue: { color: 0x2c4a6b, roughness: 0.95, metalness: 0 },
  hammerFelt: { color: 0xf1ebdc, roughness: 0.98, metalness: 0 },
  underFelt: { color: 0xc9b387, roughness: 0.97, metalness: 0 },
  buckskin: { color: 0xb88c5c, roughness: 0.9, metalness: 0 },
  leather: { color: 0x8b5a36, roughness: 0.8, metalness: 0 },
  brass: { color: 0xc9a14b, roughness: 0.32, metalness: 0.9 },
  steel: { color: 0xa4abb2, roughness: 0.3, metalness: 0.95 },
  lead: { color: 0x6c7176, roughness: 0.5, metalness: 0.6 },
  keyWhite: { color: 0xf7f3e8, roughness: 0.35, metalness: 0 },
  keyBlack: { color: 0x1c1b1a, roughness: 0.3, metalness: 0 },
  string: { color: 0xc8cdd2, roughness: 0.25, metalness: 1 },
  damperFelt: { color: 0xeeeae0, roughness: 0.97, metalness: 0 },
  cloth: { color: 0x3c5a45, roughness: 0.95, metalness: 0 },
  lacquer: { color: 0x121212, roughness: 0.18, metalness: 0.1 },
  castIron: { color: 0xb48c3c, roughness: 0.45, metalness: 0.65 },
  spruce: { color: 0xdcbc82, roughness: 0.6, metalness: 0 },
  copper: { color: 0xb5703a, roughness: 0.35, metalness: 0.9 },
};

export type MaterialMode = 'normal' | 'ghost' | 'xray';

export class MaterialLibrary {
  private readonly cache = new Map<string, THREE.MeshStandardMaterial>();

  get(id: MaterialId, mode: MaterialMode = 'normal'): THREE.MeshStandardMaterial {
    return this.cached(`${id}:${mode}`, id, mode);
  }

  /**
   * The same materials for batched meshes, as separate objects: a material drawn both by a
   * batch and by a plain mesh would switch shader programs at every draw.
   */
  batched(id: MaterialId, mode: 'normal' | 'xray'): THREE.MeshStandardMaterial {
    return this.cached(`${id}:${mode}:batch`, id, mode);
  }

  private cached(key: string, id: MaterialId, mode: MaterialMode): THREE.MeshStandardMaterial {
    let m = this.cache.get(key);
    if (!m) {
      const d = DEFS[id];
      m = new THREE.MeshStandardMaterial({ color: d.color, roughness: d.roughness, metalness: d.metalness });
      if (mode !== 'normal') {
        m.transparent = true;
        m.opacity = mode === 'ghost' ? 0.28 : 0.07;
        m.depthWrite = false;
      }
      this.cache.set(key, m);
    }
    return m;
  }

  /** A private (uncached) copy, for parts whose opacity changes on their own. */
  fresh(id: MaterialId): THREE.MeshStandardMaterial {
    const d = DEFS[id];
    const m = new THREE.MeshStandardMaterial({ color: d.color, roughness: d.roughness, metalness: d.metalness });
    this.cache.set(`${id}:fresh:${this.cache.size}`, m);
    return m;
  }

  /** Highlighted variant of a material (hover / selection). */
  highlight(id: MaterialId, strength: 'hover' | 'selected'): THREE.MeshStandardMaterial {
    const key = `${id}:hl:${strength}`;
    let m = this.cache.get(key);
    if (!m) {
      const d = DEFS[id];
      m = new THREE.MeshStandardMaterial({ color: d.color, roughness: d.roughness, metalness: d.metalness });
      m.emissive = new THREE.Color(strength === 'selected' ? 0xd2452a : 0xe08a3c);
      m.emissiveIntensity = strength === 'selected' ? 0.55 : 0.3;
      this.cache.set(key, m);
    }
    return m;
  }

  dispose(): void {
    for (const m of this.cache.values()) m.dispose();
    this.cache.clear();
  }
}
