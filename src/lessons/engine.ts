/** Lesson engine: applies a step's set-up and checks its task against the app state. */
import type { Controller } from '../app/controller';
import type { AppState } from '../app/store';
import { actionSpec } from '../actions/registry';
import { factoryRegulation } from '../physics/model';
import { LESSONS } from '../content/lessons';
import type { Lesson, LessonStep, LessonTask } from './types';

export function lessonById(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}

/** Absolute regulation values for a step (offsets are relative to factory). */
export function stepRegulation(lesson: Lesson, step: LessonStep): Record<string, number> | null {
  if (!step.regulation) return null;
  if (step.regulation === 'factory') return {};
  const spec = actionSpec(lesson.action);
  if (step.regulation === 'worn') return null;
  const factory = factoryRegulation(spec);
  return Object.fromEntries(Object.entries(step.regulation).map(([k, v]) => [k, (factory[k] ?? 0) + v]));
}

export interface StepHooks {
  camera: (preset: NonNullable<LessonStep['camera']>) => void;
}

export function enterStep(c: Controller, lesson: Lesson, index: number, hooks: StepHooks): void {
  const step = lesson.steps[index];
  if (!step) return;
  c.setAction(lesson.action);
  c.store.set({ mode: 'lessons', lesson: { id: lesson.id, step: index } });
  if (step.regulation === 'worn') c.applyWorn();
  else {
    const reg = stepRegulation(lesson, step);
    if (reg) {
      c.resetRegulation();
      for (const [k, v] of Object.entries(reg)) c.setRegulation(k, v);
    }
  }
  if (step.pedals?.sustain !== undefined) c.setPedal('sustain', step.pedals.sustain ? 1 : 0);
  if (step.pedals?.soft !== undefined) c.setPedal('soft', step.pedals.soft ? 1 : 0);
  if (step.part !== undefined) c.selectPart(step.part || null);
  if (step.timeScale !== undefined) c.setTimeScale(step.timeScale);
  if (step.camera) hooks.camera(step.camera);
  c.markTaskStart();
}

export function taskDone(task: LessonTask, s: AppState, strikesSinceStep: number): boolean {
  switch (task.kind) {
    case 'play':
      return strikesSinceStep > 0;
    case 'select':
      return s.selectedPart === task.part;
    case 'pedal':
      return task.pedal === 'sustain' ? s.sustain : s.soft;
    case 'regulate': {
      const v = s.measured[task.measure];
      const target = actionSpec(s.action).targets.find((t) => t.id === task.measure);
      return v !== undefined && target !== undefined && v >= target.min && v <= target.max;
    }
  }
}
