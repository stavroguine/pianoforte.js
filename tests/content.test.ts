/** Content integrity: translations complete, every visual part documented, specs consistent, lessons valid. */
import { describe, expect, it } from 'vitest';
import { ACTIONS } from '../src/actions/registry';
import { ACTION_VISUALS } from '../src/actions/visuals';
import { PARTS } from '../src/content/parts';
import { MEASURES, REGULATION_TEXT } from '../src/content/regulation';
import { LESSONS } from '../src/content/lessons';
import { UI } from '../src/i18n/ui';
import type { ActionId } from '../src/spec/types';

const ACTION_IDS: ActionId[] = ['grand', 'upright'];

function walkL10n(obj: unknown, path: string, out: string[]): void {
  if (obj && typeof obj === 'object') {
    const o = obj as Record<string, unknown>;
    if ('fr' in o && 'en' in o) {
      if (typeof o.fr !== 'string' || !o.fr.trim() || typeof o.en !== 'string' || !o.en.trim()) out.push(path);
      return;
    }
    for (const [k, v] of Object.entries(o)) walkL10n(v, `${path}.${k}`, out);
  }
}

describe('translations', () => {
  it('every text has non-empty French and English', () => {
    const missing: string[] = [];
    walkL10n(UI, 'UI', missing);
    walkL10n(PARTS, 'PARTS', missing);
    walkL10n(MEASURES, 'MEASURES', missing);
    walkL10n(REGULATION_TEXT, 'REGULATION', missing);
    walkL10n(LESSONS, 'LESSONS', missing);
    expect(missing).toEqual([]);
  });

  it('interface placeholders are the same in both languages', () => {
    for (const [k, v] of Object.entries(UI)) {
      const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
      expect(vars(v.fr), k).toBe(vars(v.en));
    }
  });
});

describe('specs and visuals', () => {
  it.each(ACTION_IDS)('%s: every clickable part has a catalogue entry', (id) => {
    const v = ACTION_VISUALS[id];
    const parts = new Set<string>(['keytop', 'string']);
    for (const prims of Object.values(v.bodies)) for (const p of prims) parts.add(p.part);
    for (const p of [...v.perNote, ...v.spanning]) parts.add(p.part);
    for (const l of v.links) parts.add(l.part);
    expect([...parts].filter((p) => !PARTS[id][p])).toEqual([]);
  });

  it.each(ACTION_IDS)('%s: every regulation point has a text, a known part and a sane range', (id) => {
    for (const r of ACTIONS[id].regulation) {
      expect(REGULATION_TEXT[r.id], r.id).toBeDefined();
      expect(PARTS[id][r.part], r.part).toBeDefined();
      expect(r.factory).toBeGreaterThanOrEqual(r.min);
      expect(r.factory).toBeLessThanOrEqual(r.max);
    }
  });

  it.each(ACTION_IDS)('%s: every body and contact carries provenance', (id) => {
    const spec = ACTIONS[id];
    for (const b of spec.bodies) expect(b.prov.source).toBeTruthy();
    for (const c of spec.contacts) expect(c.prov.source).toBeTruthy();
    for (const t of spec.targets) expect(t.prov.source).toBeTruthy();
  });

  it.each(ACTION_IDS)('%s: visual bodies match physics bodies', (id) => {
    const bodies = ACTIONS[id].bodies.map((b) => b.id);
    expect(Object.keys(ACTION_VISUALS[id].bodies).every((b) => bodies.includes(b))).toBe(true);
  });
});

describe('lessons', () => {
  it('reference existing parts, regulation points and measurements', () => {
    for (const l of LESSONS) {
      const spec = ACTIONS[l.action];
      for (const s of l.steps) {
        if (s.part) expect(PARTS[l.action][s.part], `${l.id}: ${s.part}`).toBeDefined();
        if (s.regulation && typeof s.regulation === 'object') {
          for (const k of Object.keys(s.regulation)) expect(spec.regulation.some((r) => r.id === k), `${l.id}: ${k}`).toBe(true);
        }
        if (s.task?.kind === 'regulate') {
          const task = s.task;
          expect(spec.regulation.some((r) => r.id === task.param), task.param).toBe(true);
          expect(spec.targets.some((t) => t.id === task.measure), task.measure).toBe(true);
        }
      }
    }
  });
});
