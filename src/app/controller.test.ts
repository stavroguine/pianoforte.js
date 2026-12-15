import { describe, expect, it, vi } from 'vitest';

vi.mock('../audio/engine', () => ({
  audioSupported: () => false,
  AudioEngine: class {
    running = false;
    start = vi.fn(async () => undefined);
    stop = vi.fn(async () => undefined);
    configure = vi.fn();
    strike = vi.fn();
    damper = vi.fn();
  },
}));

import { Controller } from './controller';
import { Store, type AppState } from './store';
import type { PhysicsClient } from '../physics/client';
import type { FramePayload } from '../physics/protocol';
import { LESSONS } from '../content/lessons';
import { enterStep, stepRegulation, taskDone } from '../lessons/engine';

function setup() {
  const store = new Store({
    lang: 'fr', level: 'discovery', mode: 'explore', action: 'grand', selectedNote: 64, selectedPart: null, hoverPart: null,
    regulation: { grand: {}, upright: {} }, timeScale: 1, paused: false, velocity: 72, sustain: false, soft: false,
    view: { labels: false, xray: false, focus: true, dimensions: true, shell: true }, audio: 'off', midi: { status: 'none', name: '' },
    live: null, measured: {}, measuring: false, lastStrike: null, strikeCount: 0, lesson: null,
    replay: { active: false, position: 0, duration: 0 }, ready: true, load: 0,
  } as AppState);
  const calls: [string, unknown[]][] = [];
  const physics = new Proxy({} as PhysicsClient, {
    get: (_t, prop: string) => {
      if (prop === 'measure') return async () => ({ letoff: 1.2 });
      if (prop === 'replay') return async () => ({ frames: new Float32Array([1, 2, 3, 4]), times: new Float64Array([0.1, 0.2]), stride: 2 });
      if (prop === 'onFrame' || prop === 'onReady' || prop === 'onError') return undefined;
      return (...args: unknown[]) => calls.push([prop, args]);
    },
    set: () => true,
  });
  return { store, calls, c: new Controller(store, physics) };
}

