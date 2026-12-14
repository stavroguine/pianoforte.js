/**
 * Action specification types.
 *
 * One ActionSpec describes a piano action ONCE. It feeds the physics model, the
 * 3D meshes and the teaching layer. Units are SI (m, kg, s, N, rad) everywhere in
 * the spec; display units (mm, g) are applied only by the UI.
 *
 * Frames: every body has a local frame whose origin is its centre pin. At the
 * "design pose" (all joint angles = 0) every local frame is parallel to the world
 * frame. World frame: +x towards the player, +y up, origin at the key balance pin.
 * A child body's pin is expressed in its parent's local frame.
 */

export type V2 = readonly [number, number];

/** Where a number comes from. Every physical value in a spec carries one. */
export type Confidence = 'measured' | 'published' | 'derived' | 'estimated';

export interface Provenance {
  readonly source: SourceId;
  readonly confidence: Confidence;
  readonly note?: string;
}

/** Bibliography keys; resolved in docs/sources.md and src/content/sources.ts. */
export type SourceId =
  | 'hirschkorn2004'
  | 'hirschkorn2006'
  | 'masoudi2012'
  | 'masoudi2014'
  | 'steinwayTRG'
  | 'steinwayManual'
  | 'chaigne1994'
  | 'askenfelt1990'
  | 'stulov1995'
  | 'leroy2019'
  | 'levander2019'
  | 'williams2003'
  | 'reblitz'
  | 'design';

/** Contact geometry, in the owning body's local frame (or world frame for ground). */
export type Shape =
  | { readonly kind: 'circle'; readonly c: V2; readonly r: number }
  /** Half-plane boundary through p with unit outward normal n; `half` limits it to a segment. */
  | { readonly kind: 'line'; readonly p: V2; readonly n: V2; readonly half?: number }
  /** Convex arc (centre c, radius r, from angle a0 to a1 CCW) with tangent lines extended at both ends. */
  | { readonly kind: 'hybrid'; readonly c: V2; readonly r: number; readonly a0: number; readonly a1: number }
  /** Inside of a circle (a concave felt), active only between angles a0..a1. */
  | { readonly kind: 'concave'; readonly c: V2; readonly r: number; readonly a0: number; readonly a1: number }
  /** A bare point (strap anchor, finger point). Never collides. */
  | { readonly kind: 'point'; readonly c: V2 };

export interface JointFriction {
  /** Kinetic friction torque (N·m). */
  readonly A: number;
  readonly B1: number;
  readonly B2: number;
}

export interface BodySpec {
  readonly id: BodyId;
  /** Parent body id, or null when pinned to the frame (ground). */
  readonly parent: BodyId | null;
  /**
   * Joint type. 'revolute' (default) rotates about the pin. 'slider' translates
   * along `axis` (world frame, root bodies only): used for the grand damper, whose
   * wire is guided vertically.
   */
  readonly joint?: 'revolute' | 'slider';
  readonly axis?: V2;
  /** Centre pin, in the parent's local frame (world frame for roots). */
  readonly pin: V2;
  readonly mass: number;
  /** Moment of inertia about the centre of mass (kg·m²). */
  readonly inertia: number;
  readonly com: V2;
  readonly friction: JointFriction;
  readonly features: Readonly<Record<string, Shape>>;
  /** Starting angle for the settling simulation (rad, relative to parent). */
  readonly angle0: number;
  readonly prov: Provenance;
}

export type BodyId = string;

/** Reference to a feature: body 'ground' means the fixed frame. */
export interface FeatureRef {
  readonly body: BodyId | 'ground';
  readonly feature: string;
}

/** Felt / cloth / leather normal force laws. Penetration x in m, speed in m/s. */
export type FeltLaw =
  /** Hirschkorn: f = (a x³ + b x² + c x)(1 + D ẋ). */
  | { readonly kind: 'poly3'; readonly a: number; readonly b: number; readonly c: number; readonly D: number }
  /** Masoudi: F(x) = a x e^{b x} + c x, separate loading/unloading fits, tanh blend. */
  | {
      readonly kind: 'expHyst';
      readonly load: readonly [number, number, number];
      readonly unload: readonly [number, number, number];
      readonly alpha: number;
    };

export interface FrictionLaw {
  readonly A: number;
  readonly B1: number;
  readonly B2: number;
}

export type ContactRole =
  | 'strike' // hammer against string: drives the string model and the sound
  | 'damper' // damper felt on string
  | 'escapement' // jack against hammer (knuckle / butt)
  | 'check' // backcheck catching the hammer
  | 'frontRail' // key bottoming on the front rail
  | 'letoff' // jack toe against the let-off button
  | 'rest' // hammer on its rest rail
  | 'other';

export interface ContactSpec {
  readonly id: string;
  /** Force acts on b along the contact normal; reaction on a. */
  readonly a: FeatureRef;
  readonly b: FeatureRef;
  readonly law: FeltLaw;
  readonly friction?: FrictionLaw;
  readonly role: ContactRole;
  readonly prov: Provenance;
}

