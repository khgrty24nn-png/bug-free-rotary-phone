// Turns GPS points into a ski day: which lifts, which pistes, how long, how far down.
// Pure logic, no browser APIs, so tests can feed it simulated days.
//
// A point is { t: ms, lon, lat, acc?: metres, alt?: metres, spd?: m/s }.
//
// The idea: rides up are easy to recognise (you follow a straight cable, uphill, at a steady pace), so find
// those first. Whatever lies between two rides is a descent, and each descent is matched to the piste shapes.

import { Path, toXY, dist, clamp } from './geo.js';

const GAP_MS = 25_000;        // longer than this without a point: the phone was asleep
const STEP = 12;              // metres between samples when comparing shapes
const NEAR = 28;              // metres from the piste centre line that still count as "on it"
const PART = .52;             // share of a piste you must ski for it to count

export function prepare(pistes, lifts) {
  return {
    pistes: pistes.map(p => {
      const path = new Path(p.line), pts = path.sample(STEP), n = pts.length - 1;
      const core = pts.map((_, i) => p.core.some(([a, b]) => i / n >= a - .001 && i / n <= b + .001));
      return { id: p.id, baby: p.kind === 'baby', path, pts, core, coreN: core.filter(Boolean).length || pts.length, drop: p.drop, len: path.len };
    }),
    lifts: lifts.map(l => ({ id: l.id, path: new Path(l.line), rise: l.rise, t: l.t })),
  };
}

const height = (p, dem) => dem?.at(p.lon, p.lat) ?? p.alt ?? null;

export function clean(points) {
  const out = [];
  for (const p of points) {
    if (!(p.lon > 5 && p.lon < 20 && p.lat > 35 && p.lat < 60) || (p.acc ?? 0) > 65) continue;
    const q = { ...p, xy: toXY(p.lon, p.lat) }, last = out[out.length - 1];
    if (last) {
      const dt = (q.t - last.t) / 1000;
      if (dt <= 0) continue;
      if (dist(q.xy, last.xy) / dt > 45 && dt < 20) continue;      // a jump no skier can make
    }
    out.push(q);
  }
  return out;
}

// ---------------------------------------------------------------- rides up

function liftRides(pts, ctx, dem) {
  const found = [];
  for (const l of ctx.lifts) {
    const L = l.path.len;
    let a = -1, top = -1, last = -1, sumD = 0, n = 0, s0 = 0, topAt = -1;
    const close = () => {
      if (a >= 0) {
        const gain = top - s0, secs = (pts[topAt].t - pts[a].t) / 1000, pace = gain / (secs || 1);
        const za = height(pts[a], dem), zb = height(pts[topAt], dem), need = l.rise * gain / L;
        const up = need < 8 || za == null || zb == null || zb - za > .45 * need;
        if (gain >= Math.min(Math.max(.4 * L, 40), 160) && pace > .3 && pace < 9 && up && sumD / n < 26)
          found.push({ type: 'lift', id: l.id, a, b: topAt, gain, part: gain / L, score: gain * (1 - sumD / n / 70) });
      }
      a = -1;
    };
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], reach = clamp(18 + .7 * (p.acc ?? 8), 20, 42);
      if (l.path.away(p.xy) > reach) { if (a >= 0 && p.t - pts[last].t > 12_000) close(); continue; }
      const { d, s } = l.path.nearest(p.xy);
      if (d > reach) { if (a >= 0 && p.t - pts[last].t > 12_000) close(); continue; }
      if (a >= 0 && s < top - 18) close();                          // going back down: not a ride
      if (a < 0) { a = i; s0 = s; top = s; topAt = i; sumD = 0; n = 0; }
      if (s <= s0 + 3 && top < s0 + 12) { a = i; s0 = s; top = s; topAt = i; sumD = 0; n = 0; }   // still queueing
      if (s > top) { top = s; topAt = i; }
      sumD += d; n++; last = i;
    }
    close();
  }
  found.sort((x, y) => y.score - x.score);
  const kept = [];
  for (const f of found) if (!kept.some(k => f.a < k.b && k.a < f.b)) kept.push(f);
  return kept.sort((x, y) => x.a - y.a);
}

// ---------------------------------------------------------------- matching a descent to the piste shapes

