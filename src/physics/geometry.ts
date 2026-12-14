/**
 * Planar contact geometry. Shapes are converted to world coordinates into small
 * Float64Arrays, then `collide` computes penetration, normal (from A towards B)
 * and contact point. No allocation in the hot path.
 */
import type { Shape } from '../spec/types';

export const CIRCLE = 0;
export const LINE = 1;
export const HYBRID = 2;
export const CONCAVE = 3;
export const POINT = 4;

export type ShapeKind = typeof CIRCLE | typeof LINE | typeof HYBRID | typeof CONCAVE | typeof POINT;

/** Penetrations deeper than this are treated as "behind the surface" (no contact). */
export const MAX_PEN = 0.005;

export interface ContactOut {
  pen: number;
  nx: number;
  ny: number;
  px: number;
  py: number;
}

export function newContactOut(): ContactOut {
  return { pen: 0, nx: 0, ny: 0, px: 0, py: 0 };
}

export function kindOf(shape: Shape): ShapeKind {
  switch (shape.kind) {
    case 'circle':
      return CIRCLE;
    case 'line':
      return LINE;
    case 'hybrid':
      return HYBRID;
    case 'concave':
      return CONCAVE;
    case 'point':
      return POINT;
  }
}

/** Pack a local shape into a flat array: [x, y, a, b, c] meaning depends on kind. */
export function packShape(shape: Shape): Float64Array {
  const s = new Float64Array(5);
  switch (shape.kind) {
    case 'circle':
      s.set([shape.c[0], shape.c[1], shape.r, 0, 0]);
      break;
    case 'line':
      s.set([shape.p[0], shape.p[1], shape.n[0], shape.n[1], shape.half ?? Infinity]);
      break;
    case 'hybrid':
    case 'concave':
      s.set([shape.c[0], shape.c[1], shape.r, shape.a0, shape.a1]);
      break;
    case 'point':
      s.set([shape.c[0], shape.c[1], 0, 0, 0]);
      break;
  }
  return s;
}

/**
 * Transform a packed local shape into world coordinates.
 * (ox, oy): frame origin; (c, s): cos/sin of the frame angle phi.
 */
export function shapeToWorld(
  kind: ShapeKind,
  local: Float64Array,
  ox: number,
  oy: number,
  c: number,
  s: number,
  phi: number,
  out: Float64Array,
): void {
  const x = local[0];
  const y = local[1];
  out[0] = ox + c * x - s * y;
  out[1] = oy + s * x + c * y;
  if (kind === LINE) {
    out[2] = c * local[2] - s * local[3];
    out[3] = s * local[2] + c * local[3];
    out[4] = local[4];
  } else if (kind === HYBRID || kind === CONCAVE) {
    out[2] = local[2];
    out[3] = local[3] + phi;
    out[4] = local[4] + phi;
  } else {
    out[2] = local[2];
  }
}

function wrapPi(a: number): number {
  let r = a % (2 * Math.PI);
  if (r > Math.PI) r -= 2 * Math.PI;
  if (r < -Math.PI) r += 2 * Math.PI;
  return r;
}

/** Signed distance from the surface of shape A to point (qx, qy), with outward unit normal. */
function surfaceDistance(kind: ShapeKind, w: Float64Array, qx: number, qy: number, out: ContactOut): boolean {
  if (kind === CIRCLE) {
    const dx = qx - w[0];
    const dy = qy - w[1];
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 1e-12) return false;
    out.nx = dx / d;
    out.ny = dy / d;
    out.pen = d - w[2]; // temporarily: signed distance
    return true;
  }
  if (kind === LINE) {
    const nx = w[2];
    const ny = w[3];
    const dx = qx - w[0];
    const dy = qy - w[1];
    const along = -dx * ny + dy * nx;
    if (Math.abs(along) > w[4]) return false;
    out.nx = nx;
    out.ny = ny;
    out.pen = dx * nx + dy * ny;
    return true;
  }
  if (kind === HYBRID) {
    const cx = w[0];
    const cy = w[1];
    const r = w[2];
    const a0 = w[3];
    const a1 = w[4];
    const dx = qx - cx;
    const dy = qy - cy;
    const half = (a1 - a0) / 2;
    const delta = wrapPi(Math.atan2(dy, dx) - (a0 + half));
    if (Math.abs(delta) <= half) {
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < 1e-12) return false;
      out.nx = dx / d;
      out.ny = dy / d;
      out.pen = d - r;
      return true;
    }
    const a = delta > 0 ? a1 : a0;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    out.nx = ux;
    out.ny = uy;
    out.pen = (qx - (cx + r * ux)) * ux + (qy - (cy + r * uy)) * uy;
    return true;
  }
  return false;
}

/**
 * Collide world shapes A and B. On contact, fills `out` with penetration (> 0),
 * the unit normal pointing from A to B, and the contact point. Returns false otherwise.
 * Supported pairs: circle/line/hybrid against a circle, either order; concave vs circle.
 */
export function collide(ka: ShapeKind, wa: Float64Array, kb: ShapeKind, wb: Float64Array, out: ContactOut): boolean {
  if (kb === CIRCLE && ka !== CONCAVE && ka !== POINT) {
    if (!surfaceDistance(ka, wa, wb[0], wb[1], out)) return false;
    const pen = wb[2] - out.pen;
    if (pen <= 0 || pen > MAX_PEN) return false;
    out.pen = pen;
    out.px = wb[0] - out.nx * (wb[2] - pen * 0.5);
    out.py = wb[1] - out.ny * (wb[2] - pen * 0.5);
    return true;
  }
  if (ka === CIRCLE && kb !== CONCAVE && kb !== POINT && kb !== CIRCLE) {
    if (!collide(kb, wb, ka, wa, out)) return false;
    out.nx = -out.nx;
    out.ny = -out.ny;
    return true;
  }
  if (ka === CONCAVE && kb === CIRCLE) return concaveCircle(wa, wb, out);
  return false;
}

function concaveCircle(wa: Float64Array, wb: Float64Array, out: ContactOut): boolean {
  const dx = wb[0] - wa[0];
  const dy = wb[1] - wa[1];
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1e-12) return false;
  const half = (wa[4] - wa[3]) / 2;
  if (Math.abs(wrapPi(Math.atan2(dy, dx) - (wa[3] + half))) > half) return false;
  const pen = d + wb[2] - wa[2];
  if (pen <= 0 || pen > MAX_PEN) return false;
  out.pen = pen;
  out.nx = -dx / d;
  out.ny = -dy / d;
  out.px = wa[0] + (dx / d) * (wa[2] - pen * 0.5);
  out.py = wa[1] + (dy / d) * (wa[2] - pen * 0.5);
  return true;
}

/** Signed gap between two shapes (negative = penetration). Used for measurements. */
export function gap(ka: ShapeKind, wa: Float64Array, kb: ShapeKind, wb: Float64Array): number {
  const o = newContactOut();
  if (kb === CIRCLE && ka !== CONCAVE && ka !== POINT) {
    if (!surfaceDistance(ka, wa, wb[0], wb[1], o)) return Infinity;
    return o.pen - wb[2];
  }
  if (ka === CIRCLE && kb !== CIRCLE) return gap(kb, wb, ka, wa);
  if (ka === CIRCLE && kb === CIRCLE) {
    return Math.sqrt(wb[0] - wa[0] * wb[0] - wa[0] + wb[1] - wa[1] * wb[1] - wa[1]) - wa[2] - wb[2];
  }
  return Infinity;
}
