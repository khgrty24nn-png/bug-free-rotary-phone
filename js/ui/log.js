// Writing things down: a run, a snow report, a hut break. Made for thumbs in half-frozen gloves.
import { DB, piste, pages, huts, BONUS } from '../data.js';
import { state, people, person, add, update, remove, restore, entries, addPiste } from '../store.js';
import { trophies, unlocked, pisteStats } from '../stats.js';
import { h, sheet, toast, draw, ico, fill, press } from '../dom.js';
import { SNOW, snowIcon, avatar, disc } from '../art.js';
import { t, metres, hour } from '../i18n.js';
import { play } from '../fx.js';
import { party } from './party.js';
import { editPerson } from './person.js';
import { nearby } from './track.js';

export const zoneName = z => z === 'own' ? t('own_page') : DB.zones.find(x => x.id === z)?.name ?? '';
export const faces = (ids, max = 5) => h('span.faces', {}, ids.map(person).filter(Boolean).slice(0, max).map(p => draw(avatar(p))));

export function pisteRow(p, onclick, extra = null) {
  const n = pisteStats(p.id).times;
  return h('button.prow', { onclick }, draw(disc(p)), h('span.grow', {}, h('b.cut', {}, p.name), h('small.cut', { style: { display: 'block' } }, extra ?? [zoneName(p.z), p.len ? metres(p.len) : null].filter(Boolean).join(' · '))), n > 0 && h('span.times', {}, '×' + n));
}

/** Choose a piste. Near ones first, then the last ones, then all, by area. Resolves to an id or null. */
export function pickPiste({ title = t('which'), hint = [], extras = null } = {}) {
  return new Promise(done => {
    let picked = null, near = [];
    const field = h('input.field', { type: 'search', placeholder: t('search'), 'aria-label': t('search'), autocomplete: 'off', autocapitalize: 'off', enterKeyHint: 'done', oninput: () => paint() });
    const list = h('div.stack'), s = sheet({ title, tall: true, onclose: () => done(picked) }, h('div.stack', {}, extras, field, list));
    const choose = id => { picked = id; play('tap'); s.close(); };
    const block = (head, rows) => rows.length > 0 && h('div', {}, h('h3', { style: { padding: '10px 4px 4px' } }, head), rows);
    function paint() {
      const q = field.value.trim().toLowerCase().replace(/^n[°.]?\s*/, '');
      const row = p => pisteRow(p, () => choose(p.id));
      if (q) {
        const hits = DB.pistes.filter(p => String(p.n).toLowerCase().startsWith(q) || p.name.toLowerCase().includes(q) || p.aka?.toLowerCase().includes(q));
        hits.sort((a, b) => (String(b.n).toLowerCase() === q) - (String(a.n).toLowerCase() === q) || (a.z === BONUS) - (b.z === BONUS));
        return fill(list, h('div', {}, hits.map(row)), !hits.length && h('p.soft.center', {}, t('none_found')), own());
      }
      const hinted = hint.map(piste).filter(Boolean), nearIds = near.filter(id => !hint.includes(id)), last = [...new Set(entries().filter(e => e.p).map(e => e.p))].filter(id => !nearIds.includes(id) && !hint.includes(id)).slice(0, 3);
      fill(list, hinted.length > 0 && h('div', {}, hinted.map(row)), nearIds.length ? block(t('near'), nearIds.map(piste).filter(Boolean).slice(0, 5).map(row)) : !hinted.length && navigator.geolocation && h('button.btn.wide', { onclick: async e => { e.currentTarget.disabled = true; near = await nearby(true); paint(); } }, ico('locate'), t('find_near')),
        block(t('recent'), last.map(piste).filter(Boolean).map(row)), pages().map(z => block(zoneName(z.id), z.pistes.map(row))), own());
    }
    const own = () => h('button.link', { onclick: async () => { const id = await discover(field.value.trim()); if (id) choose(id); } }, ico('plus'), t('not_listed'));
    paint(); nearby(false).then(ids => { if (ids.length) { near = ids; if (!field.value) paint(); } });
  });
}

