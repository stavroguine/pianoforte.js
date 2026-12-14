/**
 * Visual description of an action, in MILLIMETRES, in each body's local frame
 * (same frames as the physics spec). Every primitive belongs to a teaching part
 * (`part`), which is what the learner clicks.
 */

export type P2 = readonly [number, number];

export type MaterialId =
  | 'hornbeam'
  | 'maple'
  | 'walnut'
  | 'keybed'
  | 'feltRed'
  | 'feltGreen'
  | 'feltBlue'
  | 'hammerFelt'
  | 'underFelt'
  | 'buckskin'
  | 'leather'
  | 'brass'
  | 'steel'
  | 'lead'
  | 'keyWhite'
  | 'keyBlack'
  | 'string'
  | 'damperFelt'
  | 'cloth'
  | 'lacquer'
  | 'castIron'
  | 'spruce'
  | 'copper';

/** Moves a primitive with a regulation value (mm of offset per unit of the value). */
export interface Follow {
  readonly param: string;
  readonly dir: P2;
  readonly perUnit: number;
  /** Screws: degrees of rotation per unit (shown as the screw turning). */
  readonly spin?: number;
}

interface PrimBase {
  readonly part: string;
  readonly mat: MaterialId;
  readonly follow?: Follow;
  /** Moves with a pedal (ground primitives only). */
  readonly pedal?: 'sustain' | 'soft';
}

export type VisualPrim =
  /** Polygon in the plane, extruded across the keyboard between z0 and z1 (mm). */
  | (PrimBase & { readonly kind: 'profile'; readonly pts: readonly P2[]; readonly z: readonly [number, number] })
  /** Cylinder whose axis runs across the keyboard. */
  | (PrimBase & { readonly kind: 'disc'; readonly c: P2; readonly r: number; readonly z: readonly [number, number] })
  /** Cylinder between two points of the plane (wire, shank, screw), centred on zc. */
  | (PrimBase & { readonly kind: 'rod'; readonly a: P2; readonly b: P2; readonly r: number; readonly zc: number });

/** A spring or strap drawn between two bodies (updated every frame). */
export interface DynamicLink {
  readonly part: string;
  readonly a: { readonly body: string; readonly p: P2 };
  readonly b: { readonly body: string; readonly p: P2 };
  readonly kind: 'coil' | 'strap';
  readonly z: number;
}

export interface ActionVisual {
  /** Primitives attached to moving bodies, repeated for every note. */
  readonly bodies: Readonly<Record<string, readonly VisualPrim[]>>;
  /** Fixed primitives repeated for every note (buttons, punchings, flanges). */
  readonly perNote: readonly VisualPrim[];
  /** Fixed primitives spanning the whole keyboard (rails, key bed). */
  readonly spanning: readonly VisualPrim[];
  readonly links: readonly DynamicLink[];
  /** Strings: a segment in the plane (mm) drawn for each unison string. */
  readonly string: { readonly a: P2; readonly b: P2; readonly r: number; readonly spacing: number };
  /** Key body extent used to shear the key front towards its keyboard position. */
  readonly keyCrank: { readonly from: number; readonly to: number };
  /** Key top (cap) outline for white and black keys, in the key frame. */
  readonly keytop: { readonly white: readonly P2[]; readonly black: readonly P2[] };
  /** Camera focus point for a key (mm, world). */
  readonly focus: P2;
}

/** Axis-aligned rectangle as a polygon. */
export function box(x0: number, y0: number, x1: number, y1: number): P2[] {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}

/** Points on a circular arc (angles in degrees). */
export function arc(c: P2, r: number, a0: number, a1: number, n = 12): P2[] {
  const out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    out.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
  }
  return out;
}

/** Rectangle aligned with a direction: centre p, unit normal n, half-length along the tangent, depth behind. */
export function padOnLine(p: P2, n: P2, half: number, front: number, back: number): P2[] {
  const t: P2 = [-n[1], n[0]];
  const at = (s: number, d: number): P2 => [p[0] + t[0] * s + n[0] * d, p[1] + t[1] * s + n[1] * d];
  return [at(-half, front), at(half, front), at(half, -back), at(-half, -back)];
}

/** Hammer felt: rounded crown of radius r at c, straight flanks down to a base, pointing along `dir`. */
export function hammerFelt(c: P2, r: number, dir: P2, baseDepth: number, baseHalf: number): P2[] {
  const ang = (Math.atan2(dir[1], dir[0]) * 180) / Math.PI;
  const t: P2 = [-dir[1], dir[0]];
  const base = (s: number): P2 => [c[0] - dir[0] * baseDepth + t[0] * s, c[1] - dir[1] * baseDepth + t[1] * s];
  return [base(-baseHalf), ...arc(c, r, ang - 90, ang + 90, 14), base(baseHalf)];
}
