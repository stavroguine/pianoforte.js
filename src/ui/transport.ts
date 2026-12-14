/** Bottom bar: dynamics, test strokes, time controls, slow replay, pedals. */
import type { Controller } from '../app/controller';
import { t, tr } from '../i18n';
import { TEST_STROKES, type TestId } from '../input/testStrokes';
import { h, render } from './dom';

const SPEEDS: [number, string][] = [
  [1, '1×'],
  [0.5, '½'],
  [0.2, '⅕'],
  [0.1, '1/10'],
  [0.04, '1/25'],
  [0.01, '1/100'],
];

function dynamicsLabel(v: number): string {
  if (v < 30) return 'pp';
  if (v < 50) return 'p';
  if (v < 70) return 'mp';
  if (v < 90) return 'mf';
  if (v < 110) return 'f';
  return 'ff';
}

export function mountTransport(el: HTMLElement, c: Controller, replay: { start: () => void; stop: () => void }): void {
  let test: TestId = 'mf';
  const draw = (): void => {
    const s = c.store.get();
    const dynLabel = h('span', { class: 'dyn-label' }, dynamicsLabel(s.velocity));
    render(el,
      h('label', {}, h('span', { class: 'label-text' }, t('velocity')),
        h('input', {
          class: 'dyn', type: 'range', min: '1', max: '127', value: String(s.velocity), 'aria-label': t('velocity'),
          oninput: (e: Event) => {
            const v = Number((e.target as HTMLInputElement).value);
            dynLabel.textContent = dynamicsLabel(v);
            c.store.set({ velocity: v });
          },
        }), dynLabel),
      h('div', { class: 'sep' }),
      h('div', { class: 'group' },
        h('select', { 'aria-label': t('testStrokes'), onchange: (e: Event) => (test = (e.target as HTMLSelectElement).value as TestId) },
          TEST_STROKES.map((ts) => h('option', { value: ts.id, selected: ts.id === test }, tr(ts.name)))),
        h('button', { class: 'btn primary', onclick: () => c.runTest(test) }, `▶ ${t('run')}`)),
      h('div', { class: 'sep' }),
      h('div', { class: 'group' }, h('span', { class: 'speed-label' }, t('speed')),
        h('div', { class: 'seg', role: 'group' }, SPEEDS.map(([v, label]) =>
          h('button', { 'aria-pressed': String(s.timeScale === v), onclick: () => c.setTimeScale(v) }, label))),
        h('button', { class: 'btn', onclick: () => c.togglePause(), 'aria-label': s.paused ? t('resume') : t('pause') }, s.paused ? '▶ ' : '❚❚ ', h('span', { class: 'label-text' }, s.paused ? t('resume') : t('pause'))),
        s.paused ? h('button', { class: 'btn', onclick: () => c.stepOnce(0.5) }, `${t('step')} +0,5 ms`) : null,
        s.replay.active
          ? h('button', { class: 'btn accent', onclick: replay.stop }, t('replayExit'))
          : h('button', { class: 'btn', onclick: replay.start, disabled: !s.lastStrike, title: t('replay'), 'aria-label': t('replay') }, '⟲ ', h('span', { class: 'label-text' }, t('replay')))),
      h('div', { class: 'spacer', style: 'flex:1' }),
      s.load > 0.85 ? h('span', { class: 'load' }, t('slowRendering')) : null,
      h('div', { class: 'group' },
        h('button', { class: 'pedal', 'aria-pressed': String(s.soft), onclick: () => c.setPedal('soft', s.soft ? 0 : 1) },
          h('span', { class: 'bar' }), s.action === 'grand' ? t('softGrand') : t('softUpright')),
        h('button', { class: 'pedal', 'aria-pressed': String(s.sustain), onclick: () => c.setPedal('sustain', s.sustain ? 0 : 1) },
          h('span', { class: 'bar' }), t('sustain'))),
    );
  };
  c.store.select((s) => [s.timeScale, s.paused, s.sustain, s.soft, s.action, s.lang, s.replay.active, Boolean(s.lastStrike), s.load > 0.85].join('|'), draw);
}
