/** Canvas chart of the last stroke: hammer–string distance and key depth over time. */
import { t } from '../i18n';
import { buildModel, type RegulationValues } from '../physics/model';
import { KeySim } from '../physics/keySim';
import { hammerGap } from '../physics/measure';
import { NOTES } from '../physics/simulation';
import type { ReplayData } from '../physics/client';
import type { ActionSpec } from '../spec/types';
import { h } from './dom';

export interface StrokeSeries {
  time: number[];
  hammer: number[];
  key: number[];
}

/** Hammer gap and key depth (mm) of one note over a replay window. */
export function strokeSeries(spec: ActionSpec, reg: RegulationValues, data: ReplayData, note: number): StrokeSeries {
  const idx = NOTES.indexOf(note);
  const sim = new KeySim(buildModel(spec, reg, { note, black: false }), note);
  const nb = spec.bodies.length;
  const per = data.frames.length / data.times.length;
  const out: StrokeSeries = { time: [], hammer: [], key: [] };
  for (let i = 0; i < data.times.length; i++) {
    const o = i * per + idx * data.stride;
    for (let j = 0; j < nb; j++) sim.dyn.q[j] = data.frames[o + j];
    sim.dyn.s = data.frames[o + nb];
    out.time.push((data.times[i] - data.times[0]) * 1000);
    out.hammer.push(hammerGap(sim) * 1000);
    out.key.push(data.frames[o + nb + 1] * 1000);
  }
  return out;
}

export function createChart(): { el: HTMLCanvasElement; draw: (s: StrokeSeries | null) => void } {
  const el = h('canvas', { class: 'chart', width: 704, height: 300, role: 'img', 'aria-label': t('chartTitle') });
  const draw = (s: StrokeSeries | null): void => {
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const W = el.width;
    const H = el.height;
    ctx.clearRect(0, 0, W, H);
    ctx.font = '20px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#5b5146';
    if (!s || s.time.length < 2) {
      ctx.fillText('—', W / 2, H / 2);
      return;
    }
    const pad = { l: 56, r: 16, t: 16, b: 40 };
    const tMax = s.time[s.time.length - 1];
    const yMax = 50;
    const x = (v: number): number => pad.l + (v / tMax) * (W - pad.l - pad.r);
    const y = (v: number): number => pad.t + (1 - Math.min(yMax, Math.max(0, v)) / yMax) * (H - pad.t - pad.b);
    ctx.strokeStyle = '#d6cab2';
    ctx.lineWidth = 1;
    for (let g = 0; g <= yMax; g += 10) {
      ctx.beginPath();
      ctx.moveTo(pad.l, y(g));
      ctx.lineTo(W - pad.r, y(g));
      ctx.stroke();
      ctx.fillText(String(g), 12, y(g) + 6);
    }
    const line = (vals: number[], color: string, scale = 1): void => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      vals.forEach((v, i) => (i ? ctx.lineTo(x(s.time[i]), y(v * scale)) : ctx.moveTo(x(s.time[i]), y(v * scale))));
      ctx.stroke();
    };
    line(s.hammer, '#2f5d74');
    line(s.key, '#c8462b', 4);
    ctx.fillStyle = '#2f5d74';
    ctx.fillText(t('chartHammer'), pad.l + 6, pad.t + 20);
    ctx.fillStyle = '#c8462b';
    ctx.fillText(`${t('chartKey')} ×4`, pad.l + 6, pad.t + 44);
    ctx.fillStyle = '#5b5146';
    ctx.fillText(`${t('chartTime')} 0 – ${Math.round(tMax)}`, pad.l, H - 10);
  };
  draw(null);
  return { el, draw };
}