/** Thin the track to one sample every STEP metres, remembering where the phone was asleep. */
function resample(pts, a, b) {
  const out = [{ xy: pts[a].xy, t: pts[a].t, gap: false }];
  for (let i = a + 1; i <= b; i++) {
    let prev = out[out.length - 1];
    const p = pts[i], slept = p.t - pts[i - 1].t > GAP_MS && dist(p.xy, pts[i - 1].xy) > 60;
    if (slept) { out.push({ xy: p.xy, t: p.t, gap: true }); continue; }
    let d = dist(prev.xy, p.xy);
    while (d >= STEP) {
      const f = STEP / d, xy = [prev.xy[0] + (p.xy[0] - prev.xy[0]) * f, prev.xy[1] + (p.xy[1] - prev.xy[1]) * f];
      out.push(prev = { xy, t: prev.t + (p.t - prev.t) * f, gap: false });
      d = dist(prev.xy, p.xy);
    }
  }
  return out;
}

/** Best stretch where track and piste run together in the same direction (local alignment). */
function align(track, r) {
  const K = r.pts.length, J = track.length;
  let score = new Float32Array(K), from = new Int32Array(K), best = null;
  const link = [];                                     // for each cell: packed start (j0 * K + k0)
  for (let j = 0; j < J; j++) {
    const q = track[j].xy, next = new Float32Array(K), nf = new Int32Array(K), jump = track[j].gap;
    let pm = 0, pf = -1;                               // best score so far among lower k, for sleeping gaps
    for (let k = 0; k < K; k++) {
      let prev = 0, pfrom = -1;
      if (jump) {
        if (score[k] > pm) { pm = score[k]; pf = from[k]; }
        prev = pm - .5; pfrom = pf;
      } else {
        for (let h = 0; h <= 3 && k - h >= 0; h++) {
          const v = score[k - h] - (h === 0 ? .55 : h === 3 ? .25 : 0);
          if (v > prev) { prev = v; pfrom = from[k - h]; }
        }
      }
      if (prev <= 0) { prev = 0; pfrom = j * K + k; }
      const d = Math.hypot(q[0] - r.pts[k][0], q[1] - r.pts[k][1]);
      const v = prev + Math.max(-1.4, 1 - (d / NEAR) ** 2);
      if (v > 0) { next[k] = v; nf[k] = pfrom; if (!best || v > best.v) best = { v, j1: j, k1: k, from: pfrom }; }
    }
    score = next; from = nf; link.push(0);
  }
  if (!best) return null;
  const j0 = Math.floor(best.from / K), k0 = best.from % K, { j1, k1 } = best;
  if (k1 <= k0) return null;

  // What was really seen, and what is only presumed because the phone slept through it.
  const seen = new Uint8Array(K);
  let k = k0, sumD = 0, n = 0;
  for (let j = j0; j <= j1; j++) {
    let bd = Infinity, bk = k;
    for (let h = k; h <= (track[j].gap ? k1 : Math.min(k1, k + 5)); h++) {
      const d = Math.hypot(track[j].xy[0] - r.pts[h][0], track[j].xy[1] - r.pts[h][1]);
      if (d < bd) { bd = d; bk = h; }
    }
    if (!track[j].gap) for (let h = k; h <= bk; h++) seen[h] = 1;
    k = bk; seen[k] = 1; sumD += Math.min(bd, 60); n++;
  }
  let obs = 0, core = 0, coreObs = 0;
  for (let h = k0; h <= k1; h++) {
    if (seen[h]) obs++;
    if (r.core[h]) { core++; if (seen[h]) coreObs++; }
  }
  return { id: r.id, r, j0, j1, k0, k1, off: sumD / n, all: (k1 - k0) / (K - 1), obs: obs / K, core: core / r.coreN, coreObs: coreObs / r.coreN };
}

function matchPistes(track, ctx) {
  const xs = track.map(q => q.xy[0]), ys = track.map(q => q.xy[1]);
  const [x0, y0, x1, y1] = [Math.min(...xs) - 50, Math.min(...ys) - 50, Math.max(...xs) + 50, Math.max(...ys) + 50];
  const out = [];
  for (const r of ctx.pistes) {
    const [a, b, c, d] = r.path.box;
    if (a > x1 || c < x0 || b > y1 || d < y0) continue;
    const m = align(track, r);
    if (m) out.push(m);
  }
  return out;
}

