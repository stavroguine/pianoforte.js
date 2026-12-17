/**
 * Planar multibody dynamics of one key, in reduced (joint) coordinates.
 *
 *   M(q) q̈ = Σ Jᵀ F  (gravity, velocity terms, springs, felt contacts, friction, finger)
 *
 * Integration: semi-implicit (symplectic) Euler with a fixed small step.
 * Friction (contact and joint) is capped per step so it can never reverse the
 * slip velocity on its own: this gives stable stick/slip with explicit steps.
 * The string at the strike point is a digital waveguide: travelling velocity waves
 * to both ends (agraffe side and bridge side) with inverting reflections. This is
 * the exact behaviour of an ideal string: the hammer is thrown back when the wave
 * reflected from the agraffe returns (≈0.5 ms for C4).
 */
import { cholesky, cholSolve } from './linalg';
import { collide, newContactOut, shapeToWorld } from './geometry';
import { feltForce, frictionCoefficient } from './laws';
import { OFFSET_SOFT, OFFSET_STRING, OFFSET_SUSTAIN, type Model, type RtSide } from './model';

export const GRAVITY = 9.81;
/** Velocity scale of the smoothed friction curves (m/s and rad/s). */
const VT_CONTACT = 1e-3;
const WT_JOINT = 1e-2;
const FRICTION_CAP = 0.9;
const SLIP_CAP_SPEED = 0.5;
/** Velocity-wave reflection at the string ends (fixed ends invert; slight loss). */
const END_REFLECTION = -0.985;

export class Dynamics {
  model: Model;
  readonly n: number;
  readonly q: Float64Array;
  readonly qd: Float64Array;
  readonly qdd: Float64Array;
  /** String displacement along the strike direction (m) and its rate. */
  s = 0;
  sd = 0;
  /** Inputs. */
  fingerForce = 0;
  sustain = 0;
  soft = 0;
  settleDamping = 0;

  /** Kinematic state (world). */
  readonly phi: Float64Array;
  readonly cs: Float64Array;
  readonly sn: Float64Array;
  readonly px: Float64Array;
  readonly py: Float64Array;
  readonly om: Float64Array;
  private readonly vpx: Float64Array;
  private readonly vpy: Float64Array;
  private readonly apx: Float64Array;
  private readonly apy: Float64Array;

  private readonly M: Float64Array;
  private readonly L: Float64Array;
  private readonly f: Float64Array;
  private readonly g: Float64Array;
  private readonly tmp: Float64Array;
  private readonly jx: Float64Array;
  private readonly jy: Float64Array;
  private readonly jr: Float64Array;
  private readonly Linv: Float64Array;
  private readonly winv: Float64Array;
  /** √winv, for the friction-cap bound. */
  private readonly winvSqrt: Float64Array;
  private readonly out = newContactOut();
  private stringForce = 0;
  private waveA = new Float64Array(1);
  private waveB = new Float64Array(1);
  private waveI = 0;
  private waveJ = 0;

  /** Per-contact normal force (N), penetration (m) and penetration rate (m/s) of the last step. */
  contactForce: Float64Array;
  contactPen: Float64Array;
  contactRate: Float64Array;

  constructor(model: Model) {
    this.model = model;
    const n = model.n;
    this.n = n;
    const v = (): Float64Array => new Float64Array(n);
    this.q = v();
    this.qd = v();
    this.qdd = v();
    this.phi = v();
    this.cs = v();
    this.sn = v();
    this.px = v();
    this.py = v();
    this.om = v();
    this.vpx = v();
    this.vpy = v();
    this.apx = v();
    this.apy = v();
    this.f = v();
    this.g = v();
    this.tmp = v();
    this.jx = v();
    this.jy = v();
    this.jr = v();
    this.M = new Float64Array(n * n);
    this.L = new Float64Array(n * n);
    this.Linv = new Float64Array(n * n);
    this.winv = new Float64Array(n);
    this.winvSqrt = new Float64Array(n);
    this.contactForce = new Float64Array(model.contacts.length);
    this.contactPen = new Float64Array(model.contacts.length);
    this.contactRate = new Float64Array(model.contacts.length);
    model.bodies.forEach((b, i) => (this.q[i] = b.angle0));
    this.resizeWaves();
  }

