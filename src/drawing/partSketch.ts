/**
 * Side elevation of one note's action for the small drawing on each part card.
 * Coordinates are millimetres in the world frame (+x towards the player, +y up).
 * The sketch is built from the same visual primitives and forward kinematics as the
 * 3D view, so what is drawn is what is simulated.
 */
import { Dynamics } from '../physics/dynamics';
import { buildModel, type RegulationValues } from '../physics/model';
import type { ActionSpec } from '../spec/types';
import type { ActionVisual, DynamicLink, MaterialId, P2, VisualPrim } from '../spec/visual';

/** How a shape is shaded: wood (and keys), soft goods (felt, cloth, leather) or metal. */
export type Finish = 'wood' | 'soft' | 'metal';

interface ShapeBase {
  readonly part: string;
  readonly mat: MaterialId;
  readonly finish: Finish;
}

export type SketchShape =
  | (ShapeBase & { readonly kind: 'poly'; readonly pts: readonly P2[]; readonly closed: boolean })
  | (ShapeBase & { readonly kind: 'circle'; readonly c: P2; readonly r: number });

export interface Box {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export interface PartSketch {
  readonly shapes: readonly SketchShape[];
  /** Area to show (mm, world frame), centred on the part. */
  readonly view: Box;
  /** Length of the scale bar (mm). */
  readonly scale: number;
}

export interface FrameOptions {
  /** Width / height of the drawing. */
  readonly aspect: number;
  /** Narrowest view (mm), so that small parts keep some context. */
  readonly minWidth: number;
}

/** The key whose pose is drawn: E4, a white key in the middle of the simulated octave. */
export const SKETCH_NOTE = 64;

const DEFAULT_FRAME: FrameOptions = { aspect: 1.8, minWidth: 70 };
const SOFT: ReadonlySet<MaterialId> = new Set(['feltRed', 'feltGreen', 'feltBlue', 'hammerFelt', 'underFelt', 'damperFelt', 'cloth', 'buckskin', 'leather']);
const METAL: ReadonlySet<MaterialId> = new Set(['brass', 'steel', 'lead', 'copper', 'string', 'castIron', 'keyBlack']);
/** The felts that touch the strings: where the strings are framed. */
const STRING_CONTACT: ReadonlySet<MaterialId> = new Set(['hammerFelt', 'damperFelt']);
const COIL_TURNS = 7;
const COIL_RADIUS = 1.4;
const COIL_POINTS = 40;

export function finishOf(mat: MaterialId): Finish {
  return SOFT.has(mat) ? 'soft' : METAL.has(mat) ? 'metal' : 'wood';
}

type Transform = (p: P2) => P2;
const IDENTITY: Transform = (p) => p;

function bodyTransform(phi: number, x: number, y: number): Transform {
  const c = Math.cos(phi);
  const s = Math.sin(phi);
  return ([px, py]) => [c * px - s * py + x, s * px + c * py + y];
}

/** Offset (mm, primitive frame) of a primitive that follows a regulation value. */
function followOffset(spec: ActionSpec, reg: RegulationValues, prim: VisualPrim): P2 {
  const fo = prim.follow;
  if (!fo) return [0, 0];
  const def = spec.regulation.find((r) => r.id === fo.param);
  const u = (reg[fo.param] ?? def?.factory ?? 0) - (def?.baseline ?? 0);
  return [fo.dir[0] * fo.perUnit * u, fo.dir[1] * fo.perUnit * u];
}

function primShape(prim: VisualPrim, offset: P2, tf: Transform): SketchShape {
  const at = ([x, y]: P2): P2 => tf([x + offset[0], y + offset[1]]);
  const base: ShapeBase = { part: prim.part, mat: prim.mat, finish: finishOf(prim.mat) };
  switch (prim.kind) {
    case 'profile':
      return { ...base, kind: 'poly', pts: prim.pts.map(at), closed: true };
    case 'disc':
      return { ...base, kind: 'circle', c: at(prim.c), r: prim.r };
    case 'rod': {
      const dx = prim.b[0] - prim.a[0];
      const dy = prim.b[1] - prim.a[1];
      const len = Math.hypot(dx, dy);
      if (len < 1e-9) return { ...base, kind: 'circle', c: at(prim.a), r: prim.r };
      const nx = (-dy / len) * prim.r;
      const ny = (dx / len) * prim.r;
      const [a, b] = [prim.a, prim.b];
      const pts: P2[] = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
      return { ...base, kind: 'poly', pts: pts.map(at), closed: true };
    }
  }
}

/** A coil spring as a flat zig-zag between two points. */
export function coilPolyline(a: P2, b: P2, turns = COIL_TURNS, radius = COIL_RADIUS, n = COIL_POINTS): P2[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const side: P2 = [-dy / len, dx / len];
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const w = i === 0 || i === n ? 0 : Math.sin(t * turns * Math.PI * 2) * radius;
    return [a[0] + dx * t + side[0] * w, a[1] + dy * t + side[1] * w] as P2;
  });
}

