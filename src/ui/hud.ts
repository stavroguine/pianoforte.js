/** Live readout over the 3D view, plus camera presets and view toggles. */
import type { Controller } from '../app/controller';
import type { ViewOptions } from '../app/store';
import { num, t } from '../i18n';
import type { LiveMeasures } from '../physics/simulation';
import type { CameraPreset } from '../render/scene';
import { h, render } from './dom';

/** The readings listed in the HUD: label key and live measure. */
const READINGS: [Parameters<typeof t>[0], keyof LiveMeasures][] = [
  ['keyDepth', 'keyDepth'],
  ['hammerGap', 'hammerGap'],
  ['toeGap', 'toeGap'],
  ['lostMotionLive', 'escapementGap'],
  ['damperGap', 'damperGap'],
];

/** Write a text only when it changed: unchanged nodes cost no style, layout or paint. */
function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

function setShown(el: HTMLElement, shown: boolean): void {
  if (el.hidden === shown) el.hidden = !shown;
}

export function mountHud(parent: HTMLElement, c: Controller, camera: (p: CameraPreset) => void): void {
  // Built once and updated in place: the readings change with every physics frame.
  const title = h('span');
  const state = h('span');
  const rows = READINGS.map(([label, key]) => ({ label, key, dt: h('dt'), dd: h('dd') }));
  const strikeLine = h('div', { class: 'strike' });
  const flagLine = h('div', { class: 'flag' });
  const hud = h('div', { class: 'hud', 'aria-live': 'polite' },
    h('h4', {}, title, state),
    h('dl', {}, rows.flatMap((r) => [r.dt, r.dd])),
    strikeLine,
    flagLine);
  const bar = h('div', { class: 'camera-bar' });
  parent.append(hud, bar);

  const drawHud = (): void => {
    const s = c.store.get();
    const l = s.live;
    setText(title, `${t('live')} · MIDI ${s.selectedNote}`);
    setText(state, l?.engaged ? t('engaged') : t('escaped'));
    for (const r of rows) {
      const v = l?.[r.key];
      setText(r.dt, t(r.label));
      setText(r.dd, typeof v !== 'number' || !Number.isFinite(v) ? '—' : `${num(v, 2)} mm`);
    }
    const strike = s.lastStrike;
    setShown(strikeLine, Boolean(strike && !strike.blocked));
    if (strike && !strike.blocked) setText(strikeLine, t('lastStrike', { v: num(strike.velocity, 2), c: num(strike.contactTime * 1000, 2) }));
    const flag = strike?.blocked ? t('blocked') : s.strikeCount > 1 ? t('doubleStrike') : null;
    setShown(flagLine, flag !== null);
    if (flag !== null) setText(flagLine, flag);
  };
  // At most one update per display frame, and only when something shown here changed.
  let pending = false;
  const schedule = (): void => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      drawHud();
    });
  };
  drawHud();
  c.store.select((s) => s.live, schedule, false);
  c.store.select((s) => s.lastStrike, schedule, false);
  c.store.select((s) => s.strikeCount, schedule, false);
  c.store.select((s) => s.lang, schedule, false);
  c.store.select((s) => s.selectedNote, schedule, false);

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