/** A piste the app does not know: number, name and colour from the sign. */
function discover(n = '') {
  return new Promise(done => {
    let c = 'blue', id = null;
    const num = h('input.field', { value: /^\d/.test(n) ? n : '', maxLength: 4, placeholder: t('number'), 'aria-label': t('number') }), name = h('input.field', { value: /^\d/.test(n) ? '' : n, maxLength: 40, placeholder: t('name'), 'aria-label': t('name') }), len = h('input.field', { type: 'number', inputMode: 'numeric', placeholder: t('own_len'), 'aria-label': t('own_len') });
    const colors = colorPick(() => c, v => { c = v; });
    const s = sheet({ title: t('own_title'), onclose: () => done(id) }, h('div.stack', {}, num, name, colors, len, h('button.btn.main.wide', { onclick: () => { if (!name.value.trim() && !num.value.trim()) return name.focus(); id = addPiste({ n: num.value.trim(), name: name.value.trim() || num.value.trim(), c, len: Math.min(9999, Math.max(0, Math.round(+len.value || 0))) }); s.close(); } }, t('add'))));
  });
}
export function colorPick(get, set) {
  const el = h('div.seg', { role: 'group', 'aria-label': t('color') });
  const paint = () => fill(el, ['blue', 'red', 'black'].map(c => h('button', { 'aria-pressed': press(get() === c), style: { display: 'flex', 'align-items': 'center', 'justify-content': 'center', gap: '8px' }, onclick: () => { set(c); paint(); } }, draw(disc({ c, n: '' }, 'sm')), t('c_' + c))));
  paint(); return el;
}

// ---------------------------------------------------------------- shared bits of the forms
export function snowGrid(get, set) {
  const el = h('div.pick', { role: 'group', 'aria-label': t('snow_how') });
  const paint = () => fill(el, Object.keys(SNOW).map(s => h('button', { 'aria-pressed': press(get() === s), onclick: () => { set(get() === s ? null : s); play('tap'); paint(); } }, draw(snowIcon(s)), t('s_' + s))));
  paint(); return el;
}
export function whoGrid(list) {
  const el = h('div.pick.who', { role: 'group', 'aria-label': t('who') });
  const paint = () => fill(el, people().map(p => h('button', { 'aria-pressed': press(list.has(p.id)), onclick: () => { list.has(p.id) ? list.delete(p.id) : list.add(p.id); play('tap'); paint(); } }, draw(avatar(p)), h('span.cut', { style: { 'max-width': '100%' } }, p.name))),
    h('button', { onclick: async () => { const p = await editPerson(); if (p) { list.add(p.id); paint(); } } }, h('span', { style: { width: '50px', height: '51px', display: 'grid', 'place-items': 'center' } }, ico('plus')), t('add')));
  paint(); return el;
}
const FACE = { 1: 'M12 22h12', 2: 'M11 21q7 6 14 0', 3: 'M10 19h16q-1 9-8 9t-8-9z' };
const funFace = n => draw(`<svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" fill="#FFCE1F" stroke="#15202B" stroke-width="2.6"/><circle cx="12.5" cy="14.5" r="2" fill="#15202B"/><circle cx="23.5" cy="14.5" r="2" fill="#15202B"/><path d="${FACE[n]}" fill="${n === 3 ? '#fff' : 'none'}" stroke="#15202B" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`);

