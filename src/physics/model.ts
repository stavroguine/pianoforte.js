/**
 * Builds the runtime model of ONE key from an ActionSpec, regulation values and
 * per-note data (string, black/white key). The same spec drives the 3D meshes.
 */
import type {
  ActionSpec,
  BodySpec,
  ContactRole,
  FeatureRef,
  FrictionLaw,
  RegulationSpec,
  Shape,
  SpringSpec,
  StringData,
  V2,
} from '../spec/types';
import { kindOf, packShape, type ShapeKind } from './geometry';
import { feltParams, type FeltParams } from './laws';

export type RegulationValues = Readonly<Record<string, number>>;

export interface RtBody {
  id: string;
  parent: number;
  slider: boolean;
  ax: number;
  ay: number;
  pinX: number;
  pinY: number;
  mass: number;
  inertia: number;
  comX: number;
  comY: number;
  fA: number;
  angle0: number;
  chain: Int32Array;
}

/** Which runtime offset moves a ground feature (pedals, string). */
export const OFFSET_NONE = 0;
export const OFFSET_SUSTAIN = 1;
export const OFFSET_SOFT = 2;
export const OFFSET_STRING = 3;

export interface RtSide {
  body: number; // -1 = ground
  kind: ShapeKind;
  local: Float64Array;
  world: Float64Array;
  offset: number;
}

export interface RtContact {
  id: string;
  role: ContactRole;
  a: RtSide;
  b: RtSide;
  felt: FeltParams;
  friction: FrictionLaw | null;
}

export interface RtPoint {
  body: number;
  x: number;
  y: number;
}

export type RtSpring =
  | { kind: 'torsion'; body: number; K: number; theta0: number }
  | { kind: 'torque'; body: number; T: number }
  | { kind: 'strap'; a: RtPoint; b: RtPoint; L0: number; c3: number; c2: number; c1: number };

export interface RtString {
  /** Per-string stiffness at the strike point (N/m) and 2·impedance (kg/s). */
  k1: number;
  z1: number;
  unison: number;
  dirX: number;
  dirY: number;
  /** Round-trip times of transverse waves from the strike point to each end (s). */
  tauA: number;
  tauB: number;
}

export interface Model {
  spec: ActionSpec;
  n: number;
  bodies: RtBody[];
  contacts: RtContact[];
  springs: RtSpring[];
  finger: RtPoint;
  keyFront: RtPoint;
  string: RtString;
  idx: {
    key: number;
    hammer: number;
    jack: number;
    damper: number;
    strike: number;
    escapement: number[];
    check: number[];
    damperContact: number;
    letoff: number;
    frontRail: number;
  };
  sustainTravel: V2;
  softTravel: V2;
  softIsShift: boolean;
  black: boolean;
}

export interface NoteOptions {
  note: number;
  black: boolean;
}

interface MutableBody {
  spec: BodySpec;
  mass: number;
  inertia: number;
  comX: number;
  comY: number;
  fA: number;
  features: Record<string, Shape>;
}

const BLACK_KEY_SHIFT = 0.05;

function translateShape(s: Shape, dx: number, dy: number): Shape {
  switch (s.kind) {
    case 'line':
      return { ...s, p: [s.p[0] + dx, s.p[1] + dy] };
    case 'circle':
    case 'hybrid':
    case 'concave':
    case 'point':
      return { ...s, c: [s.c[0] + dx, s.c[1] + dy] };
  }
}

function addPointMass(b: MutableBody, m: number, at: V2): void {
  const total = b.mass + m;
  if (total <= 1e-6) return;
  const cx = (b.mass * b.comX + m * at[0]) / total;
  const cy = (b.mass * b.comY + m * at[1]) / total;
  const d0 = (b.comX - cx) ** 2 + (b.comY - cy) ** 2;
  const d1 = (at[0] - cx) ** 2 + (at[1] - cy) ** 2;
  b.inertia = Math.max(1e-9, b.inertia + b.mass * d0 + m * d1);
  b.mass = total;
  b.comX = cx;
  b.comY = cy;
}

interface Tunables {
  springs: Map<string, SpringSpec>;
  contactScale: Map<string, number>;
  ground: Record<string, Shape>;
  bodies: Map<string, MutableBody>;
}

function moveFeature(t: Tunables, ref: FeatureRef, dx: number, dy: number): void {
  if (ref.body === 'ground') {
    const s = t.ground[ref.feature];
    if (s) t.ground[ref.feature] = translateShape(s, dx, dy);
    return;
  }
  const b = t.bodies.get(ref.body);
  const s = b?.features[ref.feature];
  if (b && s) b.features[ref.feature] = translateShape(s, dx, dy);
}