describe('Controller', () => {
  it('starts the physics and marks audio unavailable outside a secure context', () => {
    const { c, calls, store } = setup();
    c.start();
    expect(calls[0][0]).toBe('init');
    expect(store.get().audio).toBe('unavailable');
  });

  it('regulates, resets and applies a worn action', () => {
    const { c, calls, store } = setup();
    c.setRegulation('letoff', 0.5);
    expect(store.get().regulation.grand.letoff).toBe(0.5);
    expect(c.regulation().letoff).toBe(0.5);
    expect(calls.some(([k]) => k === 'setRegulation')).toBe(true);
    c.resetRegulation('letoff');
    expect(store.get().regulation.grand.letoff).toBeUndefined();
    c.applyWorn();
    expect(store.get().regulation.grand.voicing).toBe(165);
    c.resetRegulation();
    expect(store.get().regulation.grand).toEqual({});
  });

  it('sends key, pedal, time and selection commands', () => {
    const { c, calls, store } = setup();
    c.play(64);
    c.drag(64, 3);
    c.release(64);
    c.runTest('mf');
    c.setPedal('sustain', 1);
    c.setTimeScale(0.1);
    c.togglePause();
    c.stepOnce();
    c.selectPart('jack', 66);
    const names = calls.map(([k]) => k);
    expect(names).toEqual(expect.arrayContaining(['key', 'program', 'pedal', 'time', 'select']));
    expect(store.get()).toMatchObject({ sustain: true, timeScale: 0.1, paused: true, selectedPart: 'jack', selectedNote: 66 });
  });

  it('switches action and measures', async () => {
    const { c, store } = setup();
    c.setAction('upright');
    expect(store.get().action).toBe('upright');
    await c.measure(false);
    expect(store.get().measured.letoff).toBe(1.2);
    expect(store.get().measuring).toBe(false);
  });

  it('turns frames into live state and counts strikes', () => {
    const { c, store } = setup();
    const strike = { type: 'strike', note: 64, t: 0, velocity: 3, contactTime: 0.002, maxForce: 10, blocked: false, strings: 3, hardness: 1 } as const;
    (c as unknown as { onFrame: (f: FramePayload) => void }).onFrame({ type: 'frame', t: 1, notes: [], data: new Float32Array(), live: null, events: [strike, strike], sustain: 0, soft: 0, load: 0.2 });
    expect(store.get().strikeCount).toBe(2);
    expect(store.get().lastStrike?.velocity).toBe(3);
    expect(c.strikesSinceStep).toBe(2);
  });

  it('remembers the pose of a key at rest for the part drawings', () => {
    const { c, store } = setup();
    const onFrame = (c as unknown as { onFrame: (f: FramePayload) => void }).onFrame.bind(c);
    const stride = c.spec().bodies.length + 2;
    const frame = (keyAngle: number, depth: number): FramePayload => {
      const data = new Float32Array(2 * stride);
      data[stride] = keyAngle;
      data[2 * stride - 1] = depth;
      return { type: 'frame', t: 1, notes: [63, 64], data, live: null, events: [], sustain: 0, soft: 0, load: 1 };
    };
    expect(c.restPose()).toBeNull();
    onFrame(frame(0, 0)); // not simulated yet
    expect(c.restPose()).toBeNull();
    onFrame(frame(0.03, 0));
    expect(c.restPose()?.[0]).toBeCloseTo(0.03);
    onFrame(frame(-0.02, 0.009)); // key pressed: keep the rest pose
    expect(c.restPose()?.[0]).toBeCloseTo(0.03);
    store.set({ ready: false }); // switching action: ignore frames until the new one is ready
    onFrame(frame(0.05, 0));
    expect(c.restPose()?.[0]).toBeCloseTo(0.03);
    expect(c.restPose('upright')).toBeNull();
  });

  it('cuts a replay window around the last strike', async () => {
    const { c } = setup();
    const r = await c.fetchReplay();
    // No strike yet: the window ends at the last frame and keeps what falls inside it.
    expect(r?.times.length).toBe(1);
    expect(r?.frames.length).toBe(2);
  });
});

describe('lesson engine', () => {
  it('opens steps, applies their set-up and checks tasks', () => {
    const { c, store } = setup();
    const lesson = LESSONS.find((l) => l.id === 'letoff')!;
    const camera = vi.fn();
    enterStep(c, lesson, 1, { camera });
    expect(store.get().lesson).toEqual({ id: 'letoff', step: 1 });
    expect(store.get().regulation.grand.letoff).toBeCloseTo(c.regulation().letoff, 6);
    expect(stepRegulation(lesson, lesson.steps[0])).toEqual({});
    enterStep(c, lesson, 0, { camera });
    expect(camera).toHaveBeenCalledWith('close');
    const task = lesson.steps[3].task!;
    expect(taskDone(task, { ...store.get(), measured: { letoff: 1.1 } }, 0)).toBe(true);
    expect(taskDone(task, { ...store.get(), measured: { letoff: 3 } }, 0)).toBe(false);
    expect(taskDone({ kind: 'play', text: { fr: '', en: '' } }, store.get(), 1)).toBe(true);
    expect(taskDone({ kind: 'select', part: 'jack', text: { fr: '', en: '' } }, { ...store.get(), selectedPart: 'jack' }, 0)).toBe(true);
    expect(taskDone({ kind: 'pedal', pedal: 'soft', text: { fr: '', en: '' } }, { ...store.get(), soft: true }, 0)).toBe(true);
  });

  it('applies the worn preset in the regulation lessons', () => {
    const { c, store } = setup();
    const lesson = LESSONS.find((l) => l.id === 'regulation-upright')!;
    enterStep(c, lesson, 0, { camera: () => undefined });
    expect(store.get().action).toBe('upright');
    expect(store.get().regulation.upright.voicing).toBe(165);
  });
});
