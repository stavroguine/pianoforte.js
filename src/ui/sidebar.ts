/** Right-hand panel: explore (intro, parts list, part card, measurements) or lessons. */
import type { Controller } from '../app/controller';
import { num, t, tr } from '../i18n';
import { PARTS, type PartGroup } from '../content/parts';
import { MEASURES } from '../content/regulation';
import { ACTION_VISUALS } from '../actions/visuals';
import { gauge, measureValue, partPanel } from './partPanel';
import { lessonPanel } from './lessonPanel';
import { h, render } from './dom';

const GROUPS: [PartGroup, Parameters<typeof t>[0]][] = [
  ['key', 'groupKey'],
  ['wippen', 'groupWippen'],
  ['hammer', 'groupHammer'],
  ['damper', 'groupDamper'],
  ['string', 'groupString'],
  ['frame', 'groupFrame'],
];

/** Teaching parts present in the current action's visuals. */
export function visibleParts(c: Controller): string[] {
  const s = c.store.get();
  const v = ACTION_VISUALS[s.action];
  const ids = new Set<string>(['keytop', 'string']);
  for (const prims of Object.values(v.bodies)) for (const p of prims) ids.add(p.part);
  for (const p of [...v.perNote, ...v.spanning]) ids.add(p.part);
  for (const l of v.links) ids.add(l.part);
  return [...ids].filter((id) => PARTS[s.action][id] && (s.level === 'technician' || PARTS[s.action][id].level === 'discovery'));
}

function intro(c: Controller): HTMLElement {
  const spec = c.spec();
  const s = c.store.get();
  const parts = visibleParts(c);
  return h('div', {},
    h('div', { class: 'panel' },
      h('div', { class: 'eyebrow' }, s.action === 'grand' ? t('actionGrand') : t('actionUpright')),
      h('h2', {}, t('modelledAfter', { instrument: spec.instrument })),
      h('p', { class: 'muted' }, t('measuredOn', { source: spec.measuredOn })),
      h('p', {}, t('partsHint'))),
    h('div', { class: 'panel' },
      h('h3', {}, t('partsTitle')),
      GROUPS.flatMap(([g, key]) => {
        const items = parts.filter((p) => PARTS[s.action][p].group === g);
        if (!items.length) return [];
        return [
          h('div', { class: 'parts-group' }, t(key)),
          h('ul', { class: 'parts-list' }, items.map((id) => h('li', {},
            h('button', { onclick: () => c.selectPart(id), onmouseenter: () => c.store.set({ hoverPart: id }), onmouseleave: () => c.store.set({ hoverPart: null }) },
              tr(PARTS[s.action][id].name),
              h('small', {}, spec.regulation.some((r) => r.part === id) ? '⚙' : ''))))),
        ];
      })));
}

function measuresPanel(c: Controller): HTMLElement {
  const s = c.store.get();
  const spec = c.spec();
  return h('div', { class: 'panel' },
    h('h3', {}, t('measurements')),
    h('table', { class: 'measures' }, spec.targets.map((tg) => {
      const v = measureValue(c, tg.id);
      const ok = v !== undefined && v >= tg.min && v <= tg.max;
      return h('tr', { title: tr(MEASURES[tg.id].help) },
        h('td', {}, tr(MEASURES[tg.id].name)),
        h('td', { class: v === undefined ? '' : ok ? 'ok' : 'bad' }, v === undefined ? '—' : `${num(v, tg.unit === 'mm' ? 2 : 0)}`),
        h('td', {}, `${num(tg.min, tg.unit === 'mm' ? 1 : 0)}–${num(tg.max, tg.unit === 'mm' ? 1 : 0)} ${tg.unit}`));
    })),
    h('div', { class: 'row', style: 'margin-top:10px' },
      h('button', { class: 'btn', disabled: s.measuring, onclick: () => c.measure(false) }, s.measuring ? t('measuring') : t('measureNow')),
      h('button', { class: 'btn', disabled: s.measuring, onclick: () => c.measure(true) }, t('measureWeights')),
      h('button', { class: 'btn', onclick: () => c.resetRegulation() }, t('factory')),
      h('button', { class: 'btn', onclick: () => c.applyWorn() }, t('wornAction'))));
}

export function mountSidebar(el: HTMLElement, c: Controller, extras: { chart: HTMLElement }): void {
  const draw = (): void => {
    const s = c.store.get();
    if (s.mode === 'lessons') return render(el, lessonPanel(c));
    render(el,
      s.selectedPart ? partPanel(c, s.selectedPart) : intro(c),
      s.level === 'technician' ? measuresPanel(c) : null,
      s.level === 'technician' ? h('div', { class: 'panel' }, h('h3', {}, t('chartTitle')), extras.chart) : null);
  };
  c.store.select((s) => [s.mode, s.selectedPart, s.action, s.level, s.lang, s.lesson?.id, s.lesson?.step, s.ready].join('|'), draw);
  // Live refresh of gauges, measurement table and lesson tasks without rebuilding sliders.
  // (Key pressed as a boolean: `keyDepth && …` gave 0 or false at rest, two different keys.)
  c.store.select((s) => [s.measured, s.measuring, Boolean(s.live && s.live.keyDepth > 0.05), s.sustain, s.soft, s.strikeCount].join('|'), () => refresh(el, c));
}

function refresh(el: HTMLElement, c: Controller): void {
  const spec = c.spec();
  el.querySelectorAll<HTMLElement>('[data-measure]').forEach((g) => {
    const tg = spec.targets.find((x) => x.id === g.dataset.measure);
    if (tg) g.replaceWith(gauge(tg, measureValue(c, tg.id)));
  });
  const table = el.querySelector('.measures')?.closest('.panel');
  if (table) table.replaceWith(measuresPanel(c));
  const task = el.querySelector<HTMLElement>('[data-task]');
  if (task) task.dispatchEvent(new Event('refresh'));
}
