/** Lesson list and step view. */
import type { Controller } from '../app/controller';
import { t, tr } from '../i18n';
import { LESSONS } from '../content/lessons';
import { enterStep, lessonById, taskDone } from '../lessons/engine';
import type { CameraPreset } from '../render/scene';
import { h } from './dom';

let cameraHook: (preset: CameraPreset) => void = () => undefined;
export function setLessonCameraHook(fn: (preset: CameraPreset) => void): void {
  cameraHook = fn;
}

function list(c: Controller): HTMLElement {
  return h('div', { class: 'panel' },
    h('h2', {}, t('lessonsTitle')),
    h('ol', { class: 'lesson-list' }, LESSONS.map((l) => h('li', {},
      h('button', { onclick: () => enterStep(c, l, 0, { camera: cameraHook }) },
        h('div', {}, h('b', {}, tr(l.title)), h('span', {}, `${l.action === 'grand' ? t('actionGrand') : t('actionUpright')} · ${tr(l.summary)}`)))))));
}

export function lessonPanel(c: Controller): HTMLElement {
  const s = c.store.get();
  const lesson = s.lesson ? lessonById(s.lesson.id) : undefined;
  if (!lesson || !s.lesson) return list(c);
  const i = s.lesson.step;
  const step = lesson.steps[i];
  const go = (n: number): void => enterStep(c, lesson, n, { camera: cameraHook });
  const taskEl = step.task
    ? h('div', { class: 'task', 'data-task': '1' })
    : null;
  const updateTask = (): void => {
    if (!taskEl || !step.task) return;
    const done = taskDone(step.task, c.store.get(), c.strikesSinceStep);
    taskEl.className = done ? 'task done' : 'task';
    taskEl.textContent = `${done ? t('taskDone') : t('taskTodo')} ${tr(step.task.text)}`;
  };
  taskEl?.addEventListener('refresh', updateTask);
  updateTask();
  return h('div', {},
    h('div', { class: 'panel' },
      h('button', { class: 'linkbtn', onclick: () => c.store.set({ lesson: null }) }, t('back')),
      h('div', { class: 'eyebrow', style: 'margin-top:10px' }, `${tr(lesson.title)} · ${t('lessonStep', { n: i + 1, total: lesson.steps.length })}`),
      h('div', { class: 'progress' }, h('div', { style: `width:${((i + 1) / lesson.steps.length) * 100}%` })),
      h('h2', {}, tr(step.title)),
      h('p', { class: 'lead' }, tr(step.body)),
      taskEl,
      h('div', { class: 'row', style: 'margin-top:14px' },
        step.run ? h('button', { class: 'btn accent', onclick: () => c.runTest(step.run!) }, `▶ ${t('doIt')}`) : null,
        h('div', { class: 'spacer', style: 'flex:1' }),
        i > 0 ? h('button', { class: 'btn', onclick: () => go(i - 1) }, t('previous')) : null,
        i < lesson.steps.length - 1
          ? h('button', { class: 'btn primary', onclick: () => go(i + 1) }, t('next'))
          : h('button', { class: 'btn primary', onclick: () => c.store.set({ lesson: null }) }, t('finish')))),
    step.part ? h('div', { class: 'panel' }, h('p', { class: 'muted' }, t('partsHint'))) : null);
}