function scaleSpring(t: Tunables, id: string, factor: number, field: 'K' | 'preload' | 'L0', add = 0): void {
  const s = t.springs.get(id);
  if (!s) return;
  if (s.kind === 'torsion') {
    t.springs.set(id, field === 'preload' ? { ...s, theta0: s.theta0 + add } : { ...s, K: s.K * factor });
  } else if (s.kind === 'torque') {
    t.springs.set(id, { ...s, T: s.T * factor });
  } else if (field === 'L0') {
    t.springs.set(id, { ...s, L0: s.L0 + add });
  } else {
    t.springs.set(id, { ...s, poly: [s.poly[0] * factor, s.poly[1] * factor, s.poly[2] * factor] });
  }
}

function applyRegulation(t: Tunables, reg: RegulationSpec, value: number): void {
  const u = value - reg.baseline;
  if (u === 0) return;
  for (const e of reg.effects) {
    switch (e.kind) {
      case 'moveFeature':
        moveFeature(t, e.ref, e.dir[0] * u * e.perUnit, e.dir[1] * u * e.perUnit);
        break;
      case 'springK':
        scaleSpring(t, e.spring, Math.max(0, 1 + u * e.perUnit), 'K');
        break;
      case 'springPreload':
        scaleSpring(t, e.spring, 1, 'preload', u * e.perUnit);
        break;
      case 'strapLength':
        scaleSpring(t, e.spring, 1, 'L0', u * e.perUnit);
        break;
      case 'addMass': {
        const b = t.bodies.get(e.body);
        if (b) addPointMass(b, u * e.perUnit, e.at);
        break;
      }
      case 'contactStiffness':
        t.contactScale.set(e.contact, (t.contactScale.get(e.contact) ?? 1) * Math.max(0.05, 1 + u * e.perUnit));
        break;
      case 'jointFriction': {
        const b = t.bodies.get(e.body);
        if (b) b.fA = Math.max(0, b.fA * (1 + u * e.perUnit));
        break;
      }
    }
  }
}

function applyBlackKey(spec: ActionSpec, t: Tunables): void {
  const key = t.bodies.get(spec.landmarks.key);
  const f = key?.features[spec.landmarks.fingerPoint.feature];
  if (key && f) key.features[spec.landmarks.fingerPoint.feature] = translateShape(f, -BLACK_KEY_SHIFT, 0);
  const rail = spec.contacts.find((c) => c.role === 'frontRail');
  if (!rail) return;
  const groundSide = rail.a.body === 'ground' ? rail.a : rail.b;
  const keySide = rail.a.body === 'ground' ? rail.b : rail.a;
  // The black key is played further back: move the front rail felt under its front,
  // with the same rotation limit (same dip angle), and the key's underside segment with it.
  const shape = t.ground[groundSide.feature];
  if (shape?.kind === 'circle') {
    const x = shape.c[0];
    const top = shape.c[1] + shape.r;
    const nx = x - BLACK_KEY_SHIFT;
    t.ground[groundSide.feature] = { ...shape, c: [nx, top * (nx / x) - shape.r] };
  }
  const under = key?.features[keySide.feature];
  if (key && under) key.features[keySide.feature] = translateShape(under, -BLACK_KEY_SHIFT, 0);
}

function buildTunables(spec: ActionSpec, reg: RegulationValues, black: boolean): Tunables {
  const t: Tunables = {
    springs: new Map(spec.springs.map((s) => [s.id, s])),
    contactScale: new Map(),
    ground: { ...spec.ground },
    bodies: new Map(
      spec.bodies.map((b) => [
        b.id,
        { spec: b, mass: b.mass, inertia: b.inertia, comX: b.com[0], comY: b.com[1], fA: b.friction.A, features: { ...b.features } },
      ]),
    ),
  };
  if (black) applyBlackKey(spec, t);
  for (const r of spec.regulation) applyRegulation(t, r, reg[r.id] ?? r.factory);
  return t;
}

function makeChains(bodies: readonly BodySpec[]): Int32Array[] {
  const index = new Map(bodies.map((b, i) => [b.id, i]));
  return bodies.map((b) => {
    const chain: number[] = [];
    let cur: BodySpec | undefined = b;
    while (cur) {
      chain.unshift(index.get(cur.id)!);
      cur = cur.parent ? bodies[index.get(cur.parent)!] : undefined;
    }
    return Int32Array.from(chain);
  });
}

function stringFor(spec: ActionSpec, note: number): StringData {
  return spec.strings.find((s) => s.note === note) ?? spec.strings[0];
}

