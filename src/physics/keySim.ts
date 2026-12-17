/**
 * One key of the simulation: dynamics + finger + events (strike, damper) + sleep.
 */
import { Dynamics } from './dynamics';
import type { Model } from './model';

export const DT = 2e-5;

export type FingerMode = 'off' | 'stroke' | 'release' | 'drag' | 'force';

export interface StrikeEvent {
  type: 'strike';
  note: number;
  t: number;
  /** Hammer speed towards the string at first contact (m/s). */
  velocity: number;
  contactTime: number;
  maxForce: number;
  /** True when the hammer stays against the string (blocking). */
  blocked: boolean;
  strings: number;
  hardness: number;
}

export interface DamperEvent {
  type: 'damper';
  note: number;
  t: number;
  onString: boolean;
}

export type SimEvent = StrikeEvent | DamperEvent;

const KF = 1.5e4; // finger pad stiffness (N/m)
const CF = 120; // finger damping (N·s/m): ~critical for the key + action inertia (~0.3 kg)
const FMAX = 90; // N
const HOLD_LAG = 3e-4; // m: finger pressure lag once the key is down (~4.5 N)
/** No key goes deeper than this: the finger never pushes beyond (safety). */
const MAX_DEPTH = 0.016;
const RELEASE_SPEED = 0.35; // m/s
/** The finger reaches its speed progressively (pressed touch), not as a step. */
const ACCEL_TIME = 0.012; // s
const STRIKE_ON = 0.02; // N
const DAMPER_ON = 0.005; // N
const BLOCK_TIME = 6e-3; // s

export class KeySim {
  readonly dyn: Dynamics;
  readonly note: number;
  t = 0;
  restFingerY = 0;
  restQ: Float64Array;

  fingerMode: FingerMode = 'off';
  private target = 0;
  private speed = 0;
  private dragTarget = 0;
  private constForce = 0;
  /** A release requested during a stroke takes effect once the key bottoms (staccato). */
  private pendingRelease = false;
  private strokeTime = 0;

  asleep = false;
  private quiet = 0;

  private strikeActive = false;
  private strikeReported = false;
  private strikeStart = 0;
  private strikeLast = 0;
  private strikeV = 0;
  private strikeMax = 0;
  strikeCount = 0;

  damperOn = true;
  private damperPending = 0;
  readonly events: SimEvent[] = [];
  /** Hardness passed to the audio engine (voicing). */
  hardness = 1;

  constructor(model: Model, note: number) {
    this.dyn = new Dynamics(model);
    this.note = note;
    this.restQ = new Float64Array(model.n);
  }

  get model(): Model {
    return this.dyn.model;
  }

  setModel(model: Model): void {
    this.dyn.setModel(model);
    this.wake();
  }

  wake(): void {
    this.asleep = false;
    this.quiet = 0;
  }

  /** Current key-front depth below rest (m, positive down). */
  depth(): number {
    const fp = this.model.finger;
    return this.restFingerY - this.dyn.pointY(fp.body, fp.x, fp.y);
  }

  private readonly vel = { vx: 0, vy: 0 };
  private atBottom = false;

  private depthRate(): number {
    const fp = this.model.finger;
    const d = this.dyn;
    const x = d.pointX(fp.body, fp.x, fp.y);
    const y = d.pointY(fp.body, fp.x, fp.y);
    d.pointVel(fp.body, x, y, this.vel);
    return -this.vel.vy;
  }

  stroke(keySpeed: number): void {
    this.fingerMode = 'stroke';
    this.dyn.kinematics();
    this.target = this.depth();
    this.speed = keySpeed;
    this.strikeCount = 0;
    this.atBottom = false;
    this.pendingRelease = false;
    this.strokeTime = 0;
    this.wake();
  }

  release(): void {
    if (this.fingerMode === 'off') return;
    if (this.fingerMode === 'stroke' && this.strokeTime < 0.25) {
      this.pendingRelease = true;
      return;
    }
    this.doRelease();
  }

  private doRelease(): void {
    this.pendingRelease = false;
    this.dyn.kinematics();
    this.target = Math.min(this.target, this.depth() + HOLD_LAG);
    this.fingerMode = 'release';
    this.wake();
  }

  drag(depth: number): void {
    if (this.fingerMode !== 'drag') this.strikeCount = 0;
    this.fingerMode = 'drag';
    this.dragTarget = depth;
    this.wake();
  }

  pushForce(newtons: number): void {
    this.fingerMode = newtons > 0 ? 'force' : 'off';
    this.constForce = newtons;
    this.wake();
  }

  private fingerForce(dt: number): number {
    const mode = this.fingerMode;
    if (mode === 'off') return 0;
    if (mode === 'force') return this.constForce;
    const d = this.depth();
    if (d > MAX_DEPTH) return 0;
    const dd = this.depthRate();
    let v = 0;
    if (mode === 'stroke') {
      this.strokeTime += dt;
      const bottom = this.dyn.contactForce[this.model.idx.frontRail] > 1;
      if (this.pendingRelease && (bottom || this.strokeTime >= 0.25)) {
        this.doRelease();
        return 0;
      }
      this.atBottom = bottom;
      if (bottom) this.target = Math.min(this.target, d + HOLD_LAG);
      else {
        v = this.speed * Math.min(1, this.strokeTime / ACCEL_TIME);
        this.target += v * dt;
      }
    } else if (mode === 'release') {
      this.target -= RELEASE_SPEED * dt;
      v = -RELEASE_SPEED;
      if (this.target < d - 0.004) {
        this.fingerMode = 'off';
        return 0;
      }
    } else {
      this.target += (this.dragTarget - this.target) * Math.min(1, dt * 60);
    }
    const f = KF * (this.target - d) + CF * (v - dd);
    return f <= 0 ? 0 : f > FMAX ? FMAX : f;
  }

