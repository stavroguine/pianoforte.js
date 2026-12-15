/** Small side-view drawing of a part among its neighbours, for the part card. */
import type { Controller } from '../app/controller';
import { ACTION_VISUALS } from '../actions/visuals';
import { partSketch, type Box, type PartSketch, type SketchShape } from '../drawing/partSketch';
import { t } from '../i18n';
import { isBlack } from '../physics/simulation';
import { h } from './dom';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, ...children: (SVGElement | string)[]): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  for (const c of children) el.append(c);
  return el;
}

/** The sketch is in world millimetres with y up; SVG has y down. */
const fmt = (v: number): string => v.toFixed(2);
const pointList = (pts: readonly (readonly [number, number])[]): string => pts.map(([x, y]) => `${fmt(x)},${fmt(-y)}`).join(' ');

function shapeElement(s: SketchShape, selected: boolean): SVGElement {
  const cls = `pd-shape ${s.finish}${selected ? ' pd-on' : ''}${s.kind === 'poly' && !s.closed ? ' open' : ''}`;
  if (s.kind === 'circle') return svg('circle', { class: cls, cx: fmt(s.c[0]), cy: fmt(-s.c[1]), r: fmt(s.r) });
  return svg(s.closed ? 'polygon' : 'polyline', { class: cls, points: pointList(s.pts) });
}

/** Drafting grid at half the scale-bar length, aligned on the world origin (balance pin). */
function grid(view: Box, step: number): SVGElement {
  const d: string[] = [];
  for (let x = Math.ceil(view.x0 / step) * step; x <= view.x1; x += step) d.push(`M${fmt(x)} ${fmt(-view.y1)}V${fmt(-view.y0)}`);
  for (let y = Math.ceil(view.y0 / step) * step; y <= view.y1; y += step) d.push(`M${fmt(view.x0)} ${fmt(-y)}H${fmt(view.x1)}`);
  return svg('path', { class: 'pd-grid', d: d.join('') });
}

/** Monospaced glyph advance, as a fraction of the font size (IBM Plex Mono). */
const MONO_ADVANCE = 0.6;

function scaleBar(view: Box, length: number): SVGElement {
  const w = view.x1 - view.x0;
  const x = view.x0 + w * 0.05;
  const y = -view.y0 - w * 0.05;
  const tick = w * 0.012;
  const size = w * 0.036;
  const label = `${length} mm`;
  const gap = w * 0.015;
  const pad = size * 0.4;
  return svg('g', { class: 'pd-scale' },
    // Backing so the bar stays legible over the drawing.
    svg('rect', {
      x: fmt(x - pad), y: fmt(y - size * 0.7 - pad / 2), rx: fmt(pad / 2),
      width: fmt(length + gap + label.length * size * MONO_ADVANCE + 2 * pad), height: fmt(size * 1.4 + pad),
    }),
    svg('path', { d: `M${fmt(x)} ${fmt(y - tick)}V${fmt(y)}H${fmt(x + length)}V${fmt(y - tick)}` }),
    svg('text', { x: fmt(x + length + gap), y: fmt(y), 'font-size': fmt(size) }, label));
}

export function sketchSvg(sketch: PartSketch, part: string, label: string): SVGSVGElement {
  const { view, shapes, scale } = sketch;
  const root = svg('svg', {
    viewBox: `${fmt(view.x0)} ${fmt(-view.y1)} ${fmt(view.x1 - view.x0)} ${fmt(view.y1 - view.y0)}`,
    role: 'img',
    'aria-label': label,
  });
  root.append(
    grid(view, scale / 2),
    ...shapes.filter((s) => s.part !== part).map((s) => shapeElement(s, false)),
    // The part itself is drawn last, over its neighbours.
    ...shapes.filter((s) => s.part === part).map((s) => shapeElement(s, true)),
    scaleBar(view, scale),
  );
  return root;
}

/** Figure for the part card, or null when the part has nothing to draw. */
export function partDrawing(c: Controller, part: string, name: string): HTMLElement | null {
  const s = c.store.get();
  const sketch = partSketch(c.spec(), ACTION_VISUALS[s.action], c.regulation(), c.restPose(), part, part === 'keytop' && isBlack(s.selectedNote));
  if (!sketch) return null;
  const caption = t('drawingCaption');
  return h('figure', { class: 'part-drawing' }, sketchSvg(sketch, part, `${name}. ${caption}`), h('figcaption', {}, caption));
}