/**
 * The phone slept through (part of) the run. All we know is where it was last seen and where it woke up,
 * so list the pistes that lead from the first spot to the second, best fit first.
 */
function bridge(track, ctx) {
  const out = new Map();
  for (let j = 1; j < track.length; j++) {
    if (!track[j].gap) continue;
    const A = track[j - 1].xy, B = track[j].xy;
    for (const r of ctx.pistes) {
      if (r.path.away(A) > 260 || r.path.away(B) > 260) continue;
      const a = r.path.nearest(A), b = r.path.nearest(B), part = (b.s - a.s) / r.len;
      if (a.d > 260 || b.d > 260 || part < .35) continue;
      const cost = a.d + b.d + (1 - part) * Math.min(r.len, 900) * .6;
      if (!out.has(r.id) || cost < out.get(r.id)) out.set(r.id, cost);
    }
  }
  return [...out].sort((x, y) => x[1] - y[1]).map(([id]) => id);
}

function choose(found, track) {
  const good = found.filter(m => m.all >= PART && m.core >= PART && m.off < 30);
  const value = m => (m.j1 - m.j0 + 1) * (1 - m.off / 55) * (.6 + .4 * m.obs) + (m.k1 - m.k0) * .5;
  good.sort((x, y) => value(y) - value(x));
  const picked = [], used = new Uint8Array(track.length);
  for (const m of good) {
    if (m.r.baby && picked.some(o => !o.r.baby)) continue;            // just crossing the nursery slope
    let free = 0;
    for (let j = m.j0; j <= m.j1; j++) if (!used[j]) free++;
    if (free / (m.j1 - m.j0 + 1) < .6) continue;
    for (let j = m.j0; j <= m.j1; j++) used[j] = 1;
    picked.push(m);
  }
  return picked.sort((x, y) => x.j0 - y.j0);
}

// ---------------------------------------------------------------- numbers for one descent

function topSpeed(pts, a, b) {
  let best = 0;
  for (let i = a; i <= b; i++) {
    let j = i;
    while (j < b && pts[j].t - pts[i].t < 3000) j++;
    const dt = (pts[j].t - pts[i].t) / 1000;
    if (dt < 2.5 || dt > 6) continue;
    const given = pts.slice(i, j + 1).map(p => p.spd).filter(v => v != null && v >= 0);
    const v = given.length ? given.reduce((x, y) => x + y, 0) / given.length : dist(pts[i].xy, pts[j].xy) / dt;
    if (v > best && v < 40) best = v;
  }
  return best * 3.6;
}

/** Skiing time: long stops do not count. Inside a hut the position wanders about, so longer stops may wander further. */
function movingMs(pts, a, b) {
  let total = pts[b].t - pts[a].t, i = a;
  while (i < b) {
    let next = i + 1;
    for (const [reach, least] of [[90, 420_000], [25, 180_000]]) {
      let j = i; while (j < b && dist(pts[j + 1].xy, pts[i].xy) < reach) j++;
      if (pts[j].t - pts[i].t > least) { total -= pts[j].t - pts[i].t; next = Math.max(next, j); break; }
    }
    i = next;
  }
  return Math.max(0, total);
}

/** Lunch at the bottom is not part of the run: if they stood there for over a minute, it ended when they arrived. */
function arrival(pts, a, b) {
  let i = b;
  while (i > a && dist(pts[i - 1].xy, pts[b].xy) < 30) i--;
  return pts[b].t - pts[i].t > 60_000 ? i : b;
}

function describe(pts, a, b, dem) {
  let d = 0;
  for (let i = a + 1; i <= b; i++) d += dist(pts[i - 1].xy, pts[i].xy);
  const za = height(pts[a], dem), zb = height(pts[b], dem);
  return { t0: pts[a].t, t1: pts[b].t, dur: Math.round(movingMs(pts, a, b) / 1000), dist: Math.round(d),
           drop: za != null && zb != null ? Math.round(za - zb) : null, vmax: Math.round(topSpeed(pts, a, b)) };
}

