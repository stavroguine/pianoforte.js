/** Messages between the main thread and the physics workers. */
import type { ActionId } from '../spec/types';
import type { SimEvent } from './keySim';
import type { Measurements } from './measure';
import type { LiveMeasures } from './simulation';

export type Regulation = Record<string, number>;

export type KeyCommand =
  | { cmd: 'stroke'; speed: number }
  | { cmd: 'release' }
  | { cmd: 'drag'; depth: number }
  | { cmd: 'force'; newtons: number };

/** A key command scheduled at a simulated time offset (s) from the program start. */
export type ProgramStep = { at: number; note: number } & KeyCommand;

export type ToWorker =
  | { type: 'init'; action: ActionId; reg: Regulation; selected: number; notes: number[] }
  | { type: 'setAction'; action: ActionId; reg: Regulation; notes: number[] }
  | { type: 'setRegulation'; reg: Regulation }
  | { type: 'hardness'; value: number }
  | ({ type: 'key'; note: number } & KeyCommand)
  | { type: 'pedal'; pedal: 'sustain' | 'soft'; value: number }
  | { type: 'time'; scale?: number; paused?: boolean; stepMs?: number }
  | { type: 'select'; note: number }
  | { type: 'replay' }
  | { type: 'program'; steps: ProgramStep[] }
  | { type: 'measure'; id: number; action: ActionId; reg: Regulation; weights: boolean };

export interface FramePayload {
  type: 'frame';
  t: number;
  /** Notes covered by `data`, in order. */
  notes: number[];
  data: Float32Array;
  live: LiveMeasures | null;
  events: SimEvent[];
  sustain: number;
  soft: number;
  /** Simulated seconds per wall second actually achieved / requested (1 = keeping up). */
  load: number;
}

export type FromWorker =
  | { type: 'ready'; action: ActionId; stride: number; notes: number[] }
  | FramePayload
  | { type: 'replay'; frames: Float32Array; times: Float64Array; stride: number }
  | { type: 'measured'; id: number; result: Measurements }
  | { type: 'error'; message: string };
