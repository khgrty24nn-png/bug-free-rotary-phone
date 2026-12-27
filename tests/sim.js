// Makes up GPS recordings of ski days on the real piste shapes, with the errors a phone in a jacket has.
import { readFileSync } from 'node:fs';
import { Path, Dem, toLL, toXY, dist } from '../js/geo.js';

export const data = JSON.parse(readFileSync(new URL('../data/pistes.json', import.meta.url)));
const bin = readFileSync(new URL('../data/dem.bin', import.meta.url));
export const dem = new Dem(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));

export function rng(seed) {
  let a = seed >>> 0;
  const u = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  u.normal = () => Math.sqrt(-2 * Math.log(u() || 1e-9)) * Math.cos(2 * Math.PI * u());
  return u;
}

const PACE = { chair: 2.6, gondola: 5.6, carpet: .8, drag: 2.4 };

/** plan: [{ lift }, { piste, from?, to? }, { wait: seconds, blur?: metres of extra error, as inside a hut }]. sleep: [[from, to], ...] as shares of a leg index. */
export function simulate(plan, { seed = 1, noise = 5, t0 = Date.UTC(2026, 11, 28, 8, 0), swing = 9 } = {}) {
  const r = rng(seed), out = [], legs = [];
  let t = t0, at = null, ex = r.normal() * noise, ey = r.normal() * noise;
  const emit = (xy, spd) => {
    const k = Math.exp(-1 / 18), s = noise * Math.sqrt(1 - k * k);       // slow drift, as real receivers have
    ex = ex * k + r.normal() * s; ey = ey * k + r.normal() * s;
    const [lon, lat] = toLL(xy[0] + ex + r.normal() * 1.2, xy[1] + ey + r.normal() * 1.2), z = dem.at(...toLL(...xy));
    out.push({ t, lon, lat, acc: 4 + Math.abs(r.normal()) * 6, alt: z == null ? null : z + r.normal() * 4, spd: Math.max(0, spd + r.normal() * .4) });
    t += 1000; at = xy;
  };
  const walk = to => {
    if (!at) return;
    const from = at, d = dist(from, to), n = Math.floor(d / 2.2);
    for (let i = 1; i <= n; i++) emit([from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n], 2.2);
  };
  for (const leg of plan) {
    const start = out.length;
    if (leg.wait) {
      const c = at, b = leg.blur ?? 0, k = Math.exp(-1 / 40), g = b * Math.sqrt(1 - k * k); let bx = 0, by = 0;
      for (let i = 0; i < leg.wait; i++) { bx = bx * k + r.normal() * g; by = by * k + r.normal() * g; emit([c[0] + bx + r.normal() * .4, c[1] + by + r.normal() * .4], 0); if (b) out[out.length - 1].acc = 15 + b; }
      at = c;
    }
    else if (leg.lift) {
      const l = data.lifts.find(x => x.id === leg.lift), p = new Path(l.line);
      walk(p.at(0)); for (let i = 0; i < 25; i++) emit(p.at(0), .1);
      for (let s = 0; s < p.len; s += PACE[l.t]) emit(p.at(s), PACE[l.t]);
    } else {
      const q = data.pistes.find(x => x.id === leg.piste), p = new Path(q.line), phase = r() * 6, a = (leg.from ?? 0) * p.len, b = (leg.to ?? 1) * p.len;
      walk(p.at(a));
      const base = q.kind === 'baby' ? 3 : 5 + r() * 6; let v = 2;
      for (let s = a; s < b; s += v) {
        v += ((base * (.7 + .5 * Math.sin(s / 170 + phase))) - v) * .15;
        const c = p.at(s), d = p.at(s + 4), h = Math.atan2(d[1] - c[1], d[0] - c[0]);
        const w = Math.min(swing, p.len / 12), o = w * (Math.sin(s / 17 + phase) * .55 + Math.sin(s / 140 + phase * 2) * .6);
        emit([c[0] - Math.sin(h) * o, c[1] + Math.cos(h) * o], v);
        if (r() < .0015) { const here = at; for (let i = 0; i < 20 + r() * 40; i++) emit(here, 0); }
      }
    }
    legs.push({ ...leg, start, end: out.length - 1 });
  }
  return { points: out, legs };
}

/** Drop the points between two shares of a leg: the phone was locked in a pocket. */
export function sleep(sim, leg, from, to) {
  const { start, end } = sim.legs[leg], a = start + (end - start) * from, b = start + (end - start) * to;
  return { ...sim, points: sim.points.filter((_, i) => i < a || i > b) };
}

/** The lift whose top is closest to where a piste starts, and the one whose base is closest to its end. */
export function liftsFor(id) {
  const q = data.pistes.find(x => x.id === id), top = toXY(...q.line[0]), end = toXY(...q.line[q.line.length - 1]);
  const by = f => [...data.lifts].map(l => ({ l, d: dist(f(l), f === base ? end : top) })).sort((a, b) => a.d - b.d)[0];
  const head = l => toXY(...l.line[l.line.length - 1]), base = l => toXY(...l.line[0]);
  const u = by(head), d = by(base);
  return { up: u.d < 350 ? u.l.id : null, down: d.d < 350 ? d.l.id : null };
}
