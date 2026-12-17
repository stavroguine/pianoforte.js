/**
 * Dev helper: CPU and memory of the app in headless Chromium (Linux /proc), idle and
 * while playing E4 every half second (PLAY_EVERY=ms to change it). Run it against a production build
 * (`npm run build && npx vite preview`), e.g. `URL=http://localhost:4173/ npx tsx scripts/perf.ts`.
 *
 * CPU is the time used by every Chromium process, in % of one core. Headless Chromium
 * renders with SwiftShader (on the CPU), so the GPU process share is much larger than on
 * a machine with a real GPU; compare runs with each other, not with a desktop browser.
 * Memory is PSS (shared pages split between the processes that map them).
 * Draw calls are counted by wrapping the WebGL draw functions (a multi-draw counts as one).
 */
import { chromium } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { execSync } from 'node:child_process';

const url = process.env.URL ?? 'http://localhost:4173/';
const IDLE_S = Number(process.env.IDLE_S ?? 20);
const PLAY_S = Number(process.env.PLAY_S ?? 10);
/** Time between two clicks on the key (ms). */
const PLAY_EVERY = Number(process.env.PLAY_EVERY ?? 500);
const CLK_TCK = Number(execSync('getconf CLK_TCK').toString().trim()) || 100;

interface Proc {
  pid: number;
  ppid: number;
  ticks: number;
}

/** Fields of a /proc stat file (/proc/<pid>/stat by default) after the command name. */
function statFields(pid: number, path = `/proc/${pid}/stat`): string[] | null {
  try {
    const s = readFileSync(path, 'utf8');
    return s.slice(s.lastIndexOf(')') + 2).split(' ');
  } catch {
    return null;
  }
}

/** Every process descended from this one (Chromium and its helpers). */
function descendants(): Proc[] {
  const all: Proc[] = [];
  for (const d of readdirSync('/proc')) {
    if (!/^\d+$/.test(d)) continue;
    const f = statFields(Number(d));
    if (f) all.push({ pid: Number(d), ppid: Number(f[1]), ticks: Number(f[11]) + Number(f[12]) });
  }
  const mine = new Set([process.pid]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const p of all) if (mine.has(p.ppid) && !mine.has(p.pid)) (mine.add(p.pid), (grew = true));
  }
  return all.filter((p) => p.pid !== process.pid && mine.has(p.pid));
}

function kind(pid: number): string {
  try {
    const cmd = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
    const m = /--type=([a-z-]+)/.exec(cmd);
    return m ? m[1] : 'browser';
  } catch {
    return 'gone';
  }
}

function pssMb(pid: number): number {
  try {
    const m = /^Pss:\s+(\d+) kB/m.exec(readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8'));
    return m ? Number(m[1]) / 1024 : 0;
  } catch {
    return 0;
  }
}

/** CPU ticks of each thread of a process, keyed by thread id, with the thread name. */
function threads(pid: number): Map<number, { name: string; ticks: number }> {
  const out = new Map<number, { name: string; ticks: number }>();
  try {
    for (const tid of readdirSync(`/proc/${pid}/task`)) {
      const f = statFields(Number(tid), `/proc/${pid}/task/${tid}/stat`) ?? [];
      const name = readFileSync(`/proc/${pid}/task/${tid}/comm`, 'utf8').trim();
      out.set(Number(tid), { name, ticks: Number(f[11]) + Number(f[12]) });
    }
  } catch {
    /* process gone */
  }
  return out;
}

/** CPU (% of one core) per thread name of the renderer processes while `during` runs. */
async function rendererThreads(during: () => Promise<void>): Promise<Record<string, number>> {
  const pids = descendants().filter((p) => kind(p.pid) === 'renderer').map((p) => p.pid);
  const before = new Map(pids.flatMap((pid) => [...threads(pid)]));
  const t0 = performance.now();
  await during();
  const seconds = (performance.now() - t0) / 1000;
  const out: Record<string, number> = {};
  for (const pid of pids) {
    for (const [tid, th] of threads(pid)) {
      const v = ((th.ticks - (before.get(tid)?.ticks ?? 0)) / CLK_TCK / seconds) * 100;
      // SPLIT=1: one entry per thread (e.g. each physics worker) instead of one per thread name.
      const key = process.env.SPLIT === '1' ? `${th.name}#${tid}` : th.name;
      if (v >= 0.05) out[key] = (out[key] ?? 0) + v;
    }
  }
  return out;
}

/** CPU (% of one core) per process kind while `during` runs. */
async function cpu(during: () => Promise<void>): Promise<Record<string, number>> {
  const before = new Map(descendants().map((p) => [p.pid, p.ticks]));
  const t0 = performance.now();
  await during();
  const seconds = (performance.now() - t0) / 1000;
  const out: Record<string, number> = {};
  for (const p of descendants()) {
    const k = kind(p.pid);
    out[k] = (out[k] ?? 0) + ((p.ticks - (before.get(p.pid) ?? 0)) / CLK_TCK / seconds) * 100;
  }
  out.total = Object.values(out).reduce((a, b) => a + b, 0);
  return out;
}

function memory(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of descendants()) {
    const k = kind(p.pid);
    out[k] = (out[k] ?? 0) + pssMb(p.pid);
  }
  out.total = Object.values(out).reduce((a, b) => a + b, 0);
  return out;
}