export type SpringSpec =
  /** Joint torsion spring on `body` (relative to its parent): T = -K (θ - θ0). */
  | { readonly id: string; readonly kind: 'torsion'; readonly body: BodyId; readonly K: number; readonly theta0: number; readonly prov: Provenance }
  /** Constant joint torque on `body` (positive = counter-clockwise). */
  | { readonly id: string; readonly kind: 'torque'; readonly body: BodyId; readonly T: number; readonly prov: Provenance }
  /** Tension-only strap between two point features: f = c3 Δ³ + c2 Δ² + c1 Δ for Δ = length - L0 > 0. */
  | {
      readonly id: string;
      readonly kind: 'strap';
      readonly a: FeatureRef;
      readonly b: FeatureRef;
      readonly L0: number;
      readonly poly: readonly [number, number, number];
      readonly prov: Provenance;
    };

/** What a regulation value changes. `u` is the value minus the baseline. */
export type RegulationEffect =
  | { readonly kind: 'moveFeature'; readonly ref: FeatureRef; readonly dir: V2; readonly perUnit: number }
  | { readonly kind: 'springK'; readonly spring: string; readonly perUnit: number }
  | { readonly kind: 'springPreload'; readonly spring: string; readonly perUnit: number }
  | { readonly kind: 'addMass'; readonly body: BodyId; readonly at: V2; readonly perUnit: number }
  | { readonly kind: 'contactStiffness'; readonly contact: string; readonly perUnit: number }
  | { readonly kind: 'jointFriction'; readonly body: BodyId; readonly perUnit: number }
  | { readonly kind: 'strapLength'; readonly spring: string; readonly perUnit: number };

export type RegulationControl =
  | 'capstan'
  | 'button'
  | 'screw'
  | 'wire'
  | 'punching'
  | 'lead'
  | 'spring'
  | 'needle'
  | 'rail'
  | 'pin'
  | 'strap';

export type MeasureId =
  | 'keyDip'
  | 'blow'
  | 'letoff'
  | 'drop'
  | 'check'
  | 'lostMotion'
  | 'downweight'
  | 'upweight'
  | 'damperLift';

export interface RegulationSpec {
  readonly id: string;
  /** Part that carries the adjustment (for the UI). */
  readonly part: string;
  readonly control: RegulationControl;
  readonly unit: 'mm' | 'g' | '%' | 'turn';
  /** Value that corresponds to the published geometry (u = value - baseline). */
  readonly baseline: number;
  /** Factory regulation value (calibrated in the simulation). */
  readonly factory: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  /** For screws: millimetres of travel per full turn (display only). */
  readonly mmPerTurn?: number;
  /** Which measurement this adjustment primarily sets, with the target range. */
  readonly measure?: MeasureId;
  readonly effects: readonly RegulationEffect[];
  readonly level: 'discovery' | 'technician';
}

export interface MeasureTarget {
  readonly id: MeasureId;
  readonly target: number;
  readonly min: number;
  readonly max: number;
  readonly unit: 'mm' | 'g' | '%';
  readonly prov: Provenance;
}

/** Points the measurement and rendering code needs to know about. */
export interface ActionLandmarks {
  /** Where the finger presses (a point feature on the key). */
  readonly fingerPoint: FeatureRef;
  /** Point on top of the key front used to measure key dip. */
  readonly keyFront: FeatureRef;
  readonly hammerCrown: FeatureRef;
  readonly string: FeatureRef;
  /** Direction in which the string is pushed by the hammer (world, unit). */
  readonly strikeDir: V2;
  readonly key: BodyId;
  readonly hammer: BodyId;
  readonly jack: BodyId;
  readonly damper: BodyId;
  /** The pedal-driven ground features. */
  readonly sustainFeature: FeatureRef;
  readonly sustainTravel: V2;
  /** Soft pedal: moved ground feature (upright hammer rail) or null for a lateral shift (grand). */
  readonly softFeature: FeatureRef | null;
  readonly softTravel: V2;
}

export interface StringData {
  readonly note: number; // MIDI note number
  readonly length: number; // speaking length (m)
  readonly diameter: number; // m
  readonly tension: number; // N
  readonly linearDensity: number; // kg/m
  readonly strikeRatio: number; // strike point / speaking length
  readonly unison: number; // strings per note
  readonly prov: Provenance;
}

export type ActionId = 'grand' | 'upright';

export interface ActionSpec {
  readonly id: ActionId;
  readonly instrument: string;
  readonly measuredOn: string;
  readonly bodies: readonly BodySpec[];
  readonly ground: Readonly<Record<string, Shape>>;
  readonly contacts: readonly ContactSpec[];
  readonly springs: readonly SpringSpec[];
  readonly regulation: readonly RegulationSpec[];
  readonly targets: readonly MeasureTarget[];
  readonly landmarks: ActionLandmarks;
  readonly strings: readonly StringData[];
  /** Effective string stiffness and impedance parameters at the strike point are derived from `strings`. */
  readonly unaCordaShift: number; // lateral shift (m), grand only
}