function descents(pts, a, b, ctx, dem, between = false) {
  if (b - a < 1) return [];
  const z = i => height(pts[i], dem) ?? 0;
  let hi = a, lo = b;                                 // skip the fiddling at the top and the queue at the bottom
  for (let i = a; i <= b; i++) if (z(i) > z(hi) - .5 && i - a < (b - a) * .7) hi = i;
  for (let i = b; i >= hi; i--) if (z(i) < z(lo) + .5) lo = i;
  while (lo - 1 > hi && dist(pts[lo - 1].xy, pts[b].xy) < 20) lo--;
  if (lo - hi < 1) return [];
  const drop = z(hi) - z(lo);
  let len = 0;
  for (let i = hi + 1; i <= lo; i++) len += dist(pts[i - 1].xy, pts[i].xy);
  const tiny = drop < 6 || len < 70;                  // only believable on a nursery slope between two rides
  if (tiny && !(between && drop > 1.5 && len > 45)) return [];

  const track = resample(pts, a, b), found = matchPistes(track, ctx);
  const picked = choose(tiny ? found.filter(m => m.r.baby) : found, track);
  if (tiny && !picked.length) return [];
  const index = t => { let i = a; while (i < b && pts[i].t < t) i++; return i; };
  const slept = track.some(q => q.gap);
  if (picked.length && picked.every(m => m.coreObs >= .5)) {
    return picked.map(m => {
      const i0 = index(track[m.j0].t), i1 = arrival(pts, i0, index(track[m.j1].t)), info = describe(pts, i0, i1, dem);
      return { type: 'run', piste: m.id, sure: true, a: i0, b: i1, ...info,
               dist: Math.round((m.k1 - m.k0) * m.r.len / (m.r.pts.length - 1)), part: m.all, full: m.k1 >= (m.r.pts.length - 1) * .9 };
    });
  }
  // Not certain: offer the likeliest pistes, best first, and let the skier decide.
  const rank = m => m.all * .8 + m.core * .7 + m.coreObs * .9 - m.off / 60;
  const seen = found.filter(m => m.all >= .35 && m.core >= .3 && m.off < 45 && (!slept || m.coreObs > .25)).sort((x, y) => rank(y) - rank(x)).map(m => m.id);
  const ask = [...new Set([...seen, ...(slept ? bridge(track, ctx) : [])])].slice(0, 5);
  return [{ type: 'run', piste: null, sure: false, ask, slept, a: hi, b: lo, ...describe(pts, hi, lo, dem) }];
}

// ---------------------------------------------------------------- the whole day

/**
 * Split a recording into rides and descents. `open` is true while recording: the last descent is then
 * left out until a new ride proves it is over, unless the skier has been standing still for a while (`rest`).
 */
export function analyse(points, ctx, dem, open = false) {
  const pts = clean(points), out = [];
  if (pts.length < 2) return { pts, events: out };
  const rides = liftRides(pts, ctx, dem);
  let from = 0;
  for (const r of rides) {
    out.push(...descents(pts, from, r.a, ctx, dem, from > 0));
    out.push({ type: 'lift', lift: r.id, part: r.part, a: r.a, b: r.b, t0: pts[r.a].t, t1: pts[r.b].t });
    from = r.b;
  }
  const end = pts.length - 1;
  if (!open) out.push(...descents(pts, from, end, ctx, dem));
  else {
    let i = end;
    while (i > from && dist(pts[i - 1].xy, pts[end].xy) < 30) i--;
    if (pts[end].t - pts[i].t > 240_000) out.push(...descents(pts, from, i, ctx, dem).map(e => ({ ...e, rest: true })));
  }
  return { pts, events: out, openFrom: from };
}

/** Pistes close to a spot, nearest first. With a heading, ones that run the same way come first. */
export function pistesNear(lon, lat, ctx, { heading = null, within = 400, limit = 6 } = {}) {
  const q = toXY(lon, lat), out = [];
  for (const r of ctx.pistes) {
    if (r.path.away(q) > within) continue;
    const { d, s, i } = r.path.nearest(q);
    if (d > within) continue;
    let turn = 0;
    if (heading != null && !Number.isNaN(heading)) turn = Math.abs(((r.path.heading(i) - heading + 540) % 360) - 180) / 180;
    out.push({ id: r.id, d, s: s / r.len, rank: d + turn * 60 });
  }
  return out.sort((x, y) => x.rank - y.rank).slice(0, limit);
}

