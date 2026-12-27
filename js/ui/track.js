// Following the crew by GPS. The detector (../track.js) says which piste it was; this file turns that into
// stickers, asks when it is not sure, and survives a reload in the middle of the day.
import { DB, piste } from '../data.js';
import { Recorder, prepare, pistesNear } from '../track.js';
import { h, draw, ico, sheet, toast, confirm, fill } from '../dom.js';
import { disc, snowIcon, SNOW, badgeIcon } from '../art.js';
import { state, people, person, add, update, entries, save, changed, box } from '../store.js';
import { trophies, runs, sum, today } from '../stats.js';
import { packTrack } from '../codec.js';
import { t, fmt, hour, lang } from '../i18n.js';
import { keepAwake, play, say } from '../fx.js';
import { setUser, setTrack, flyTo, inside, map } from '../map.js';
import { finish, whoGrid, pickPiste } from './log.js';

const KEEP = 'pista.rec';
export const live = { on: false, phase: 'idle', piste: null, lift: null, alt: null, slope: null, found: 0, dist: 0, last: null, awake: false, ask: null };
let ctx = null, rec = null, watch = null, follow = false, savedAt = 0, drawnAt = 0;
const listeners = new Set();
export const onLive = f => listeners.add(f);
const tell = () => listeners.forEach(f => f());
const context = () => ctx ??= prepare(DB.original, DB.lifts);
const crew = () => (state.prefs.trackWho ?? state.prefs.who ?? []).filter(w => person(w) && !person(w).d);
const me = () => person(crew()[0]) ?? people()[0] ?? { animal: 'fox', color: '#FFCE1F' };

