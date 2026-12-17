/** Entry point: layout, store, physics, 3D view, inputs, audio, lessons. */
import './ui/styles.css';
import { ACTIONS } from './actions/registry';
import { ACTION_VISUALS } from './actions/visuals';
import { Controller } from './app/controller';
import { Store, type AppState } from './app/store';
import { partInfo } from './content/parts';
import { setLang, t, tr } from './i18n';
import { startMidi } from './input/midi';
import { PhysicsClient } from './physics/client';
import { ActionView, type PartMeshData } from './render/actionView';
import { PianoShell } from './render/pianoShell';
import { SceneRenderer, type CameraPreset } from './render/scene';
import { createChart, strokeSeries } from './ui/chart';
import { h } from './ui/dom';
import { mountHud } from './ui/hud';
import { mountKeyboard } from './ui/keyboard';
import { setLessonCameraHook } from './ui/lessonPanel';
import { mountSidebar } from './ui/sidebar';
import { mountTopbar } from './ui/topbar';
import { mountTransport } from './ui/transport';

const initial: AppState = {
  lang: navigator.language.startsWith('fr') ? 'fr' : 'en',
  level: 'discovery',
  mode: 'explore',
  action: 'grand',
  selectedNote: 64,
  selectedPart: null,
  hoverPart: null,
  regulation: { grand: {}, upright: {} },
  timeScale: 1,
  paused: false,
  velocity: 72,
  sustain: false,
  soft: false,
  view: { labels: false, xray: false, focus: true, dimensions: true, shell: true },
  audio: 'off',
  midi: { status: 'none', name: '' },
  live: null,
  measured: {},
  measuring: false,
  lastStrike: null,
  strikeCount: 0,
  lesson: null,
  replay: { active: false, position: 0, duration: 0 },
  ready: false,
  load: 0,
};

/** Store fields refreshed by every physics frame (HUD readings, load): they do not change the 3D picture. */
const FRAME_FIELDS: ReadonlySet<keyof AppState> = new Set(['live', 'load', 'lastStrike', 'strikeCount']);