  step(dt: number = DT): void {
    const dyn = this.dyn;
    dyn.kinematics();
    dyn.fingerForce = this.fingerForce(dt);
    dyn.stepFromKinematics(dt);
    this.t += dt;
    this.detectStrike();
    this.detectDamper(dt);
    this.updateSleep(dt);
  }

  private detectStrike(): void {
    const k = this.model.idx.strike;
    if (k < 0) return;
    const f = this.dyn.contactForce[k];
    if (f > STRIKE_ON) {
      if (!this.strikeActive) {
        this.strikeActive = true;
        this.strikeReported = false;
        this.strikeStart = this.t;
        this.strikeV = Math.max(0, this.dyn.contactRate[k]);
        this.strikeMax = 0;
      }
      this.strikeLast = this.t;
      if (f > this.strikeMax) this.strikeMax = f;
      if (!this.strikeReported && this.t - this.strikeStart > BLOCK_TIME) this.emitStrike(true);
    } else if (this.strikeActive && this.t - this.strikeLast > 3e-4) {
      if (!this.strikeReported) this.emitStrike(false);
      this.strikeActive = false;
    }
  }

  private emitStrike(blocked: boolean): void {
    this.strikeReported = true;
    this.strikeCount++;
    const m = this.model;
    this.events.push({
      type: 'strike',
      note: this.note,
      t: this.strikeStart,
      velocity: this.strikeV,
      contactTime: this.strikeLast - this.strikeStart,
      maxForce: this.strikeMax,
      blocked,
      strings: m.softIsShift ? m.string.unison - this.dyn.soft : m.string.unison,
      hardness: this.hardness,
    });
  }

  private detectDamper(dt: number): void {
    const k = this.model.idx.damperContact;
    if (k < 0) return;
    const on = this.dyn.contactForce[k] > DAMPER_ON;
    if (on === this.damperOn) {
      this.damperPending = 0;
      return;
    }
    this.damperPending += dt;
    if (this.damperPending > 1e-3) {
      this.damperOn = on;
      this.damperPending = 0;
      this.events.push({ type: 'damper', note: this.note, t: this.t, onString: on });
    }
  }

  private updateSleep(dt: number): void {
    // A key held down at the bottom can sleep too: nothing moves until it is released.
    const holding = this.fingerMode === 'stroke' && this.atBottom && !this.pendingRelease;
    if (this.fingerMode !== 'off' && !holding) {
      this.quiet = 0;
      return;
    }
    const qd = this.dyn.qd;
    // The string at the strike point matters to the action only while the hammer touches it.
    // Otherwise its slow ring-down (and creep under the damper) kept a key awake up to 0.6 s
    // after its parts were still; it does not drive the sound (the synthesizer has its own
    // strings), and sleeping freezes it as it freezes the parts' leftover motion.
    const strike = this.model.idx.strike;
    let max = strike >= 0 && this.dyn.contactForce[strike] > 0 ? Math.abs(this.dyn.sd) * 10 : 0;
    for (let i = 0; i < qd.length; i++) max = Math.max(max, Math.abs(qd[i]));
    this.quiet = max < 2e-3 ? this.quiet + dt : 0;
    if (this.quiet > 0.06) this.asleep = true;
  }

  /** Let the action come to rest under gravity from its starting angles. */
  settle(seconds = 0.5): void {
    const dyn = this.dyn;
    const steps = Math.round(seconds / DT);
    for (let i = 0; i < steps; i++) {
      dyn.settleDamping = i < steps * 0.5 ? 2e-3 : 0;
      dyn.kinematics();
      dyn.fingerForce = 0;
      dyn.step(DT);
    }
    dyn.settleDamping = 0;
    dyn.qd.fill(0);
    dyn.resetString();
    dyn.kinematics();
    const fp = this.model.finger;
    this.restFingerY = dyn.pointY(fp.body, fp.x, fp.y);
    this.restQ = Float64Array.from(dyn.q);
    this.damperOn = this.model.idx.damperContact < 0 || dyn.contactForce[this.model.idx.damperContact] > 0;
    this.t = 0;
  }

  /** Copy the dynamic state of another key (same action). */
  copyState(other: KeySim): void {
    this.dyn.q.set(other.dyn.q);
    this.dyn.qd.set(other.dyn.qd);
    this.dyn.s = other.dyn.s;
    this.dyn.sd = other.dyn.sd;
    this.restQ = Float64Array.from(other.restQ);
    this.restFingerY = other.restFingerY;
    this.damperOn = other.damperOn;
    this.dyn.kinematics();
  }

  drainEvents(): SimEvent[] {
    return this.events.splice(0, this.events.length);
  }
}