  /** Allocate the waveguide delay lines for the current string and time step. */
  private resizeWaves(dt = 2e-5): void {
    const st = this.model.string;
    const na = Math.max(1, Math.round(st.tauA / dt));
    const nb = Math.max(1, Math.round(st.tauB / dt));
    if (this.waveA.length !== na) this.waveA = new Float64Array(na);
    if (this.waveB.length !== nb) this.waveB = new Float64Array(nb);
    this.waveI %= na;
    this.waveJ %= nb;
  }

  setModel(model: Model): void {
    if (model.n !== this.n) throw new Error('Model size changed');
    this.model = model;
    this.resizeWaves();
    if (model.contacts.length !== this.contactForce.length) {
      this.contactForce = new Float64Array(model.contacts.length);
      this.contactPen = new Float64Array(model.contacts.length);
      this.contactRate = new Float64Array(model.contacts.length);
    }
  }

  /** Forward kinematics: frames, angular velocities, pin velocities and bias accelerations. */
  kinematics(): void {
    const { bodies } = this.model;
    for (let i = 0; i < this.n; i++) {
      const b = bodies[i];
      const p = b.parent;
      if (p < 0) {
        if (b.slider) {
          this.px[i] = b.pinX + b.ax * this.q[i];
          this.py[i] = b.pinY + b.ay * this.q[i];
          this.phi[i] = 0;
          this.om[i] = 0;
          this.vpx[i] = b.ax * this.qd[i];
          this.vpy[i] = b.ay * this.qd[i];
        } else {
          this.px[i] = b.pinX;
          this.py[i] = b.pinY;
          this.phi[i] = this.q[i];
          this.om[i] = this.qd[i];
          this.vpx[i] = 0;
          this.vpy[i] = 0;
        }
        this.apx[i] = 0;
        this.apy[i] = 0;
      } else {
        const rx = this.cs[p] * b.pinX - this.sn[p] * b.pinY;
        const ry = this.sn[p] * b.pinX + this.cs[p] * b.pinY;
        const w = this.om[p];
        this.px[i] = this.px[p] + rx;
        this.py[i] = this.py[p] + ry;
        this.phi[i] = this.phi[p] + this.q[i];
        this.om[i] = w + this.qd[i];
        this.vpx[i] = this.vpx[p] - w * ry;
        this.vpy[i] = this.vpy[p] + w * rx;
        this.apx[i] = this.apx[p] - w * w * rx;
        this.apy[i] = this.apy[p] - w * w * ry;
      }
      this.cs[i] = Math.cos(this.phi[i]);
      this.sn[i] = Math.sin(this.phi[i]);
    }
  }

  /** World coordinates of a local point on body i (or the world for -1). */
  pointX(i: number, x: number, y: number): number {
    return i < 0 ? x : this.px[i] + this.cs[i] * x - this.sn[i] * y;
  }

  pointY(i: number, x: number, y: number): number {
    return i < 0 ? y : this.py[i] + this.sn[i] * x + this.cs[i] * y;
  }

  /** Velocity of a world point attached to body i. Result in this.g[0], this.g[1] is avoided: returns via out args. */
  pointVel(i: number, x: number, y: number, out: { vx: number; vy: number }): void {
    if (i < 0) {
      out.vx = 0;
      out.vy = 0;
      return;
    }
    out.vx = this.vpx[i] - this.om[i] * (y - this.py[i]);
    out.vy = this.vpy[i] + this.om[i] * (x - this.px[i]);
  }

