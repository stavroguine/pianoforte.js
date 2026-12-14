/**
 * Draws each action at rest (settled by the physics, factory regulation) as an SVG
 * technical drawing: part outlines from the visual spec, contact features in blue.
 *   npm run draw-specs   → docs/drawings/grand.svg, docs/drawings/upright.svg
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { ACTIONS } from '../src/actions/registry';
import { ACTION_VISUALS } from '../src/actions/visuals';
import { factoryRegulation } from '../src/physics/model';
import { createSettledKey } from '../src/physics/measure';
import type { ActionId, Shape } from '../src/spec/types';
import type { P2, VisualPrim } from '../src/spec/visual';

const FILL: Record<string, string> = {
  hornbeam: '#d9c49c', maple: '#e7d6b1', walnut: '#7b5032', keybed: '#5d3a22', feltRed: '#a1322a', feltGreen: '#2f5b3c',
  hammerFelt: '#f1ebdc', underFelt: '#c9b387', buckskin: '#b88c5c', leather: '#8b5a36', brass: '#c9a14b', steel: '#a4abb2',
  lead: '#6c7176', keyWhite: '#f7f3e8', keyBlack: '#1c1b1a', string: '#c8cdd2', damperFelt: '#eeeae0', cloth: '#3c5a45', feltBlue: '#2c4a6b',
};

function draw(id: ActionId): string {
  const spec = ACTIONS[id];
  const visual = ACTION_VISUALS[id];
  const reg = factoryRegulation(spec);
  const sim = createSettledKey(spec, reg);
  const d = sim.dyn;
  d.kinematics();
  const frame = (body: string): ((p: P2) => P2) => {
    const i = spec.bodies.findIndex((b) => b.id === body);
    if (i < 0) return (p) => p;
    return ([x, y]) => [(d.px[i] * 1000 + d.cs[i] * x - d.sn[i] * y), (d.py[i] * 1000 + d.sn[i] * x + d.cs[i] * y)];
  };
  const offset = (p: VisualPrim): P2 => {
    if (!p.follow) return [0, 0];
    const r = spec.regulation.find((x) => x.id === p.follow!.param);
    const u = (reg[p.follow.param] ?? 0) - (r?.baseline ?? 0);
    return [p.follow.dir[0] * p.follow.perUnit * u, p.follow.dir[1] * p.follow.perUnit * u];
  };
  const out: string[] = [];
  const prim = (p: VisualPrim, f: (q: P2) => P2): void => {
    const [ox, oy] = offset(p);
    const tf = (q: P2): P2 => f([q[0] + ox, q[1] + oy]);
    const fill = FILL[p.mat] ?? '#ccc';
    if (p.kind === 'profile') out.push(`<polygon points="${p.pts.map((q) => tf(q).map((v) => v.toFixed(2)).join(',')).join(' ')}" fill="${fill}" stroke="#1f1a14" stroke-width="0.35"/>`);
    else if (p.kind === 'disc') {
      const [cx, cy] = tf(p.c);
      out.push(`<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${p.r}" fill="${fill}" stroke="#1f1a14" stroke-width="0.35"/>`);
    } else {
      const [a, b] = [tf(p.a), tf(p.b)];
      out.push(`<line x1="${a[0].toFixed(2)}" y1="${a[1].toFixed(2)}" x2="${b[0].toFixed(2)}" y2="${b[1].toFixed(2)}" stroke="${fill}" stroke-width="${p.r * 2}" stroke-linecap="round"/>`);
    }
  };
  for (const p of visual.spanning) prim(p, (q) => q);
  for (const p of visual.perNote) prim(p, (q) => q);
  out.push(`<line x1="${visual.string.a[0]}" y1="${visual.string.a[1]}" x2="${visual.string.b[0]}" y2="${visual.string.b[1]}" stroke="#8a9096" stroke-width="1"/>`);
  for (const b of spec.bodies) for (const p of visual.bodies[b.id] ?? []) prim(p, frame(b.id));
  const feature = (s: Shape, f: (q: P2) => P2): void => {
    if (s.kind === 'circle' && s.r < 0.02) {
      const [x, y] = f([s.c[0] * 1000, s.c[1] * 1000]);
      out.push(`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(s.r * 1000).toFixed(2)}" fill="none" stroke="#2f5d74" stroke-width="0.3" stroke-dasharray="1 0.6"/>`);
    }
  };
  for (const b of spec.bodies) for (const s of Object.values(b.features)) feature(s, frame(b.id));
  for (const s of Object.values(spec.ground)) feature(s, (q) => q);
  const title = `${spec.instrument} — ${spec.measuredOn}`.replaceAll('&', '&amp;');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-600 -60 860 420" width="1720" height="840">
<title>${title}</title>
<rect x="-600" y="-60" width="860" height="420" fill="#f2ecdf"/>
<g transform="scale(1,-1) translate(0,-300)">${out.join('\n')}</g>
<text x="-590" y="-45" font-family="monospace" font-size="9" fill="#5b5146">${title} · at rest, factory regulation · mm · blue: contact features</text>
</svg>`;
}

mkdirSync('docs/drawings', { recursive: true });
for (const id of ['grand', 'upright'] as const) {
  writeFileSync(`docs/drawings/${id}.svg`, draw(id));
  console.log(`docs/drawings/${id}.svg`);
}