async function main(): Promise<void> {
  const store = new Store(initial);
  setLang(initial.lang);
  const physics = new PhysicsClient();
  const c = new Controller(store, physics);

  const header = h('header', { class: 'topbar' });
  const viewport = h('main', { class: 'viewport' });
  const aside = h('aside', { class: 'sidebar', 'aria-label': t('partsTitle') });
  const footer = h('footer', { class: 'transport' });
  const loading = h('div', { class: 'loading' }, t('loading'));
  viewport.appendChild(loading);
  document.body.appendChild(h('div', { class: 'app' }, header, viewport, aside, footer));

  const scene = new SceneRenderer(viewport);
  await scene.init();
  let view: ActionView | null = null;
  let shell: PianoShell | null = null;
  const camera = (p: CameraPreset): void => {
    if (!view) return;
    const s = store.get();
    if (p === 'piano' && shell) {
      const pv = shell.pianoView();
      if (!s.view.shell) store.set({ view: { ...s.view, shell: true } });
      scene.goTo(pv.offset, pv.target, 1100);
      return;
    }
    const partTarget = p === 'close' && s.selectedPart ? view.partPoint(s.selectedNote, s.selectedPart) : null;
    scene.goTo(p, partTarget ?? view.focusPoint(s.selectedNote));
  };
  setLessonCameraHook(camera);

  const buildView = (): void => {
    view?.dispose();
    shell?.dispose();
    const action = store.get().action;
    view = new ActionView(ACTIONS[action], ACTION_VISUALS[action], c.regulation());
    scene.setView(view);
    shell = new PianoShell(action, view.materials);
    shell.group.visible = store.get().view.shell;
    scene.world.add(shell.group);
    view.setSelection(store.get().selectedNote, store.get().selectedPart);
    view.setViewMode({ xray: store.get().view.xray, focus: store.get().view.focus });
    scene.goTo('side', view.focusPoint(store.get().selectedNote), 10);
    updateLabels();
  };
  const updateLabels = (): void => {
    if (!view) return;
    const s = store.get();
    if (!s.view.labels) return scene.setLabels([]);
    const items = view.labelAnchors(s.selectedNote)
      .filter((a) => partInfo(s.action, a.part) && (s.level === 'technician' || partInfo(s.action, a.part)?.level === 'discovery'))
      .map((a) => ({ object: a.object, local: a.local, text: tr(partInfo(s.action, a.part)!.name) }));
    scene.setLabels(items);
  };

  const chart = createChart();
  mountTopbar(header, c);
  mountSidebar(aside, c, { chart: chart.el });
  mountHud(viewport, c, camera);
  mountKeyboard(viewport, c);

  // Slow-motion replay of the last stroke.
  let replayRaf = 0;
  const stopReplay = (): void => {
    cancelAnimationFrame(replayRaf);
    store.set({ replay: { active: false, position: 0, duration: 0 } });
  };
  const startReplay = async (): Promise<void> => {
    const data = await c.fetchReplay();
    if (!data || !view) return;
    const per = data.frames.length / data.times.length;
    const duration = data.times[data.times.length - 1] - data.times[0];
    chart.draw(strokeSeries(c.spec(), c.regulation(), data, store.get().selectedNote));
    const factor = store.get().timeScale < 1 ? store.get().timeScale : 0.04;
    const t0 = performance.now();
    store.set({ replay: { active: true, position: 0, duration } });
    const tick = (): void => {
      const simT = (((performance.now() - t0) / 1000) * factor) % duration;
      const i = data.times.findIndex((x) => x - data.times[0] >= simT);
      const frame = data.frames.subarray(Math.max(0, i) * per, (Math.max(0, i) + 1) * per);
      view?.update(frame);
      scene.invalidateMotion();
      replayRaf = requestAnimationFrame(tick);
    };
    tick();
  };
  mountTransport(footer, c, { start: () => void startReplay(), stop: stopReplay });

  c.frameListener = (f) => {
    if (store.get().replay.active || !view) return;
    view.update(f.data);
    view.applyPedals(f.sustain, f.soft);
    // Workers send frames only while something moves.
    scene.invalidateMotion();
    // Static rows of the other notes take the rest pose of a simulated key at rest.
    const rest = c.restPose();
    if (shell && rest) shell.buildRows(view, rest);
  };
  scene.onFrame = () => {
    if (!view) return;
    const far = shell && store.get().view.shell ? shell.update(scene.camera, scene.controls.target) : false;
    view.setFar(far);
  };

  store.select((s) => s.action, buildView);
  // Any state change (selection, hover, view options, regulation…) may change the picture,
  // except the fields every physics frame refreshes: they feed the HUD, and the frame itself
  // already asks for a (rate-limited) redraw.
  let shown = store.get();
  store.select((s) => s, (s) => {
    const prev = shown;
    shown = s;
    if ((Object.keys(s) as (keyof AppState)[]).some((k) => s[k] !== prev[k] && !FRAME_FIELDS.has(k))) scene.invalidate();
  }, false);
  store.select((s) => s.ready, (ready) => loading.toggleAttribute('hidden', ready));
  store.select((s) => `${s.selectedNote}|${s.selectedPart}`, () => view?.setSelection(store.get().selectedNote, store.get().selectedPart));
  store.select((s) => s.hoverPart, (p) => view?.setHover(p));
  store.select((s) => s.selectedNote, (n) => view && scene.retarget(view.focusPoint(n)), false);
  store.select((s) => s.view, (v) => {
    view?.setViewMode({ xray: v.xray, focus: v.focus });
    if (shell) shell.group.visible = v.shell;
    updateLabels();
  });
  store.select((s) => `${s.selectedNote}|${s.lang}|${s.level}`, updateLabels);
  store.select((s) => s.regulation, () => view?.applyRegulation(c.regulation()), false);

  bindPicking(scene, c, () => view);
  void startMidi({
    noteOn: (note, vel) => c.play(note, vel),
    noteOff: (note) => c.release(note),
    pedal: (p, v) => c.setPedal(p, v),
    status: (status, name) => store.set({ midi: { status, name } }),
  });
  c.start();
  c.scheduleMeasure(1500);
}

/** Hover highlights a part; click selects it; pressing a key top plays it. */
function bindPicking(scene: SceneRenderer, c: Controller, getView: () => ActionView | null): void {
  const canvas = scene.renderer.domElement;
  let down: { x: number; y: number; data: PartMeshData | null } | null = null;
  let playing: number | null = null;
  let hoverQueued = false;
  canvas.addEventListener('pointermove', (e) => {
    if (hoverQueued || down) return;
    hoverQueued = true;
    requestAnimationFrame(() => {
      hoverQueued = false;
      const hit = scene.pick(e.clientX, e.clientY);
      const part = hit && hit.data.note === c.store.get().selectedNote ? hit.data.part : hit?.data.note === -1 ? hit.data.part : null;
      c.store.set({ hoverPart: part });
      canvas.style.cursor = hit ? 'pointer' : 'grab';
    });
  });
  canvas.addEventListener('pointerdown', (e) => {
    const hit = scene.pick(e.clientX, e.clientY);
    down = { x: e.clientX, y: e.clientY, data: hit?.data ?? null };
    if (hit?.data.playable && hit.data.note >= 0) {
      playing = hit.data.note;
      scene.controls.enabled = false;
      c.selectNote(hit.data.note);
      c.play(hit.data.note);
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (playing !== null) {
      c.release(playing);
      playing = null;
      scene.controls.enabled = true;
    } else if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4) {
      const d = down.data;
      if (d && getView()) c.selectPart(d.part, d.note >= 0 ? d.note : undefined);
      else if (!d) c.selectPart(null);
    }
    down = null;
  });
}

void main();