  /** Update the world shape of a contact side, including pedal / string offsets. */
  sideWorld(side: RtSide): void {
    if (side.body >= 0) {
      const i = side.body;
      shapeToWorld(side.kind, side.local, this.px[i], this.py[i], this.cs[i], this.sn[i], this.phi[i], side.world);
      return;
    }
    let ox = 0;
    let oy = 0;
    const m = this.model;
    if (side.offset === OFFSET_SUSTAIN) {
      ox = this.sustain * m.sustainTravel[0];
      oy = this.sustain * m.sustainTravel[1];
    } else if (side.offset === OFFSET_SOFT && !m.softIsShift) {
      ox = this.soft * m.softTravel[0];
      oy = this.soft * m.softTravel[1];
    } else if (side.offset === OFFSET_STRING) {
      ox = this.s * m.string.dirX;
      oy = this.s * m.string.dirY;
    }
    shapeToWorld(side.kind, side.local, ox, oy, 1, 0, 0, side.world);
  }

  private applyForce(body: number, x: number, y: number, fx: number, fy: number, f: Float64Array): void {
    if (body < 0) return;
    const { bodies } = this.model;
    const chain = bodies[body].chain;
    for (let k = 0; k < chain.length; k++) {
      const j = chain[k];
      const bj = bodies[j];
      f[j] += bj.slider ? bj.ax * fx + bj.ay * fy : (x - this.px[j]) * fy - (y - this.py[j]) * fx;
    }
  }

