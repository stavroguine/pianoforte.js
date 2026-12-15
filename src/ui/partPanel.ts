/** Part card: name, role, material, phases, regulation controls with target gauges. */
import type { Controller } from '../app/controller';
import { num, t, tr } from '../i18n';
import { partInfo, type Phase } from '../content/parts';
import { MEASURES, REGULATION_TEXT } from '../content/regulation';
import type { MeasureId, MeasureTarget, RegulationSpec } from '../spec/types';
import { h } from './dom';
import { partDrawing } from './partDrawing';

const PHASES: [Phase, Parameters<typeof t>[0]][] = [
  ['rest', 'phaseRest'],
  ['press', 'phasePress'],
  ['letoff', 'phaseLetoff'],
  ['strike', 'phaseStrike'],
  ['check', 'phaseCheck'],
  ['repeat', 'phaseRepeat'],
  ['release', 'phaseRelease'],
];

const GROUP_KEY = { key: 'groupKey', wippen: 'groupWippen', hammer: 'groupHammer', damper: 'groupDamper', frame: 'groupFrame', string: 'groupString' } as const;

export function unitLabel(unit: string): string {
  return unit === '%' ? '%' : unit === 'g' ? 'g' : 'mm';
}

/** Current value of a measurement: bench result, or a live reading when the key is at rest. */
export function measureValue(c: Controller, id: MeasureId): number | undefined {
  const s = c.store.get();
  if (s.measured[id] !== undefined) return s.measured[id];
  const live = s.live;
  if (!live || live.keyDepth > 0.05) return undefined;
  if (id === 'blow') return live.hammerGap;
  if (id === 'lostMotion' && s.action === 'upright') return live.escapementGap;
  return undefined;
}

export function gauge(target: MeasureTarget, value: number | undefined): HTMLElement {
  const span = Math.max(target.max - target.min, 1e-6);
  const lo = target.min - span * 1.5;
  const hi = target.max + span * 1.5;
  const pct = (v: number): number => Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100));
  const ok = value !== undefined && value >= target.min && value <= target.max;
  return h('div', { class: 'gauge', 'data-measure': target.id },
    h('div', { class: 'gauge-bar' },
      h('div', { class: 'gauge-band', style: `left:${pct(target.min)}%;right:${100 - pct(target.max)}%` }),
      value !== undefined && h('div', { class: ok ? 'gauge-mark ok' : 'gauge-mark', style: `left:${pct(value)}%` })),
    h('div', { class: 'gauge-label' },
      h('span', {}, `${tr(MEASURES[target.id].name)} · ${t('target')} ${num(target.target, target.unit === 'g' || target.unit === '%' ? 0 : 1)} ${target.unit}`),
      h('span', {}, value === undefined ? '—' : `${num(value, target.unit === 'mm' ? 2 : 0)} ${target.unit}`)));
}

function regulationControl(c: Controller, r: RegulationSpec): HTMLElement {
  const value = c.regulation()[r.id] ?? r.factory;
  const text = REGULATION_TEXT[r.id];
  // mm and g are shown as the adjustment from factory regulation (what a technician turns);
  // percentages (springs, friction, voicing) as absolute values.
  const fmt = (v: number): string => {
    if (r.unit === '%') return `${num(v, 0)} %`;
    const d = v - r.factory;
    return `${d > 0.0005 ? '+' : ''}${num(Math.abs(d) < 0.0005 ? 0 : d, r.unit === 'mm' ? 2 : 0)} ${unitLabel(r.unit)}`;
  };
  const turns = r.mmPerTurn ? (value - r.factory) / r.mmPerTurn : null;
  const out = h('span', { class: 'reg-value' }, fmt(value));
  const input = h('input', {
    type: 'range', min: String(r.min), max: String(r.max), step: String(r.step), value: String(value),
    'aria-label': text ? tr(text.name) : r.id,
    oninput: (e: Event) => {
      const v = Number((e.target as HTMLInputElement).value);
      out.textContent = fmt(v);
      c.setRegulation(r.id, v);
    },
  });
  const spec = c.spec();
  const target = r.measure ? spec.targets.find((x) => x.id === r.measure) : undefined;
  return h('div', { class: 'reg' },
    h('div', { class: 'reg-head' }, h('b', {}, text ? tr(text.name) : r.id), out),
    input,
    h('div', { class: 'reg-foot' },
      h('span', {}, turns !== null ? [h('span', { class: 'screw', style: `transform:rotate(${turns * 360}deg)` }), `${num(turns, 2)} ${t('turns', { n: '' }).trim()}`] : text ? tr(text.help) : ''),
      h('button', { class: 'linkbtn', onclick: () => c.resetRegulation(r.id) }, t('factory'))),
    r.mmPerTurn && text ? h('p', { class: 'muted' }, tr(text.help)) : null,
    target ? gauge(target, measureValue(c, target.id)) : null);
}

export function partPanel(c: Controller, partId: string): HTMLElement {
  const s = c.store.get();
  const info = partInfo(s.action, partId);
  const spec = c.spec();
  const regs = spec.regulation.filter((r) => r.part === partId && (s.level === 'technician' || r.level === 'discovery'));
  return h('div', {},
    h('div', { class: 'panel' },
      h('button', { class: 'linkbtn', onclick: () => c.selectPart(null) }, t('back')),
      h('div', { class: 'eyebrow', style: 'margin-top:10px' }, info ? t(GROUP_KEY[info.group]) : ''),
      h('h2', {}, info ? tr(info.name) : partId),
      partDrawing(c, partId, info ? tr(info.name) : partId),
      info && h('p', { class: 'lead' }, tr(info.short)),
      info && s.level === 'technician' && h('p', {}, tr(info.long)),
      info && h('dl', { class: 'meta' }, h('dt', {}, t('material')), h('dd', {}, tr(info.material))),
      info && h('div', {}, h('div', { class: 'meta' }, h('dt', {}, t('whenItActs'))),
        h('div', { class: 'phases' }, PHASES.map(([p, key]) => h('span', { class: info.phases.includes(p) ? 'phase on' : 'phase' }, t(key)))))),
    h('div', { class: 'panel' },
      h('h3', {}, t('regulation')),
      regs.length ? regs.map((r) => regulationControl(c, r)) : h('p', { class: 'muted' }, t('noRegulation'))));
}
