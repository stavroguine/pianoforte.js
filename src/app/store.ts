/** Tiny observable store: immutable state, shallow-merged updates, selector subscriptions. */
import type { Lang } from '../i18n';
import type { ActionId, MeasureId } from '../spec/types';
import type { LiveMeasures } from '../physics/simulation';
import type { StrikeEvent } from '../physics/keySim';

export type Level = 'discovery' | 'technician';
export type Mode = 'explore' | 'lessons';

export interface ViewOptions {
  readonly labels: boolean;
  readonly xray: boolean;
  readonly focus: boolean;
  readonly dimensions: boolean;
  /** Show the opened instrument (case, strings, other notes) around the octave. */
  readonly shell: boolean;
}

export interface LessonState {
  readonly id: string;
  readonly step: number;
}

export interface AppState {
  readonly lang: Lang;
  readonly level: Level;
  readonly mode: Mode;
  readonly action: ActionId;
  readonly selectedNote: number;
  readonly selectedPart: string | null;
  readonly hoverPart: string | null;
  readonly regulation: Readonly<Record<ActionId, Readonly<Record<string, number>>>>;
  readonly timeScale: number;
  readonly paused: boolean;
  readonly velocity: number;
  readonly sustain: boolean;
  readonly soft: boolean;
  readonly view: ViewOptions;
  readonly audio: 'off' | 'on' | 'unavailable';
  readonly midi: { readonly status: 'unsupported' | 'none' | 'connected'; readonly name: string };
  readonly live: LiveMeasures | null;
  readonly measured: Readonly<Partial<Record<MeasureId, number>>>;
  readonly measuring: boolean;
  readonly lastStrike: StrikeEvent | null;
  readonly strikeCount: number;
  readonly lesson: LessonState | null;
  readonly replay: { readonly active: boolean; readonly position: number; readonly duration: number };
  readonly ready: boolean;
  readonly load: number;
}

type Listener = (state: AppState, prev: AppState) => void;

export class Store {
  private state: AppState;
  private readonly listeners = new Set<Listener>();

  constructor(initial: AppState) {
    this.state = initial;
  }

  get(): AppState {
    return this.state;
  }

  set(patch: Partial<AppState>): void {
    const prev = this.state;
    const next = { ...prev, ...patch };
    if (Object.keys(patch).every((k) => prev[k as keyof AppState] === next[k as keyof AppState])) return;
    this.state = next;
    for (const l of this.listeners) l(next, prev);
  }

  /** Call `fn` whenever the selected slice changes (shallow identity). */
  select<T>(selector: (s: AppState) => T, fn: (value: T, state: AppState) => void, immediate = true): () => void {
    let last = selector(this.state);
    if (immediate) fn(last, this.state);
    const l: Listener = (s) => {
      const v = selector(s);
      if (v !== last) {
        last = v;
        fn(v, s);
      }
    };
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}