  private assembleMass(): void {
    const { bodies } = this.model;
    const n = this.n;
    const { M, f, jx, jy, jr } = this;
    M.fill(0);
    f.fill(0);
    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      const cx = this.px[i] + this.cs[i] * b.comX - this.sn[i] * b.comY;
      const cy = this.py[i] + this.sn[i] * b.comX + this.cs[i] * b.comY;
      const w2 = this.om[i] * this.om[i];
      const abx = this.apx[i] - w2 * (cx - this.px[i]);
      const aby = this.apy[i] - w2 * (cy - this.py[i]);
      const fx = -b.mass * abx;
      const fy = -b.mass * (GRAVITY + aby);
      const chain = b.chain;
      for (let k = 0; k < chain.length; k++) {
        const j = chain[k];
        const bj = bodies[j];
        if (bj.slider) {
          jx[j] = bj.ax;
          jy[j] = bj.ay;
          jr[j] = 0;
        } else {
          jx[j] = -(cy - this.py[j]);
          jy[j] = cx - this.px[j];
          jr[j] = 1;
        }
      }
      for (let ka = 0; ka < chain.length; ka++) {
        const a = chain[ka];
        f[a] += jx[a] * fx + jy[a] * fy;
        for (let kb = 0; kb < chain.length; kb++) {
          const c = chain[kb];
          M[a * n + c] += b.mass * (jx[a] * jx[c] + jy[a] * jy[c]) + b.inertia * jr[a] * jr[c];
        }
      }
    }
  }

  private springs(): void {
    const f = this.f;
    for (const s of this.model.springs) {
      if (s.kind === 'torsion') f[s.body] += -s.K * (this.q[s.body] - s.theta0);
      else if (s.kind === 'torque') f[s.body] += s.T;
      else {
        const ax = this.pointX(s.a.body, s.a.x, s.a.y);
        const ay = this.pointY(s.a.body, s.a.x, s.a.y);
        const bx = this.pointX(s.b.body, s.b.x, s.b.y);
        const by = this.pointY(s.b.body, s.b.x, s.b.y);
        const d = Math.hypot(bx - ax, by - ay);
        const e = d - s.L0;
        if (e <= 0 || d < 1e-9) continue;
        const t = Math.max(0, e * (s.c1 + e * (s.c2 + e * s.c3)));
        const ux = (bx - ax) / d;
        const uy = (by - ay) / d;
        this.applyForce(s.a.body, ax, ay, t * ux, t * uy, f);
        this.applyForce(s.b.body, bx, by, -t * ux, -t * uy, f);
      }
    }
  }

  /** Diagonal of M⁻¹ from the Cholesky factor: (M⁻¹)ᵢᵢ = Σₖ (L⁻¹)ₖᵢ². */
  private inverseDiagonal(): void {
    const n = this.n;
    const L = this.L;
    const Li = this.Linv;
    for (let i = 0; i < n; i++) {
      Li[i * n + i] = 1 / L[i * n + i];
      for (let j = 0; j < i; j++) {
        let sum = 0;
        for (let k = j; k < i; k++) sum -= L[i * n + k] * Li[k * n + j];
        Li[i * n + j] = sum / L[i * n + i];
      }
    }
    for (let i = 0; i < n; i++) {
      let w = 0;
      for (let k = i; k < n; k++) w += Li[k * n + i] * Li[k * n + i];
      this.winv[i] = w;
      this.winvSqrt[i] = Math.sqrt(w);
    }
  }

  private jointFriction(dt: number): void {
    const { bodies } = this.model;
    this.inverseDiagonal();
    const winv = this.winv;
    for (let i = 0; i < this.n; i++) {
      const A = bodies[i].fA;
      if (A <= 0) continue;
      const w = winv[i];
      const v = this.qd[i];
      let tau = -A * Math.tanh(v / WT_JOINT);
      const cap = (FRICTION_CAP * Math.abs(v)) / (w * dt);
      if (Math.abs(tau) > cap) tau = Math.sign(tau) * cap;
      this.f[i] += tau;
    }
  }

  private readonly va = { vx: 0, vy: 0 };
  private readonly vb = { vx: 0, vy: 0 };

  private sideVelocity(side: RtSide, x: number, y: number, out: { vx: number; vy: number }): void {
    if (side.body >= 0) this.pointVel(side.body, x, y, out);
    else if (side.offset === OFFSET_STRING) {
      out.vx = this.sd * this.model.string.dirX;
      out.vy = this.sd * this.model.string.dirY;
    } else {
      out.vx = 0;
      out.vy = 0;
    }
  }

  /**
   * Friction force `ft` limited so that, on its own, it cannot reverse the slip velocity `vt`
   * within the step: |ft| <= FRICTION_CAP·|vt| / (w·dt), w = gᵀM⁻¹g the contact's inverse mass
   * along the tangent.
   *
   * The exact w needs a solve. Since M⁻¹ is SPD, |(M⁻¹)ᵢⱼ| <= √((M⁻¹)ᵢᵢ(M⁻¹)ⱼⱼ), hence
   * w <= (Σ|gᵢ|√(M⁻¹)ᵢᵢ)²: when ft is under half the cap that bound gives (a margin far beyond
   * rounding), the cap cannot bind and the solve is skipped. Results are the same.
   */
  private capFriction(c: { a: RtSide; b: RtSide }, x: number, y: number, tx: number, ty: number, vt: number, ft: number, dt: number): number {
    const g = this.g;
    g.fill(0);
    this.applyForce(c.b.body, x, y, tx, ty, g);
    this.applyForce(c.a.body, x, y, -tx, -ty, g);
    let bound = 0;
    for (let i = 0; i < this.n; i++) bound += Math.abs(g[i]) * this.winvSqrt[i];
    if (Math.abs(ft) * bound * bound * dt < 0.5 * FRICTION_CAP * Math.abs(vt)) return ft;
    cholSolve(this.L, this.n, g, this.tmp);
    let w = 0;
    for (let i = 0; i < this.n; i++) w += g[i] * this.tmp[i];
    const cap = w > 1e-12 ? (FRICTION_CAP * Math.abs(vt)) / (w * dt) : Infinity;
    return Math.abs(ft) > cap ? Math.sign(ft) * cap : ft;
  }

  private contacts(dt: number): void {
    const { contacts, string, softIsShift } = this.model;
    const out = this.out;
    this.stringForce = 0;
    for (let k = 0; k < contacts.length; k++) {
      const c = contacts[k];
      this.sideWorld(c.a);
      this.sideWorld(c.b);
      if (!collide(c.a.kind, c.a.world, c.b.kind, c.b.world, out)) {
        this.contactForce[k] = 0;
        this.contactPen[k] = 0;
        this.contactRate[k] = 0;
        continue;
      }
      const { nx, ny, px, py, pen } = out;
      this.sideVelocity(c.a, px, py, this.va);
      this.sideVelocity(c.b, px, py, this.vb);
      const rvx = this.vb.vx - this.va.vx;
      const rvy = this.vb.vy - this.va.vy;
      const rate = -(rvx * nx + rvy * ny);
      let fn = feltForce(c.felt, pen, rate);
      if (c.role === 'strike' && softIsShift) fn *= 1 - 0.2 * this.soft;
      let ft = 0;
      const tx = -ny;
      const ty = nx;
      if (c.friction && fn > 0) {
        const vt = rvx * tx + rvy * ty;
        ft = -frictionCoefficient(c.friction, vt, VT_CONTACT) * fn;
        // The cap only binds near sticking; skip its cost while sliding fast.
        if (Math.abs(vt) < SLIP_CAP_SPEED) ft = this.capFriction(c, px, py, tx, ty, vt, ft, dt);
      }
      const fx = fn * nx + ft * tx;
      const fy = fn * ny + ft * ty;
      this.applyForce(c.b.body, px, py, fx, fy, this.f);
      this.applyForce(c.a.body, px, py, -fx, -fy, this.f);
      if (c.b.offset === OFFSET_STRING) this.stringForce += fx * string.dirX + fy * string.dirY;
      else if (c.a.offset === OFFSET_STRING) this.stringForce -= fx * string.dirX + fy * string.dirY;
      this.contactForce[k] = fn;
      this.contactPen[k] = pen;
      this.contactRate[k] = rate;
    }
  }

  /** Advance by dt seconds. */
  step(dt: number): void {
    this.kinematics();
    this.stepFromKinematics(dt);
  }

  /** Advance by dt, assuming kinematics() has just been called for the current state. */
  stepFromKinematics(dt: number): void {
    const n = this.n;
    this.assembleMass();
    if (!cholesky(this.M, n, this.L)) throw new Error('Mass matrix is not positive definite');
    this.springs();
    this.jointFriction(dt);
    this.contacts(dt);
    if (this.fingerForce !== 0) {
      const fp = this.model.finger;
      const x = this.pointX(fp.body, fp.x, fp.y);
      const y = this.pointY(fp.body, fp.x, fp.y);
      this.applyForce(fp.body, x, y, 0, -this.fingerForce, this.f);
    }
    cholSolve(this.L, n, this.f, this.qdd);
    const damp = 1 - this.settleDamping;
    for (let i = 0; i < n; i++) {
      this.qd[i] = (this.qd[i] + dt * this.qdd[i]) * damp;
      this.q[i] += dt * this.qd[i];
    }
    this.stepString(dt);
  }

  private stepString(dt: number): void {
    const st = this.model.string;
    const strings = st.unison - (this.model.softIsShift ? this.soft : 0);
    const inA = END_REFLECTION * this.waveA[this.waveI];
    const inB = END_REFLECTION * this.waveB[this.waveJ];
    const v = inA + inB + this.stringForce / (st.z1 * strings);
    this.waveA[this.waveI] = v - inA;
    this.waveB[this.waveJ] = v - inB;
    this.waveI = (this.waveI + 1) % this.waveA.length;
    this.waveJ = (this.waveJ + 1) % this.waveB.length;
    this.sd = v;
    this.s += dt * v;
  }

  /** Silence the string model (after settling). */
  resetString(): void {
    this.waveA.fill(0);
    this.waveB.fill(0);
    this.s = 0;
    this.sd = 0;
  }
}