export function buildModel(spec: ActionSpec, reg: RegulationValues, opts: NoteOptions): Model {
  const t = buildTunables(spec, reg, opts.black);
  const index = new Map(spec.bodies.map((b, i) => [b.id, i]));
  const chains = makeChains(spec.bodies);
  const bodyIndex = (id: string): number => (id === 'ground' ? -1 : index.get(id) ?? -1);

  const bodies: RtBody[] = spec.bodies.map((b, i) => {
    const mb = t.bodies.get(b.id)!;
    return {
      id: b.id,
      parent: b.parent ? index.get(b.parent)! : -1,
      slider: b.joint === 'slider',
      ax: b.axis?.[0] ?? 0,
      ay: b.axis?.[1] ?? 0,
      pinX: b.pin[0],
      pinY: b.pin[1],
      mass: mb.mass,
      inertia: mb.inertia,
      comX: mb.comX,
      comY: mb.comY,
      fA: mb.fA,
      angle0: b.angle0,
      chain: chains[i],
    };
  });

  const L = spec.landmarks;
  const offsetFor = (ref: FeatureRef): number => {
    if (ref.body !== 'ground') return OFFSET_NONE;
    if (ref.feature === L.sustainFeature.feature) return OFFSET_SUSTAIN;
    if (L.softFeature && ref.feature === L.softFeature.feature) return OFFSET_SOFT;
    if (ref.feature === L.string.feature) return OFFSET_STRING;
    return OFFSET_NONE;
  };
  const side = (ref: FeatureRef): RtSide => {
    const shape = ref.body === 'ground' ? t.ground[ref.feature] : t.bodies.get(ref.body)?.features[ref.feature];
    if (!shape) throw new Error(`Unknown feature ${ref.body}.${ref.feature}`);
    return { body: bodyIndex(ref.body), kind: kindOf(shape), local: packShape(shape), world: new Float64Array(5), offset: offsetFor(ref) };
  };

  const contacts: RtContact[] = spec.contacts.map((c) => {
    const felt = feltParams(c.law);
    felt.scale = t.contactScale.get(c.id) ?? 1;
    return { id: c.id, role: c.role, a: side(c.a), b: side(c.b), felt, friction: c.friction ?? null };
  });

  const point = (ref: FeatureRef): RtPoint => {
    const shape = t.bodies.get(ref.body)?.features[ref.feature];
    if (!shape || shape.kind !== 'point') throw new Error(`Point feature expected: ${ref.body}.${ref.feature}`);
    return { body: bodyIndex(ref.body), x: shape.c[0], y: shape.c[1] };
  };

  const springs: RtSpring[] = [...t.springs.values()].map((s): RtSpring => {
    if (s.kind === 'torsion') return { kind: 'torsion', body: bodyIndex(s.body), K: s.K, theta0: s.theta0 };
    if (s.kind === 'torque') return { kind: 'torque', body: bodyIndex(s.body), T: s.T };
    return { kind: 'strap', a: point(s.a), b: point(s.b), L0: s.L0, c3: s.poly[0], c2: s.poly[1], c1: s.poly[2] };
  });

  const str = stringFor(spec, opts.note);
  const a = str.strikeRatio * str.length;
  const bLen = (1 - str.strikeRatio) * str.length;
  const findAll = (role: ContactRole): number[] => contacts.flatMap((c, i) => (c.role === role ? [i] : []));
  const find = (role: ContactRole): number => findAll(role)[0] ?? -1;

  return {
    spec,
    n: bodies.length,
    bodies,
    contacts,
    springs,
    finger: point(L.fingerPoint),
    keyFront: point(L.keyFront),
    string: {
      k1: str.tension * (1 / a + 1 / bLen),
      z1: 2 * Math.sqrt(str.tension * str.linearDensity),
      unison: str.unison,
      dirX: L.strikeDir[0],
      dirY: L.strikeDir[1],
      tauA: (2 * a) / Math.sqrt(str.tension / str.linearDensity),
      tauB: (2 * bLen) / Math.sqrt(str.tension / str.linearDensity),
    },
    idx: {
      key: bodyIndex(L.key),
      hammer: bodyIndex(L.hammer),
      jack: bodyIndex(L.jack),
      damper: bodyIndex(L.damper),
      strike: find('strike'),
      escapement: findAll('escapement'),
      check: findAll('check'),
      damperContact: find('damper'),
      letoff: find('letoff'),
      frontRail: find('frontRail'),
    },
    sustainTravel: L.sustainTravel,
    softTravel: L.softTravel,
    softIsShift: L.softFeature === null,
    black: opts.black,
  };
}

/** Default (factory) regulation values of a spec. */
export function factoryRegulation(spec: ActionSpec): Record<string, number> {
  return Object.fromEntries(spec.regulation.map((r) => [r.id, r.factory]));
}