const localTime = ts => { const d = new Date(ts); return new Date(ts - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };

/** The form for a run, both new and old. */
function runForm(e, onsave, { fresh = false, onpiste = null } = {}) {
  const who = new Set(e.w ?? []), form = { s: e.s ?? null, x: e.x ?? 1, f: e.f ?? null };
  const count = h('span.num', {}, form.x), step = d => () => { form.x = Math.min(30, Math.max(1, form.x + d)); count.textContent = form.x; play('tap'); };
  const when = h('input.field', { type: 'datetime-local', value: localTime(e.t), 'aria-label': t('when') }), mins = h('input.field', { type: 'number', inputMode: 'decimal', step: 'any', min: 0, value: e.dur ? Math.round(e.dur / 6) / 10 : '', placeholder: t('minutes'), 'aria-label': t('minutes') });
  const note = h('textarea.field', { rows: 2, maxLength: 200, value: e.note ?? '', placeholder: t('note_ph'), 'aria-label': t('note') });
  const funs = h('div.faces3', { role: 'group', 'aria-label': t('how_fun') }), paintFun = () => fill(funs, [1, 2, 3].map(n => h('button', { 'aria-pressed': press(form.f === n), onclick: () => { form.f = form.f === n ? null : n; play('tap'); paintFun(); } }, funFace(n), t('fun_' + n)))); paintFun();
  const extra = h('div.stack', { hidden: fresh }, h('h3', {}, t('how_fun')), funs, h('h3', {}, t('minutes')), mins, h('h3', {}, t('when')), when, h('h3', {}, t('note')), note);
  const more = fresh && h('button.link', { onclick: ev => { extra.hidden = false; ev.currentTarget.remove(); } }, ico('plus'), t('more'));
  const el = h('div.stack', {}, h('h3', {}, t('who')), whoGrid(who), h('h3', {}, t('snow_how')), snowGrid(() => form.s, v => { form.s = v; }),
    h('div.row', {}, h('h3.grow', {}, t('how_many')), h('div.step', {}, h('button', { 'aria-label': '−1', onclick: step(-1) }, ico('minus')), count, h('button', { 'aria-label': '+1', onclick: step(1) }, ico('plus')))), more, extra);
  const value = () => {
    const ts = when.value ? new Date(when.value).getTime() : NaN, d = Math.round(parseFloat(mins.value) * 60);
    return { w: [...who].sort(), s: form.s ?? undefined, x: form.x > 1 ? form.x : undefined, f: form.f ?? undefined, note: note.value.trim() || undefined, t: Number.isFinite(ts) && localTime(e.t) !== when.value ? ts : e.t, dur: d > 0 && d < 36000 ? (e.dur && Math.round(e.dur / 6) === Math.round(d / 6) ? e.dur : d) : undefined };
  };
  return { el, value };
}

export async function logRun(id = null) {
  id ??= await pickPiste({ extras: h('div.row', {}, h('button.btn.grow', { onclick: () => swapTo(logSnow) }, draw(snowIcon('powder', 'i')), t('snow_now')), h('button.btn.grow', { onclick: () => swapTo(logStop) }, ico('cup'), t('hut_break'))) });
  if (!id) return;
  const p = piste(id), form = runForm({ w: (state.prefs.who ?? []).filter(w => person(w) && !person(w).d), t: Date.now() }, null, { fresh: true });
  const s = sheet({ title: p.name, tall: people().length > 3, foot: h('button.btn.main.wide', { onclick: () => {
    const before = trophies(), e = { k: 'run', p: id, src: 'hand', ...form.value() }; Object.keys(e).forEach(k => e[k] === undefined && delete e[k]);
    state.prefs.who = e.w; s.close(true); const saved = add(e); finish(before, saved);
  } }, t('done') + '!') }, form.el);
  s.el.querySelector('.bar').prepend(draw(disc(p, 'big')));
}
function swapTo(next) { document.querySelector('.sheet.in .close')?.click(); setTimeout(next, 60); }

/** After any new run: a party if something was won, and time to take it back. */
export function finish(before, e) {
  const won = unlocked(before), p = piste(e.p), n = pisteStats(e.p).times;
  const note = ms => toast(n > 1 ? t('saved_n', { x: p.name, n }) : t('saved_1', { x: p.name }), { art: draw(disc(p)), action: t('undo'), ms, run: () => { remove(e.id); play('bye'); } });
  if (won.stickers.length) return party(won).then(() => note(8000));
  play('pop'); const hide = note(120_000);
  return party(won).then(() => setTimeout(hide, 8000));
}

export async function logSnow(id = null) {
  if (typeof id !== 'string') id = await pickPiste({ title: t('snow_where') });
  if (!id) return;
  const p = piste(id);
  let pick = null;
  const s = sheet({ title: t('snow_how') }, h('div.stack', {}, h('div.row', {}, draw(disc(p)), h('b', {}, p.name)), snowGrid(() => pick, v => {
    pick = v; if (!v) return; const before = trophies(), e = add({ k: 'snow', p: id, s: v, t: Date.now(), w: (state.prefs.who ?? []).slice(0, 1) }); play('pop');
    setTimeout(() => { s.close(); toast(t('snow_thanks'), { art: draw(snowIcon(v)), action: t('undo'), run: () => remove(e.id) }); party(unlocked(before)); }, 180);
  })));
}

export async function logStop(name = null) {
  if (typeof name !== 'string') name = await new Promise(done => {
    let got = null; const free = h('input.field', { placeholder: t('other_hut'), 'aria-label': t('other_hut'), maxLength: 40 });
    const s = sheet({ title: t('which_hut'), tall: true, onclose: () => done(got) }, h('div.list', {}, huts().map(x => h('button.item', { onclick: () => { got = x.name; s.close(); } }, ico('cup'), h('b.grow', {}, x.name), h('span.soft.small', {}, zoneName(x.z))))), h('div.row', { style: { 'margin-top': '14px' } }, free, h('button.btn', { onclick: () => { got = free.value.trim() || null; s.close(); } }, t('ok'))));
  });
  if (!name) return;
  const who = new Set(state.prefs.who ?? []);
  const save = c => () => { const before = trophies(), e = { k: 'stop', h: name, t: Date.now(), w: [...who].sort() }; if (c) e.c = 1; const saved = add(e); s.close(); play('pop'); toast(t('hut_saved'), { art: ico('cup'), action: t('undo'), run: () => remove(saved.id) }); party(unlocked(before)); };
  const s = sheet({ title: name }, h('div.stack', {}, h('h3', {}, t('who')), whoGrid(who), h('h3', {}, t('hot_choc')), h('button.btn.main.wide', { onclick: save(1) }, ico('cup'), t('choc_yes')), h('button.btn.wide', { onclick: save(0) }, t('choc_no'))));
}

/** Change or delete something already written down. */
export function editEntry(id) {
  const e = state.log[id]; if (!e) return;
  const del = h('button.btn.danger', { 'aria-label': t('delete'), onclick: () => { s.close(); remove(id); play('bye'); toast(t('removed'), { action: t('undo'), run: () => restore(id) }); } }, ico('trash'));
  let s;
  if (e.k !== 'run') { s = sheet({ title: e.k === 'stop' ? e.h : piste(e.p)?.name ?? '?' }, h('div.stack', {}, h('div.row', {}, e.k === 'stop' ? ico('cup') : draw(snowIcon(e.s)), h('b.grow', {}, e.k === 'stop' ? t(e.c ? 'choc_yes' : 'hut_break') : t('s_' + e.s)), h('span.soft', {}, hour(e.t))), h('div.row', {}, h('button.btn.grow', { onclick: () => s.close() }, t('ok')), del))); return; }
  const p = piste(e.p), form = runForm(e), numbers = [e.dist && metres(e.dist), e.drop && `↓ ${e.drop} m`, e.vmax && `${t('top_speed')} ${e.vmax} km/h`].filter(Boolean);
  s = sheet({ title: p?.name ?? '?', tall: true, foot: h('div.row', {}, del, h('button.btn.main.grow', { onclick: () => { const v = form.value(), patch = {}; for (const k of Object.keys(v)) patch[k] = v[k]; const next = { ...e, ...patch }; Object.keys(next).forEach(k => next[k] === undefined && delete next[k]); state.log[id] = next; update(id, {}); s.close(); } }, t('save'))) },
    h('div.stack', {}, e.src === 'gps' && h('p.soft.small', {}, [t('by_gps'), ...numbers].join(' · ')), h('button.btn.wide', { onclick: async () => { const other = await pickPiste({ title: t('which_was') }); if (other) { update(id, { p: other }); s.close(); setTimeout(() => editEntry(id), 60); } } }, p && draw(disc(p, 'sm')), t('which_was'), ico('edit')), form.el));
}