const fmt = (r: Record<string, number>, unit: string): string =>
  Object.entries(r).sort(([a], [b]) => (a === 'total' ? 1 : b === 'total' ? -1 : a.localeCompare(b)))
    .map(([k, v]) => `${k} ${v.toFixed(1)}${unit}`).join(' · ');

// GPU=1: hardware rendering through the full Chromium build (new headless mode).
const gpu = process.env.GPU === '1';
const browser = await chromium.launch(gpu
  ? { channel: 'chromium', args: ['--enable-gpu', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] }
  : { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
// Count WebGL draw calls, and the animation frames that drew something. A string, so that the
// bundler's helpers do not leak into the page.
await page.addInitScript(`(() => {
  const w = window;
  w.__draws = 0; w.__drawnFrames = 0;
  let last = 0;
  const tick = () => { if (w.__draws !== last) { w.__drawnFrames++; last = w.__draws; } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const wrap = (o, names) => { for (const n of names) { const f = o[n]; if (typeof f !== 'function') continue;
    o[n] = function (...a) { w.__draws++; return f.apply(this, a); }; } };
  const P = WebGL2RenderingContext.prototype;
  wrap(P, ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']);
  const getExt = P.getExtension;
  P.getExtension = function (name) {
    const e = getExt.call(this, name);
    if (e && name === 'WEBGL_multi_draw' && !e.__wrapped) { e.__wrapped = true;
      wrap(e, ['multiDrawArraysWEBGL', 'multiDrawElementsWEBGL', 'multiDrawArraysInstancedWEBGL', 'multiDrawElementsInstancedWEBGL']); }
    return e;
  };
})()`);
await page.goto(url);
await page.waitForSelector('.loading[hidden]', { state: 'attached', timeout: 60_000 });
await page.waitForTimeout(3000);
const glRenderer = await page.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl2');
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  return gl && ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'none';
});

let idleThreads: Record<string, number> = {};
const idle = await cpu(async () => {
  idleThreads = await rendererThreads(() => page.waitForTimeout(IDLE_S * 1000));
});
const memIdle = memory();
const cdp = await page.context().newCDPSession(page);
await cdp.send('Performance.enable');
const { metrics } = await cdp.send('Performance.getMetrics');
const heap = (metrics.find((m) => m.name === 'JSHeapUsedSize')?.value ?? 0) / 2 ** 20;

// Keys are clicked at fixed times with raw mouse events (no actionability waits), so every
// build gets the same number of strokes whatever its frame rate.
// The same key every time (E4, selected at start-up): playing another key selects it, and the
// camera then glides to it, which would measure camera moves rather than the action.
const boxes = await Promise.all([2, 2, 2].map((i) => page.locator('.keyboard .white').nth(i).boundingBox()));
const drawCounts = (): Promise<[number, number]> => page.evaluate('[window.__draws, window.__drawnFrames]') as Promise<[number, number]>;
const [draws0, frames0] = await drawCounts();
let playThreads: Record<string, number> = {};
let strokes = 0;
const playing = await cpu(async () => {
  playThreads = await rendererThreads(async () => {
    const t0 = performance.now();
    for (let i = 0; i < (PLAY_S * 1000) / PLAY_EVERY; i++) {
      const b = boxes[i % 3];
      if (b) await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.8);
      strokes++;
      const next = t0 + (i + 1) * PLAY_EVERY - performance.now();
      if (next > 0) await page.waitForTimeout(next);
    }
  });
});
const memPlaying = memory();
const [draws1, frames1] = await drawCounts();
const drawnFrames = frames1 - frames0;

console.log(`url ${url} · GL ${glRenderer}`);
console.log(`CPU idle (${IDLE_S} s):      ${fmt(idle, '%')}`);
console.log(`  renderer threads idle: ${Object.entries(idleThreads).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(1)}%`).join(' · ')}`);
console.log(`CPU playing (${PLAY_S} s, ${strokes} strokes): ${fmt(playing, '%')}`);
console.log(`  renderer threads playing: ${Object.entries(playThreads).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(1)}%`).join(' · ')}`);
console.log(`  frames drawn: ${(drawnFrames / PLAY_S).toFixed(1)}/s · draw calls per frame: ${drawnFrames ? ((draws1 - draws0) / drawnFrames).toFixed(0) : '-'}`);
console.log(`Memory idle (PSS):     ${fmt(memIdle, ' MB')}`);
console.log(`Memory after playing:  ${fmt(memPlaying, ' MB')}`);
console.log(`Main-thread JS heap:   ${heap.toFixed(1)} MB`);
await browser.close();
