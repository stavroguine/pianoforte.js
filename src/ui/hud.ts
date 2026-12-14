/** Live readout over the 3D view, plus camera presets and view toggles. */
import type { Controller } from '../app/controller';
import type { ViewOptions } from '../app/store';
import { num, t } from '../i18n';
import type { CameraPreset } from '../render/scene';
import { h, render } from './dom';

export function mountHud(parent: HTMLElement, c: Controller, camera: (p: CameraPreset) => void): void {
  const hud = h('div', { class: 'hud', 'aria-live': 'polite' });
  const bar = h('div', { class: 'camera-bar' });
  parent.append(hud, bar);

  const drawHud = (): void => {
    const s = c.store.get();
    const l = s.live;
    const mm = (v: number | undefined): string => (v === undefined || !Number.isFinite(v) ? '—' : `${num(v, 2)} mm`);
    const strike = s.lastStrike;
    let flag: string | null = null;
    if (strike?.blocked) flag = t('blocked');
    else if (s.strikeCount > 1) flag = t('doubleStrike');
    render(hud,
      h('h4', {}, h('span', {}, `${t('live')} · MIDI ${s.selectedNote}`), h('span', {}, l?.engaged ? t('engaged') : t('escaped'))),
      h('dl', {},
        h('dt', {}, t('keyDepth')), h('dd', {}, mm(l?.keyDepth)),
        h('dt', {}, t('hammerGap')), h('dd', {}, mm(l?.hammerGap)),
        h('dt', {}, t('toeGap')), h('dd', {}, mm(l?.toeGap)),
        h('dt', {}, t('lostMotionLive')), h('dd', {}, mm(l?.escapementGap)),
        h('dt', {}, t('damperGap')), h('dd', {}, mm(l?.damperGap))),
      strike && !strike.blocked ? h('div', { class: 'strike' }, t('lastStrike', { v: num(strike.velocity, 2), c: num(strike.contactTime * 1000, 2) })) : null,
      flag ? h('div', { class: 'flag' }, flag) : null);
  };
  let pending = false;
  c.store.select((s) => [s.live, s.lastStrike, s.strikeCount, s.lang, s.selectedNote], () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      drawHud();
    });
  });

  const drawBar = (): void => {
    const s = c.store.get();
    const toggle = (key: keyof ViewOptions, label: string): HTMLElement =>
      h('button', { class: 'toggle', 'aria-pressed': String(s.view[key]), onclick: () => c.store.set({ view: { ...s.view, [key]: !s.view[key] } }) }, label);
    const cam: [CameraPreset, Parameters<typeof t>[0]][] = [['piano', 'cameraPiano'], ['side', 'cameraSide'], ['threeQuarter', 'cameraThreeQuarter'], ['front', 'cameraFront'], ['close', 'cameraClose']];
    render(bar,
      h('div', { class: 'seg', role: 'group', 'aria-label': t('view') }, cam.map(([p, key]) => h('button', { onclick: () => camera(p) }, t(key)))),
      h('div', { class: 'view-toggles' },
        h('button', {
          class: 'toggle', 'aria-pressed': String(document.querySelector('.app')?.classList.contains('wide') ?? false),
          onclick: () => {
            document.querySelector('.app')?.classList.toggle('wide');
            drawBar();
          },
        }, document.querySelector('.app')?.classList.contains('wide') ? `⤡ ${t('narrow')}` : `⤢ ${t('widen')}`),
        toggle('shell', t('shell')), toggle('labels', t('labels')), toggle('focus', t('focus')), toggle('xray', t('xray'))));
  };
  c.store.select((s) => [s.view, s.lang].join('|') + JSON.stringify(s.view), drawBar);
}
