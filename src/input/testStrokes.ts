/** Technician test strokes and velocity mapping. */
import type { L10n } from '../i18n';
import type { ProgramStep } from '../physics/protocol';

/** MIDI velocity (1–127) → key-front speed of the simulated finger (m/s). */
export function keySpeed(velocity: number): number {
  const v = Math.min(127, Math.max(1, velocity)) / 127;
  return 0.04 + 0.96 * v ** 1.7;
}

export type TestId = 'pp' | 'mf' | 'ff' | 'slow' | 'repeat' | 'halfRepeat' | 'trill';

export interface TestStroke {
  id: TestId;
  name: L10n;
  build: (note: number) => ProgramStep[];
}

const stroke = (at: number, note: number, velocity: number): ProgramStep => ({ at, note, cmd: 'stroke', speed: keySpeed(velocity) });
const release = (at: number, note: number): ProgramStep => ({ at, note, cmd: 'release' });

function slowDescent(note: number): ProgramStep[] {
  const steps: ProgramStep[] = [];
  for (let i = 0; i <= 60; i++) steps.push({ at: i * 0.02, note, cmd: 'drag', depth: (0.0125 * i) / 60 });
  steps.push({ at: 1.5, note, cmd: 'release' });
  return steps;
}

export const TEST_STROKES: readonly TestStroke[] = [
  { id: 'pp', name: { fr: 'Pianissimo', en: 'Pianissimo' }, build: (n) => [stroke(0, n, 22), release(0.45, n)] },
  { id: 'mf', name: { fr: 'Mezzo-forte', en: 'Mezzo-forte' }, build: (n) => [stroke(0, n, 70), release(0.45, n)] },
  { id: 'ff', name: { fr: 'Fortissimo', en: 'Fortissimo' }, build: (n) => [stroke(0, n, 124), release(0.45, n)] },
  { id: 'slow', name: { fr: 'Enfoncement lent', en: 'Slow descent' }, build: slowDescent },
  {
    id: 'repeat', name: { fr: 'Notes répétées (8 par seconde)', en: 'Repeated notes (8 per second)' },
    build: (n) => Array.from({ length: 6 }, (_, i) => [stroke(i * 0.125, n, 80), release(i * 0.125 + 0.055, n)]).flat(),
  },
  {
    id: 'halfRepeat', name: { fr: 'Répétition à mi-course', en: 'Half-stroke repetition' },
    build: (n) => [stroke(0, n, 75), { at: 0.12, note: n, cmd: 'drag', depth: 0.005 }, stroke(0.2, n, 75), { at: 0.32, note: n, cmd: 'drag', depth: 0.005 }, stroke(0.4, n, 75), release(0.6, n)],
  },
  {
    id: 'trill', name: { fr: 'Trille', en: 'Trill' },
    build: (n) => {
      const other = n < 71 ? n + 2 : n - 2;
      return Array.from({ length: 8 }, (_, i) => {
        const note = i % 2 ? other : n;
        return [stroke(i * 0.09, note, 75), release(i * 0.09 + 0.07, note)];
      }).flat();
    },
  },
];
