// Counting: runs, metres, stickers, badges and the missions of the day.
import { DB, BONUS, goal, piste } from './data.js';
import { entries, people, state } from './store.js';

export const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const today = () => dayKey(Date.now());

/** Days with something in the diary, oldest first. Day 1 is simply the first day anyone wrote something down. */
export function days() { const set = new Set(entries().map(e => dayKey(e.t))); return [...set].sort(); }
export function dayNumber(key = today()) { const all = [...new Set([...days(), key])].sort(); return all.indexOf(key) + 1; }

export function runs({ who = null, day = null, p = null } = {}) {
  return entries().filter(e => e.k === 'run' && (!who || e.w.includes(who)) && (!day || dayKey(e.t) === day) && (!p || e.p === p));
}
const times = e => e.x ?? 1;
export const dropOf = e => (e.x > 1 ? null : e.drop) ?? (piste(e.p)?.drop ?? 0) * times(e);
export const distOf = e => (e.x > 1 ? null : e.dist) ?? (piste(e.p)?.len ?? 0) * times(e);

export function sum(list) {
  const out = { runs: 0, drop: 0, dist: 0, dur: 0, pistes: new Set() };
  for (const e of list) { out.runs += times(e); out.drop += dropOf(e); out.dist += distOf(e); out.dur += e.dur ?? 0; out.pistes.add(e.p); }
  return out;
}
export const collected = who => new Set(runs({ who }).map(e => e.p));
export function progress(who = null) {
  const have = collected(who), all = goal();
  return { have, n: all.filter(p => have.has(p.id)).length, of: all.length, bonus: DB.pistes.filter(p => p.z === BONUS && have.has(p.id)).length };
}

export function pisteStats(id) {
  const list = runs({ p: id }), timed = list.filter(e => e.dur && times(e) === 1), by = new Map();
  for (const e of list) for (const w of e.w) by.set(w, (by.get(w) ?? 0) + times(e));
  return {
    times: list.reduce((s, e) => s + times(e), 0), today: list.filter(e => dayKey(e.t) === today()).reduce((s, e) => s + times(e), 0),
    by: [...by].sort((a, b) => b[1] - a[1]), first: list.length ? list[list.length - 1] : null, last: list[0] ?? null,
    dur: timed.length ? Math.round(timed.reduce((s, e) => s + e.dur, 0) / timed.length) : null, timed: timed.length,
  };
}
/** Snow reports for a piste, newest first. A run with a snow rating counts as a report. */
export const snowReports = id => entries().filter(e => e.s && e.p === id && e.k !== 'stop');
export const snowNow = id => snowReports(id).find(e => Date.now() - e.t < 36 * 3600_000) ?? null;

export function board(day = null) {
  return people().map(p => { const s = sum(runs({ who: p.id, day })); return { p, ...s, stickers: s.pistes.size }; });
}

// ---------------------------------------------------------------- badges
// Each one says how far along the crew is: [have, need]. Nothing here rewards going fast.
const has = (list, f) => list.filter(f).reduce((s, e) => s + times(e), 0);
const uniq = (list, f) => new Set(list.map(f)).size;
const color = e => piste(e.p)?.c;
const best = (list, f) => { const m = new Map(); for (const e of list) { const k = f(e); if (k != null) m.set(k, (m.get(k) ?? 0) + times(e)); } return Math.max(0, ...m.values()); };
const perDay = (list, f) => { const m = new Map(); for (const e of list) { const k = dayKey(e.t); m.set(k, [...(m.get(k) ?? []), e]); } return Math.max(0, ...[...m.values()].map(f)); };
const hour = e => { const d = new Date(e.t); return d.getHours() + d.getMinutes() / 60; };

