/**
 * Clickable keyboard strip (C4–C5). Click = stroke at the chosen dynamics, hold =
 * key held, Shift + drag down = slow, direct key descent. Also selects the note.
 */
import type { Controller } from '../app/controller';
import { t } from '../i18n';
import { NOTES, isBlack } from '../physics/simulation';
import { h } from './dom';

const WHITE_W = 380 / 8;

export function mountKeyboard(parent: HTMLElement, c: Controller): void {
  const wrap = h('div', { class: 'keyboard', role: 'group', 'aria-label': 'C4–C5' });
  const keys = new Map<number, HTMLElement>();
  let whiteIndex = 0;
  for (const note of NOTES) {
    const black = isBlack(note);
    const left = black ? whiteIndex * WHITE_W - WHITE_W * 0.3 : whiteIndex * WHITE_W;
    const el = h('div', {
      class: black ? 'black' : 'white',
      style: `left:${left}px;width:${black ? WHITE_W * 0.6 : WHITE_W}px`,
      role: 'button',
      tabindex: '0',
      'aria-label': `MIDI ${note}`,
    });
    if (!black) whiteIndex++;
    bindKey(el, note, c);
    keys.set(note, el);
    wrap.appendChild(el);
  }
  const hint = h('div', { class: 'keyboard-hint' }, t('keyboardHint'));
  parent.append(hint, wrap);
  c.store.select((s) => s.selectedNote, (sel) => keys.forEach((el, n) => el.classList.toggle('selected', n === sel)));
  c.store.select((s) => s.lang, () => (hint.textContent = t('keyboardHint')));
}

function bindKey(el: HTMLElement, note: number, c: Controller): void {
  let startY = 0;
  let dragging = false;
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    startY = e.clientY;
    dragging = e.shiftKey;
    el.classList.add('down');
    c.selectNote(note);
    if (dragging) c.drag(note, 0);
    else c.play(note);
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragging || !el.hasPointerCapture(e.pointerId)) return;
    c.drag(note, Math.min(12.5, Math.max(0, (e.clientY - startY) / 5)));
  });
  const up = (e: PointerEvent): void => {
    if (!el.hasPointerCapture(e.pointerId)) return;
    el.releasePointerCapture(e.pointerId);
    el.classList.remove('down');
    c.release(note);
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      c.selectNote(note);
      c.play(note);
      setTimeout(() => c.release(note), 350);
    }
  });
}
