import type { L10n } from '../i18n';
import type { TestId } from '../input/testStrokes';
import type { CameraPreset } from '../render/scene';
import type { ActionId, MeasureId } from '../spec/types';

export type LessonTask =
  /** Done when the measurement is inside its target range. */
  | { readonly kind: 'regulate'; readonly param: string; readonly measure: MeasureId; readonly text: L10n }
  /** Done when the learner has struck a note since the step opened. */
  | { readonly kind: 'play'; readonly text: L10n }
  | { readonly kind: 'select'; readonly part: string; readonly text: L10n }
  | { readonly kind: 'pedal'; readonly pedal: 'sustain' | 'soft'; readonly text: L10n };

export interface LessonStep {
  readonly title: L10n;
  readonly body: L10n;
  readonly camera?: CameraPreset;
  readonly part?: string;
  readonly timeScale?: number;
  /** Test stroke run by the "Show me" button. */
  readonly run?: TestId;
  /** Regulation offsets from factory applied when the step opens ('factory' resets). */
  readonly regulation?: Readonly<Record<string, number>> | 'factory' | 'worn';
  readonly pedals?: { readonly sustain?: boolean; readonly soft?: boolean };
  readonly task?: LessonTask;
}

export interface Lesson {
  readonly id: string;
  readonly action: ActionId;
  readonly title: L10n;
  readonly summary: L10n;
  readonly steps: readonly LessonStep[];
}
