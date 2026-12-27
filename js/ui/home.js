// The map tab: score on top, areas to fly to, tools on the right, tracking at the bottom.
import { h, draw, ico, fill, press, toast, sheet, $ } from '../dom.js';
import { DB, pages } from '../data.js';
import { people, state, setPref } from '../store.js';
import { runs, sum, today, dayNumber, collected, snowNow } from '../stats.js';
import { t, fmt, metres } from '../i18n.js';
import * as M from '../map.js';
import { dock, onLive, locate, letGo, live } from './track.js';
import { faces, zoneName, logStop } from './log.js';
import { openPiste } from './piste.js';
import { settings, sos } from './settings.js';
import { nav } from '../nav.js';

let root = null, snowOn = false, wait = null;
const dockEl = h('div.dock');
// The tools on the right stay above the bottom cards, however tall those get.
new ResizeObserver(([x]) => document.documentElement.style.setProperty('--dock', x.contentRect.height + 'px')).observe(dockEl);
onLive(() => { wait ??= setTimeout(() => { wait = null; if (root?.isConnected) place(); }, 250); });
/** Cards that are already there stay untouched, so a tap or a sideways swipe on them is never interrupted. */
function place() { const now = dock(); if (now.length !== dockEl.children.length || now.some((e, i) => e !== dockEl.children[i])) fill(dockEl, now); }

export function home(el) {
  root = el; el.classList.add('over');
  const s = sum(runs({ day: today() })), have = collected(), side = el.querySelector('.chips')?.scrollLeft ?? 0;
  fill(el, h('div.top', {}, h('div.row', { style: { gap: '8px' } },
    h('button.score', { onclick: () => nav.go('crew') }, faces(people().map(p => p.id), 3), h('div.grow', {}, h('b.cut', {}, `${t('day', { n: dayNumber() })} · ${s.runs ? t('runs', { n: s.runs }) : t('no_runs')}`), s.runs > 0 && h('span.cut', {}, t('down_m', { m: Math.round(s.drop) })))),
    h('button.round.sos', { 'aria-label': t('sos'), onclick: sos }, 'SOS'), h('button.round', { 'aria-label': t('settings'), onclick: settings }, ico('tune'))),
  h('div.chips', {}, pages().filter(z => z.id !== 'own').map(z => h('button.chip', { onclick: () => { letGo(); M.select(null); M.focus(z.pistes.map(p => p.id), { max: 14.6 }); } }, zoneName(z.id), h('small', {}, `${z.pistes.filter(p => have.has(p.id)).length}/${z.pistes.length}`))))),
  h('div.side', {}, h('button.round', { 'aria-label': t('locate'), onclick: locate }, ico('locate')),
    h('button.round', { 'aria-label': t('view3d'), 'aria-pressed': press(!state.prefs.flat), onclick: () => { setPref({ flat: !state.prefs.flat }); M.setFlat(!!state.prefs.flat); } }, ico('cube')),
    h('button.round', { 'aria-label': t('show_snow'), 'aria-pressed': press(snowOn), onclick: () => { snowOn = !snowOn; if (snowOn && !snowMap().size) toast(t('snow_none')); mapInfo(); home(root); } }, ico('flake'))), dockEl);
  place(); el.querySelector('.chips').scrollLeft = side;
}
const snowMap = () => new Map(DB.pistes.map(p => [p.id, snowNow(p.id)?.s]).filter(([, s]) => s));
export function mapInfo() { const count = new Map(); for (const e of runs()) count.set(e.p, (count.get(e.p) ?? 0) + (e.x ?? 1)); M.setInfo({ count, snow: snowMap(), showSnow: snowOn }); }

export async function startMap() {
  const el = $('#map');
  try {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('no WebGL2');
    await M.initMap(el, {
      piste: id => { M.select(id); openPiste(id); }, moved: letGo,
      lift: id => { const l = DB.liftById.get(id); toast(h('div', {}, h('b', {}, l.name || t('lift_t_' + l.t)), h('div.small', {}, [t('lift_t_' + l.t), l.seats && t('lift_seats', { n: l.seats }), metres(l.len), `↑ ${fmt(l.rise)} m`].filter(Boolean).join(' · '))), { art: ico('lift') }); },
      place: p => {
        if (p.t === 'hut') return logStop(p.name);
        if (p.t === 'peak') return toast(`${p.name}${p.ele ? ` · ${fmt(p.ele)} m` : ''}`, { art: ico('flag') });
        const s = sheet({ title: p.name }, h('div.stack', {}, h('p', {}, t(/tuono/i.test(p.name) ? 'sight_tuono' : 'sight_fort')), h('button.btn.wide', { onclick: () => s.close() }, t('ok'))));
      },
    });
    if (state.prefs.flat) M.setFlat(true); mapInfo();
    if (!live.on) M.focus(DB.pistes.filter(p => ['grande', 'piccolo'].includes(p.z)).map(p => p.id), { max: 13.4 });
  } catch (e) { console.warn('map', e); fill(el, h('div.map-off', {}, h('p', {}, t('map_failed')))); }
}