/** The same descent looked at again, perhaps from a longer recording: between two real runs there is always a ride. */
function sameRun(o, e) {
  const both = Math.min(o.t1, e.t1) - Math.max(o.t0, e.t0);
  return both > 0 && (o.piste === e.piste || both > .5 * Math.min(o.t1 - o.t0, e.t1 - e.t0));
}

/** Live view of a running recording. Keeps the raw points and reports each finished descent once. */
export class Recorder {
  constructor(ctx, dem, onEvent) {
    Object.assign(this, { ctx, dem, onEvent, points: [], base: 0, done: 0, told: [], spot: null, phase: 'idle', lift: null, piste: null });
  }
  push(p) {
    const prev = this.points[this.points.length - 1];
    if (prev && p.t <= prev.t) return;
    this.points.push(p);
    this.look(p, prev);
    const xy = toXY(p.lon, p.lat), idle = this.spot && dist(this.spot, xy) < 25;            // while nobody moves, think less often
    if (!this.tick || p.t - this.tick > (idle ? 20_000 : 4000) || (prev && p.t - prev.t > GAP_MS)) { this.tick = p.t; this.spot = xy; this.settle(true); }
  }
  /** Quick guess for the live display. */
  look(p, prev) {
    const q = toXY(p.lon, p.lat), back = this.points[Math.max(0, this.points.length - 7)], b = toXY(back.lon, back.lat);
    const moved = dist(q, b), secs = (p.t - back.t) / 1000 || 1, za = height(back, this.dem), zb = height(p, this.dem);
    const climb = za != null && zb != null ? zb - za : 0;
    this.speed = (p.spd != null && p.spd >= 0 ? p.spd : prev ? moved / secs : 0) * 3.6;
    this.alt = zb != null ? Math.round(zb) : null;
    if (moved < 6) return;
    const heading = Math.atan2(q[0] - b[0], q[1] - b[1]) * 180 / Math.PI;
    let lift = null;
    for (const l of this.ctx.lifts) {
      if (l.path.away(q) > 30) continue;
      const n = l.path.nearest(q), m = l.path.nearest(b);
      if (n.d < 28 && m.d < 32 && n.s - m.s > 5 && (climb > 0 || l.rise < 12) && (!lift || n.d < lift.d)) lift = { id: l.id, d: n.d };
    }
    if (lift) { this.phase = 'lift'; this.lift = lift.id; this.piste = null; return; }
    if (climb < 0 || this.phase !== 'lift') {
      const near = pistesNear(p.lon, p.lat, this.ctx, { heading, within: 60 });
      const keep = near.find(n => n.id === this.piste && n.d < 30);
      this.phase = climb < -.8 ? 'run' : this.phase === 'lift' ? 'idle' : this.phase;
      this.piste = this.phase === 'run' ? (keep ?? near[0])?.id ?? null : this.piste;
      this.lift = null;
    }
  }
  settle(open) {
    const { events, pts } = analyse(this.points.slice(this.base), this.ctx, this.dem, open), before = [...this.told];
    for (const e of events) {
      if (e.type === 'lift') {
        if (open && e === events[events.length - 1]) { if (e.part >= .5) this.lastRide = e; continue; }      // still riding
        if (e.t1 <= this.done + 1000) continue;
        if (e.t0 <= this.done) { this.done = e.t1; continue; }
      } else {
        // Standing still: count the run only if it went all the way down. A pause half way is just a pause.
        if (e.rest && !(e.piste && e.full)) continue;
        if (e.t1 <= this.done + 1000 || before.some(o => sameRun(o, e))) continue;
        this.told = [...this.told, { piste: e.piste, t0: e.t0, t1: e.t1 }].slice(-8);
      }
      if (!e.rest) this.done = e.t1;
      this.onEvent?.({ ...e, track: e.type === 'run' ? pts.slice(e.a, e.b + 1).map(p => [p.lon, p.lat, p.t]) : null });
    }
    // Keep only what can still change: everything since the start of the latest ride.
    const rides = events.filter(e => e.type === 'lift');
    if (open && rides.length > 1) {
      const keep = rides[rides.length - 1].t0 - 5000;
      while (this.base < this.points.length - 2 && this.points[this.base].t < keep) this.base++;
    }
  }
  stop() { this.settle(false); }
}
