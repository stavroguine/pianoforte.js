/** Top bar: brand, action switch, mode, level, language, MIDI and sound status. */
import type { Controller } from '../app/controller';
import { setLang, t } from '../i18n';
import { h, render } from './dom';

export function mountTopbar(el: HTMLElement, c: Controller): void {
  const draw = (): void => {
    const s = c.store.get();
    const seg = <T extends string>(items: [T, string][], value: T, on: (v: T) => void, big = false): HTMLElement =>
      h('div', { class: big ? 'seg big' : 'seg', role: 'group' },
        items.map(([v, label]) => h('button', { 'aria-pressed': String(v === value), onclick: () => on(v) }, label)));
    const midiText = s.midi.status === 'connected' ? t('midiConnected', { name: s.midi.name }) : s.midi.status === 'none' ? t('midiNone') : t('midiUnsupported');
    const audioChip = s.audio === 'unavailable'
      ? h('span', { class: 'chip warn', title: t('soundUnavailable') }, h('span', { class: 'dot' }), t('sound'))
      : h('button', { class: s.audio === 'on' ? 'chip on' : 'chip', onclick: () => (s.audio === 'on' ? c.disableAudio() : c.enableAudio()) },
        h('span', { class: 'dot' }), s.audio === 'on' ? t('sound') : t('soundOn'));
    render(el,
      h('div', { class: 'brand' }, h('b', {}, 'Pianoforte'), h('span', {}, t('appSubtitle'))),
      seg([['grand', t('actionGrand')], ['upright', t('actionUpright')]], s.action, (v) => c.setAction(v), true),
      seg([['explore', t('modeExplore')], ['lessons', t('modeLessons')]], s.mode, (v) => c.store.set({ mode: v, lesson: null })),
      h('div', { class: 'spacer' }),
      seg([['discovery', t('levelDiscovery')], ['technician', t('levelTechnician')]], s.level, (v) => c.store.set({ level: v })),
      seg([['fr', 'FR'], ['en', 'EN']], s.lang, (v) => {
        setLang(v);
        c.store.set({ lang: v });
      }),
      h('span', { class: s.midi.status === 'connected' ? 'chip on' : 'chip', title: midiText }, h('span', { class: 'dot' }), t('midi')),
      audioChip,
    );
  };
  c.store.select((s) => [s.action, s.mode, s.level, s.lang, s.audio, s.midi].join('|'), draw);
}