export const BADGES = [
  { id: 'first', art: 'ski', f: r => [r.length, 1] },
  { id: 'blues', art: 'blue', f: r => [uniq(r.filter(e => color(e) === 'blue'), e => e.p), 5] },
  { id: 'reds', art: 'red', f: r => [uniq(r.filter(e => color(e) === 'red'), e => e.p), 5] },
  { id: 'black', art: 'black', f: r => [has(r, e => color(e) === 'black'), 1] },
  { id: 'rainbow', art: 'rainbow', f: r => [perDay(r, l => uniq(l, color)), 3] },
  { id: 'again', art: 'again', f: r => [perDay(r, l => best(l, e => e.p)), 3] },
  { id: 'ten', art: 'ten', f: r => [perDay(r, l => sum(l).runs), 10] },
  { id: 'zones', art: 'compass', f: r => [uniq(r, e => piste(e.p)?.z), 4] },
  { id: 'half', art: 'album', f: r => [goal().filter(p => r.some(e => e.p === p.id)).length, 26] },
  { id: 'page', art: 'page', f: r => { const have = new Set(r.map(e => e.p)); const z = DB.zones.map(z => { const l = DB.pistes.filter(p => p.z === z.id); return [l.filter(p => have.has(p.id)).length, l.length]; }).sort((a, b) => b[0] / b[1] - a[0] / a[1])[0]; return z ?? [0, 1]; } },
  { id: 'km1', art: 'down', f: r => [Math.round(perDay(r, l => sum(l).drop)), 1000] },
  { id: 'everest', art: 'peak', f: r => [Math.round(sum(r).drop), 8849] },
  { id: 'marathon', art: 'road', f: r => [Math.floor(sum(r).dist / 1000), 42] },
  { id: 'long', art: 'snake', f: r => [has(r, e => (piste(e.p)?.len ?? 0) > 2500), 1] },
  { id: 'all', art: 'crew', f: (r, l, c) => [c.length > 1 ? Math.max(0, ...r.map(e => e.w.filter(w => c.some(p => p.id === w)).length)) : 0, Math.max(2, c.length)] },
  { id: 'reporter', art: 'flake', f: (r, l) => [l.filter(e => e.s).length, 8] },
  { id: 'powder', art: 'powder', f: r => [has(r, e => e.s === 'powder'), 1] },
  { id: 'ice', art: 'ice', f: r => [has(r, e => e.s === 'ice'), 1] },
  { id: 'early', art: 'sun', f: r => [has(r, e => hour(e) < 9.5), 1] },
  { id: 'late', art: 'moon', f: r => [has(r, e => hour(e) >= 16), 1] },
  { id: 'choc', art: 'cup', f: (r, l) => [l.filter(e => e.k === 'stop' && e.c).length, 3] },
  { id: 'three', art: 'three', f: r => [uniq(r, e => dayKey(e.t)), 3] },
];
export function badges() {
  const l = entries(), r = l.filter(e => e.k === 'run'), c = people();
  return BADGES.map(b => { const [have, need] = b.f(r, l, c); return { ...b, have: Math.min(have, need), need, done: have >= need }; });
}

// ---------------------------------------------------------------- missions: three a day, the same on every phone
const seeded = key => { let a = [...key].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const MISSIONS = [
  { id: 'new2', art: 'album', need: 2, f: (r, l, before) => [...new Set(r.map(e => e.p))].filter(p => !before.has(p)).length },
  { id: 'colors', art: 'rainbow', need: 2, f: r => uniq(r, color) },
  { id: 'snow3', art: 'flake', need: 3, f: (r, l) => uniq(l.filter(e => e.s), e => e.p) },
  { id: 'choc', art: 'cup', need: 1, f: (r, l) => l.filter(e => e.k === 'stop').length },
  { id: 'together', art: 'crew', need: 3, f: (r, l, b, c) => has(r, e => e.w.length >= Math.max(2, c.length)) },
  { id: 'drop', art: 'down', need: 1500, unit: 'm', f: r => Math.round(sum(r).drop) },
  { id: 'letter', art: 'letter', need: 1, letters: 'CMSPT', f: (r, l, b, c, m) => has(r, e => piste(e.p)?.name[0] === m.x) },
  { id: 'zones2', art: 'compass', need: 2, f: r => uniq(r, e => piste(e.p)?.z) },
  { id: 'twice', art: 'again', need: 2, f: r => best(r, e => e.p) },
  { id: 'long', art: 'snake', need: 1, f: r => has(r, e => (piste(e.p)?.len ?? 0) >= 1800) },
  { id: 'early', art: 'sun', need: 1, f: r => has(r, e => hour(e) < 10) },
  { id: 'six', art: 'ski', need: 6, f: r => sum(r).runs },
];
export function missions(day = today()) {
  const rnd = seeded(day), pool = [...MISSIONS], l = entries().filter(e => dayKey(e.t) === day), r = l.filter(e => e.k === 'run');
  const before = new Set(entries().filter(e => e.k === 'run' && dayKey(e.t) < day).map(e => e.p)), c = people();
  return [0, 1, 2].map(() => {
    const m = { ...pool.splice(Math.floor(rnd() * pool.length), 1)[0] };
    if (m.letters) m.x = m.letters[Math.floor(rnd() * m.letters.length)];
    const have = Math.min(m.f(r, l, before, c, m), m.need);
    return { ...m, have, done: have >= m.need };
  });
}

/** "That is 3 Eiffel Towers": the biggest thing that fits at least once and a bit. */
const THINGS = [['pisa', 57], ['duomo', 108], ['eiffel', 330], ['burj', 828], ['vesuvio', 1281], ['marmolada', 3343], ['blanc', 4806], ['everest', 8849]];
export function compare(m) { const t = [...THINGS].reverse().find(([, h]) => m >= h); return t ? { id: t[0], n: Math.round(m / t[1] * 10) / 10 } : null; }

/** Snapshot to see what an action just unlocked. */
export const trophies = () => ({ have: collected(), badges: new Set(badges().filter(b => b.done).map(b => b.id)), missions: new Set(missions().filter(m => m.done).map(m => m.id)) });
export function unlocked(before) {
  const after = trophies(), diff = k => [...after[k]].filter(x => !before[k].has(x));
  return { stickers: diff('have'), badges: diff('badges'), missions: diff('missions') };
}
export { state };