// ---------------------------------------------------------------- where are we
const once = () => new Promise((ok, bad) => navigator.geolocation.getCurrentPosition(p => ok({ lon: p.coords.longitude, lat: p.coords.latitude, acc: p.coords.accuracy, t: Date.now() }), bad, { enableHighAccuracy: true, timeout: 12_000, maximumAge: 20_000 }));
async function allowed() { try { return (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted'; } catch { return false; } }

/** Current position. Without `ask` it never triggers iPhone's permission question. */
export async function whereAmI(ask = true) {
  if (live.last && Date.now() - live.last.t < 45_000) return live.last;
  if (!navigator.geolocation) { if (ask) toast(t('gps_none')); return null; }
  if (!ask && !await allowed()) return null;
  try { return await once(); } catch (e) { if (ask) denied(e); return null; }
}
/** Pistes you may just have skied: close by, and best of all ending here. */
export async function nearby(ask) {
  const p = await whereAmI(ask); if (!p) return [];
  const near = pistesNear(p.lon, p.lat, context(), { within: 700, limit: 14 });
  if (!near.length && ask) toast(t('far_away'));
  return near.sort((a, b) => (a.d - (a.s > .85 ? 130 : 0)) - (b.d - (b.s > .85 ? 130 : 0))).map(n => n.id);
}
export async function locate() { const p = await whereAmI(true); if (!p) return; setUser(p.lon, p.lat, me()); if (inside(p.lon, p.lat)) { follow = live.on; flyTo(p.lon, p.lat); } else toast(t('far_away')); }
export const letGo = () => { follow = false; };
function denied(e) {
  if (e?.code !== 1) { toast(t('track_wait')); return; }
  const s = sheet({ title: t('gps_denied') }, h('div.stack', {}, h('p', {}, t('gps_denied_x')), h('button.btn.main.wide', { onclick: () => s.close() }, t('ok'))));
}

// ---------------------------------------------------------------- start, stop, carry on after a reload
export function askStart() {
  if (!navigator.geolocation) return toast(t('gps_none'));
  const who = new Set(crew()), tip = (art, text) => h('div.row', { style: { 'align-items': 'flex-start' } }, art, h('p.grow.small', {}, text));
  const s = sheet({ title: t('track_who'), foot: h('button.btn.main.wide', { onclick: () => { state.prefs.trackWho = [...who].sort(); state.prefs.who = [...who].sort(); save(); s.close(); start(); } }, ico('play'), t('track_start')) },
    h('div.stack', {}, whoGrid(who), tip(ico('info'), t('track_how1')), tip(ico('lock'), t('track_how2')), tip(draw(badgeIcon('sun')), t('track_how3'))));
}
export function start(old = null) {
  rec = new Recorder(context(), DB.dem, heard);
  if (old) { rec.points = old.points; rec.done = old.done; rec.told = old.told ?? []; Object.assign(live, { found: old.found ?? 0, dist: old.dist ?? 0 }); } else Object.assign(live, { found: 0, dist: 0 });
  Object.assign(live, { on: true, phase: 'wait', piste: null, lift: null, last: null }); follow = true;
  listen(); keepAwake(true).then(ok => { live.awake = ok; tell(); }); store(true); tell();
}
function listen() { if (watch != null) navigator.geolocation.clearWatch(watch); watch = navigator.geolocation.watchPosition(moved, e => { if (e.code === 1) { stop(true); denied(e); } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 }); }
export function stop(quiet = false) {
  if (!live.on) return; navigator.geolocation.clearWatch(watch); watch = null; keepAwake(false);
  rec.stop(); live.on = false; live.phase = 'idle'; box?.removeItem(KEEP); setTrack([]);
  if (!quiet) toast(t('track_sum', { r: t('runs', { n: live.found }), x: fmt(live.dist / 1000, 1) }), { art: ico('check'), ms: 6000 });
  tell();
}
export async function askStop() { if (await confirm(t('track_stop_q'), '', t('track_stop'))) stop(); }
function store(now = false) {
  if (!live.on || (!now && Date.now() - savedAt < 15_000)) return; savedAt = Date.now();
  try { box?.setItem(KEEP, JSON.stringify({ at: savedAt, points: rec.points.slice(rec.base), done: rec.done, told: rec.told, found: live.found, dist: Math.round(live.dist) })); } catch { /* storage full: the recording lives on in memory */ }
}
export function resume() {
  try { const o = JSON.parse(box?.getItem(KEEP) ?? 'null'); if (o && Date.now() - o.at < 4 * 3600_000 && navigator.geolocation) start(o); else box?.removeItem(KEEP); } catch { box?.removeItem(KEEP); }
}
document.addEventListener('visibilitychange', () => { if (!live.on) return; if (document.hidden) store(true); else { listen(); keepAwake(true).then(ok => { live.awake = ok; }); } });
addEventListener('pagehide', () => store(true));

// ---------------------------------------------------------------- every second or so
function moved(pos) {
  const c = pos.coords, at = Math.abs(Date.now() - pos.timestamp) < 120_000 ? pos.timestamp : Date.now();
  const p = { t: at, lon: c.longitude, lat: c.latitude, acc: Math.round(c.accuracy), alt: c.altitude == null ? undefined : Math.round(c.altitude), spd: c.speed != null && c.speed >= 0 ? Math.round(c.speed * 10) / 10 : undefined };
  const last = live.last; live.last = p; rec.push(p);
  if (last && p.acc < 40 && (rec.phase === 'run')) { const m = Math.hypot((p.lon - last.lon) * 77_600, (p.lat - last.lat) * 111_150); if (m < 200) live.dist += m; }
  Object.assign(live, { phase: rec.phase, piste: rec.piste, lift: rec.lift, alt: rec.alt, slope: slopeAt(p) });
  setUser(p.lon, p.lat, me()); store();
  if (Date.now() - drawnAt > 2500 && !document.hidden) { drawnAt = Date.now(); setTrack(rec.points.slice(-900).filter((_, i) => i % 2 === 0).map(q => [q.lon, q.lat])); if (follow && map && inside(p.lon, p.lat) && !map.isMoving()) map.easeTo({ center: [p.lon, p.lat], duration: 1500, zoom: Math.max(map.getZoom(), 14.2) }); }
  tell();
}
function slopeAt(p) { const d = DB.dem, e = .00025, a = d.at(p.lon - e, p.lat), b = d.at(p.lon + e, p.lat), n = d.at(p.lon, p.lat + e * .7), s = d.at(p.lon, p.lat - e * .7); return [a, b, n, s].includes(null) ? null : Math.round(Math.atan(Math.hypot((b - a) / (2 * e * 77_600), (n - s) / (1.4 * e * 111_150))) * 180 / Math.PI); }

/** The detector finished a ride or a run. */
function heard(e) {
  if (e.type !== 'run') return;
  const thin = []; let far = 0; for (const [i, q] of e.track.entries()) { const l = thin[thin.length - 1]; if (l) far = Math.hypot((q[0] - l[0]) * 77_600, (q[1] - l[1]) * 111_150); if (!l || far > 15 || i === e.track.length - 1) thin.push(q); }
  const facts = { t: e.t1, dur: e.dur, dist: e.dist, drop: e.drop ?? undefined, vmax: e.vmax || undefined, src: 'gps', trk: packTrack(thin) };
  if (!e.piste) { state.asks = [...state.asks, { id: 'q' + e.t1, ask: e.ask, slept: e.slept || undefined, ...facts }].slice(-8); play('tap'); changed('asks'); return tell(); }
  credit(e.piste, facts);
}
function credit(id, facts) {
  const before = trophies(), p = piste(id); live.found++;
  // Somebody may have been quicker and written it down by hand: then only add the numbers.
  const twin = entries().find(x => x.k === 'run' && x.p === id && x.src !== 'gps' && Math.abs(x.t - facts.t) < 15 * 60_000 && !(x.x > 1));
  const saved = twin ? update(twin.id, { ...facts, t: twin.t }) : add({ k: 'run', p: id, w: crew(), ...facts });
  live.ask = { id: saved.id, until: Date.now() + 12 * 60_000 };
  say(`${p.n ? t('number') + ' ' + p.n + ', ' : ''}${p.name}. ${t('c_' + p.c)}!`);
  if (!twin) finish(before, saved); tell();
}

// ---------------------------------------------------------------- the cards at the bottom of the map
// Built once and then only updated: GPS news arrive every second, and rebuilding a button while a finger is on it loses the tap.
const kept = { ask: ['', null], rec: ['', null] };
const keep = (slot, key, make) => { if (kept[slot][0] !== key) kept[slot] = [key, key ? make() : null]; return kept[slot][1]; };

export function dock() {
  const q = state.asks[state.asks.length - 1], e = live.ask && live.ask.until > Date.now() ? state.log[live.ask.id] : null, snow = !q && e && !e.s && !e.d && piste(e.p);
  const ask = keep('ask', q ? `q ${q.id} ${lang()}` : snow ? `s ${e.id} ${e.p} ${lang()}` : '', () => q ? whichCard(q) : snowCard(e));
  const card = keep('rec', `${live.on} ${lang()}`, () => live.on ? runningCard() : h('button.rec', { onclick: askStart }, h('i.dot'), h('span.grow', { style: { color: 'inherit', 'font-size': '16px' } }, h('b', {}, t('track')), h('span', {}, t('track_x'))), ico('next')));
  if (live.on) card.update();
  return [ask, card].filter(Boolean);
}
function whichCard(q) {
  const settle = id => { state.asks = state.asks.filter(x => x.id !== q.id); save(); if (id) credit(id, certain(q, piste(id))); changed('asks'); };
  return h('div.ask', {}, h('div', {}, h('b', {}, t('which_was')), h('div.soft.small', {}, [hour(q.t), q.drop && `↓ ${q.drop} m`, q.slept && t('slept')].filter(Boolean).join(' · '))),
    h('div.opts', {}, q.ask.map(piste).filter(Boolean).map(p => h('button.opt', { onclick: () => settle(p.id) }, draw(disc(p, 'sm')), h('span.cut', {}, p.name))), h('button.opt', { style: { 'padding-left': '15px' }, onclick: async () => { const id = await pickPiste({ title: t('which_was'), hint: q.ask }); if (id) settle(id); } }, t('another')), h('button.opt', { style: { 'padding-left': '15px' }, onclick: () => settle(null) }, t('not_a_run'))));
}
function snowCard(e) {
  const p = piste(e.p);
  return h('div.ask', {}, h('div.row', {}, draw(disc(p)), h('div.grow', {}, h('b', {}, t('snow_how')), h('div.soft.small.cut', {}, p.name)), h('button.x', { 'aria-label': t('close'), onclick: () => { live.ask = null; tell(); } }, ico('x'))),
    h('div.opts', {}, Object.keys(SNOW).map(s => h('button.opt', { onclick: () => { live.ask = null; update(e.id, { s }); play('pop'); toast(t('snow_thanks'), { art: draw(snowIcon(s)) }); tell(); } }, draw(snowIcon(s)), t('s_' + s)))));
}
/** An unsure recording has holes or detours in it: once we know the piste, its own length and drop are the better numbers. */
function certain({ id: _, ask, slept, ...facts }, p) {
  if (slept) { delete facts.dur; delete facts.vmax; }
  return { ...facts, ...(p.len && { dist: p.len }), ...(p.drop && { drop: p.drop }) };
}
/** What the tracking card says now: [key of the picture, its maker, headline, small print]. */
function status() {
  const p = piste(live.piste), l = DB.liftById.get(live.lift), bits = [live.alt != null && t('alt', { n: live.alt }), live.phase === 'run' && live.slope != null && t('slope', { n: live.slope })], line = (...x) => x.filter(Boolean).join(' · ');
  if (live.phase === 'wait') return ['dot', () => h('i.dot'), t('track_wait'), ''];
  if (live.phase === 'lift') return ['up', () => h('span.art', {}, ico('up')), t('track_lift'), line(l?.name || (l && t('lift_t_' + l.t)), ...bits)];
  if (live.phase === 'run') return ['run' + (p?.id ?? ''), () => p ? draw(disc(p)) : h('span.art', {}, ico('ski')), p?.name ?? t('track_run'), line(...bits)];
  return ['dot', () => h('i.dot'), t('track_idle'), line(t('runs', { n: live.found }), ...bits)];
}
function runningCard() {
  const art = h('span', { style: { display: 'grid', flex: 'none' } }), a = h('b.cut'), b = h('span.cut.nums'); let was = null;
  const el = h('div.rec.on', {}, art, h('div.grow', {}, a, b), h('button.round', { 'aria-label': t('pocket'), onclick: pocket }, ico('lock')), h('button.round', { 'aria-label': t('track_stop'), onclick: askStop }, ico('stop')));
  el.update = () => { const [key, make, head, small] = status(); if (key !== was) { was = key; fill(art, make()); } if (a.textContent !== head) a.textContent = head; if (b.textContent !== small) b.textContent = small; };
  return el;
}

// ---------------------------------------------------------------- pocket mode: black, awake, deaf to touches
export function pocket() {
  const num = h('div.num'), sub = h('p'), knob = h('i', {}, ico('lock')), slide = h('div.slide', { role: 'button', tabIndex: 0, 'aria-label': t('pocket_x'), onkeydown: e => { if (e.key === 'Enter') bye(); } }, t('pocket_x'), knob);
  const el = h('div.pocket', { role: 'dialog', 'aria-label': t('pocket') }, h('div', { style: { 'align-self': 'center' } }, h('p', {}, t('pocket_hint')), num, sub, !live.awake && h('p.small', { style: { 'margin-top': '18px' } }, t('no_lock'))), slide);
  const paint = () => { const s = sum(runs({ day: today() })); num.textContent = s.runs; sub.textContent = [t('runs', { n: s.runs }).replace(/^[\d.,]+\s*/, ''), live.phase === 'run' ? piste(live.piste)?.name ?? t('track_run') : live.phase === 'lift' ? t('track_lift') : ''].filter(Boolean).join(' · '); };
  let x0 = null; const bye = () => { el.remove(); clearInterval(timer); };
  slide.onpointerdown = e => { x0 = e.clientX; slide.setPointerCapture(e.pointerId); };
  slide.onpointermove = e => { if (x0 == null) return; const w = slide.clientWidth - 66, d = Math.max(0, Math.min(w, e.clientX - x0)); knob.style.transform = `translateX(${d}px)`; if (d > w * .82) bye(); };
  slide.onpointerup = slide.onpointercancel = () => { x0 = null; knob.style.transform = ''; };
  for (const k of ['touchmove', 'touchstart']) el.addEventListener(k, e => { if (e.cancelable && !slide.contains(e.target)) e.preventDefault(); }, { passive: false });
  const timer = setInterval(paint, 2000); paint(); document.body.append(el); slide.focus({ preventScroll: true });
}