/**
 * Every shape of one note's action at the pose `q` (joint coordinates, as in a
 * snapshot; the model's starting angles when null). `black` picks the key cap.
 */
export function sketchShapes(spec: ActionSpec, visual: ActionVisual, reg: RegulationValues, q: ArrayLike<number> | null, black = false): SketchShape[] {
  const kin = new Dynamics(buildModel(spec, reg, { note: SKETCH_NOTE, black }));
  if (q) for (let j = 0; j < spec.bodies.length && j < q.length; j++) kin.q[j] = q[j];
  kin.kinematics();
  const frames = new Map<string, Transform>(spec.bodies.map((b, j) => [b.id, bodyTransform(kin.phi[j], kin.px[j] * 1000, kin.py[j] * 1000)]));
  const ground = (prims: readonly VisualPrim[]): SketchShape[] => prims.map((p) => primShape(p, followOffset(spec, reg, p), IDENTITY));
  const out: SketchShape[] = [...ground(visual.spanning), ...ground(visual.perNote)];
  for (const b of spec.bodies) {
    const tf = frames.get(b.id)!;
    for (const prim of visual.bodies[b.id] ?? []) out.push(primShape(prim, followOffset(spec, reg, prim), tf));
    if (b.id === spec.landmarks.key) {
      const cap = black ? visual.keytop.black : visual.keytop.white;
      const mat: MaterialId = black ? 'keyBlack' : 'keyWhite';
      out.push({ kind: 'poly', part: 'keytop', mat, finish: finishOf(mat), pts: cap.map(tf), closed: true });
    }
  }
  const linkEnd = (end: DynamicLink['a']): P2 => (frames.get(end.body) ?? IDENTITY)(end.p);
  for (const l of visual.links) {
    const a = linkEnd(l.a);
    const b = linkEnd(l.b);
    out.push(l.kind === 'coil'
      ? { kind: 'poly', part: l.part, mat: 'steel', finish: 'metal', pts: coilPolyline(a, b), closed: false }
      : { kind: 'poly', part: l.part, mat: 'cloth', finish: 'soft', pts: [a, b], closed: false });
  }
  out.push({ kind: 'poly', part: 'string', mat: 'string', finish: 'metal', pts: [visual.string.a, visual.string.b], closed: false });
  return out;
}

export function boundsOf(shapes: readonly SketchShape[]): Box | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const s of shapes) {
    const pts = s.kind === 'circle' ? [[s.c[0] - s.r, s.c[1] - s.r], [s.c[0] + s.r, s.c[1] + s.r]] : s.pts;
    for (const [x, y] of pts) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return x0 <= x1 ? { x0, y0, x1, y1 } : null;
}

/**
 * View centred on a part, padded, at least `minWidth` wide and at the given aspect.
 * The strings run far beyond the action, so they are framed where the hammer and
 * damper felts meet them.
 */
export function framePart(shapes: readonly SketchShape[], part: string, opts: FrameOptions = DEFAULT_FRAME): Box | null {
  let box = boundsOf(shapes.filter((s) => s.part === part));
  if (!box) return null;
  if (part === 'string') box = boundsOf(shapes.filter((s) => STRING_CONTACT.has(s.mat))) ?? box;
  const w = box.x1 - box.x0;
  const h = box.y1 - box.y0;
  const pad = Math.max(0.18 * Math.max(w, h), 8);
  let vw = Math.max(w + 2 * pad, opts.minWidth);
  let vh = h + 2 * pad;
  if (vw / vh < opts.aspect) vw = vh * opts.aspect;
  else vh = vw / opts.aspect;
  const cx = (box.x0 + box.x1) / 2;
  const cy = (box.y0 + box.y1) / 2;
  return { x0: cx - vw / 2, y0: cy - vh / 2, x1: cx + vw / 2, y1: cy + vh / 2 };
}

/** Round scale-bar length (1, 2 or 5 × 10ⁿ mm) close to a quarter of the view width. */
export function scaleBarLength(viewWidth: number): number {
  const target = viewWidth / 4;
  const mag = 10 ** Math.floor(Math.log10(target));
  return [5, 2, 1].map((m) => m * mag).find((v) => v <= target) ?? mag;
}

/** Drawing of one part among its neighbours, or null when the part has no geometry. */
export function partSketch(
  spec: ActionSpec,
  visual: ActionVisual,
  reg: RegulationValues,
  q: ArrayLike<number> | null,
  part: string,
  black = false,
  opts: FrameOptions = DEFAULT_FRAME,
): PartSketch | null {
  const shapes = sketchShapes(spec, visual, reg, q, black);
  const view = framePart(shapes, part, opts);
  return view ? { shapes, view, scale: scaleBarLength(view.x1 - view.x0) } : null;
}
