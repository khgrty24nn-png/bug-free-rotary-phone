// Everything the crew has done, kept on the phone. Entries are never truly erased, only marked `d`, so that
// two phones can swap notes in any order and end up with the same diary: the newest version (`u`) wins.
//
//   people  { id, name, animal, color, u, d }
//   log     { id, k: 'run' | 'snow' | 'stop', t, w: [people], u, d,
//             run:  p, x (times), s (snow), f (fun 1-3), note, dur, dist, drop, vmax, src, trk
//             snow: p, s          stop: h (hut), c (hot chocolate) }
//   fixes   { pisteId: { n, name, c, own, len, drop, u, d } }

import { applyFixes } from './data.js';

const KEY = 'pista.v1';
const fresh = () => ({ v: 1, dev: Math.random().toString(36).slice(2, 5).padEnd(3, 'x'), people: {}, log: {}, fixes: {}, asks: [], prefs: { sound: true, voice: false, flat: false } });

export let state = fresh();
/** The phone's storage, or null where the browser forbids it (then everything lives until the page is closed). */
export const box = (() => { try { return globalThis.localStorage ?? null; } catch { return null; } })();

export function load() {
  try { const raw = box?.getItem(KEY); if (raw) state = { ...fresh(), ...JSON.parse(raw) }; } catch (e) { console.warn('could not read the diary', e); }
  applyFixes(state.fixes);
  return state;
}
let broken = false;
export function save() {
  try { box.setItem(KEY, JSON.stringify(state)); broken = false; } catch (e) { if (!broken) console.warn('could not save', e); broken = true; }
  return !broken;
}

const subs = new Set();
export const subscribe = f => { subs.add(f); return () => subs.delete(f); };
export function changed(what = 'log') { save(); for (const f of subs) f(what); }

let n = 0;
export const newId = () => state.dev + Date.now().toString(36) + (n++ % 36).toString(36);
const now = () => Date.now();

// ---------------------------------------------------------------- people
export const people = () => Object.values(state.people).filter(p => !p.d).sort((a, b) => a.id < b.id ? -1 : 1);
export const person = id => state.people[id];
export function savePerson(p) {
  const id = p.id ?? 'p' + newId();
  state.people[id] = { ...state.people[id], ...p, id, u: now() };
  if (!state.prefs.who) state.prefs.who = [];
  if (!p.id && !state.prefs.who.includes(id)) state.prefs.who.push(id);
  changed('people'); return state.people[id];
}
export function removePerson(id) { state.people[id] = { ...state.people[id], d: 1, u: now() }; state.prefs.who = (state.prefs.who ?? []).filter(w => w !== id); changed('people'); }

// ---------------------------------------------------------------- diary
export const entries = () => Object.values(state.log).filter(e => !e.d).sort((a, b) => b.t - a.t || (a.id < b.id ? 1 : -1));
export function add(e) { const id = newId(); state.log[id] = { ...e, id, u: now() }; changed('log'); return state.log[id]; }
export function update(id, patch) { state.log[id] = { ...state.log[id], ...patch, u: now() }; changed('log'); return state.log[id]; }
export const remove = id => update(id, { d: 1 });
export const restore = id => update(id, { d: 0 });
export function fix(id, patch) { state.fixes[id] = { ...state.fixes[id], ...patch, u: now() }; applyFixes(state.fixes); changed('fixes'); }
export function addPiste(p) { const id = 'x' + newId(); fix(id, { ...p, own: 1 }); return id; }
export function setPref(patch) { Object.assign(state.prefs, patch); changed('prefs'); }

// ---------------------------------------------------------------- swapping with other phones
/** What the other phone needs. GPS tracks stay here: they are big and nobody needs two copies. */
export function shareable() {
  const log = Object.values(state.log).map(({ trk, ...e }) => e.d ? { id: e.id, d: 1, u: e.u, k: e.k, t: e.t } : e);
  return { v: 1, people: Object.values(state.people), log, fixes: state.fixes };
}

/** Same run noted on two phones: same piste, minutes apart, not twice on one phone. Keep one, with everybody in it. */
function twins(log) {
  const runs = Object.values(log).filter(e => e.k === 'run' && !e.d).sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1));
  let found = 0;
  for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length && runs[j].t - runs[i].t < 7 * 60_000; j++) {
    const a = runs[i], b = runs[j];
    if (a.d || b.d || a.p !== b.p || a.id.slice(0, 3) === b.id.slice(0, 3)) continue;
    const [keep, drop] = a.id < b.id ? [a, b] : [b, a], u = Math.max(a.u, b.u) + 1;
    log[keep.id] = { ...drop, ...keep, w: [...new Set([...keep.w, ...drop.w])].sort(), x: Math.max(keep.x ?? 1, drop.x ?? 1), u };
    log[drop.id] = { ...drop, d: 1, u };
    Object.assign(a, { d: a.id === drop.id ? 1 : a.d }); Object.assign(b, { d: b.id === drop.id ? 1 : b.d });
    if (keep === a) runs[i] = log[keep.id]; else runs[j] = log[keep.id];
    found++;
  }
  return found;
}

/** Take in what another phone sent. Returns what was new. */
export function merge(other) {
  if (!other || other.v !== 1 || !Array.isArray(other.log) || !Array.isArray(other.people)) throw new Error('not a Pista album');
  const news = { runs: 0, people: 0, snow: 0, changes: 0 };
  // Take nothing on trust: ids and numbers must look right, texts are cut to size.
  const ok = r => r && /^\w{2,24}$/.test(r.id) && Number.isFinite(r.u);
  for (const p of other.people.filter(ok)) {
    const mine = state.people[p.id];
    if (!mine) news.people += p.d ? 0 : 1; else if (mine.u >= p.u) continue; else news.changes++;
    state.people[p.id] = { id: p.id, name: String(p.name ?? '?').slice(0, 24), animal: String(p.animal), color: String(p.color), u: p.u, ...(p.d && { d: 1 }) };
  }
  for (const e of other.log.filter(e => ok(e) && Number.isFinite(e.t) && ['run', 'snow', 'stop'].includes(e.k))) {
    if (!e.d) e.w = Array.isArray(e.w) ? e.w.filter(w => typeof w === 'string') : [];
    if (e.note) e.note = String(e.note).slice(0, 200);
    const mine = state.log[e.id];
    if (mine && mine.u >= e.u) continue;
    if (!mine && !e.d) news[e.k === 'run' ? 'runs' : 'snow']++; else if (mine) news.changes++;
    state.log[e.id] = mine?.trk ? { ...e, trk: mine.trk } : e;
  }
  for (const [id, f] of Object.entries(other.fixes ?? {})) if (/^\w{1,24}$/.test(id) && Number.isFinite(f?.u) && !(state.fixes[id]?.u >= f.u)) { state.fixes[id] = f; news.changes++; }
  news.twins = twins(state.log); news.runs = Math.max(0, news.runs - news.twins);
  applyFixes(state.fixes); changed('merge');
  return news;
}

export function replaceAll(s) { state = { ...fresh(), ...s }; applyFixes(state.fixes); changed('all'); }
export function wipe() { const { lang } = state.prefs; state = fresh(); state.prefs.lang = lang; applyFixes({}); changed('all'); }
