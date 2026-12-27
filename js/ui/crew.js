// The crew: who is ahead, and the diary of the days.
import { h, draw, ico, fill, press } from '../dom.js';
import { piste } from '../data.js';
import { people, person, entries } from '../store.js';
import { board, days, dayKey, dayNumber, sum, compare, today } from '../stats.js';
import { avatar, disc, snowIcon } from '../art.js';
import { t, fmt, hour, dateName } from '../i18n.js';
import { faces, editEntry } from './log.js';
import { editPerson } from './person.js';
import { swap } from './swap.js';
import { shareDay } from './share.js';

const view = { by: 'stickers', day: false };

export function crew(root) {
  const keep = root.scrollTop, all = people(), set = patch => () => { Object.assign(view, patch); crew(root); };
  fill(root, h('div.row', {}, h('h1.grow', {}, t('tab_crew')), h('button.btn', { onclick: () => editPerson() }, ico('plus'), t('add'))),
    all.length ? race(all, set) : h('div.card.stack.center', { style: { 'margin-top': '16px' } }, h('p', {}, t('crew_empty')), h('button.btn.main', { onclick: () => editPerson() }, t('add_skier'))),
    h('button.btn.wide', { style: { 'margin-top': '14px', display: 'flex' }, onclick: swap }, ico('swap'), t('swap')), diary());
  root.scrollTop = keep;
}

function race(all, set) {
  const key = view.by, value = r => key === 'drop' ? Math.round(r.drop) : r[key], rows = board(view.day ? today() : null).sort((a, b) => value(b) - value(a)), top = Math.max(1, ...rows.map(value));
  return h('section.card.stack', { style: { 'margin-top': '16px' } }, h('div.row', {}, h('h2.grow', {}, t('race')), h('div.seg', {}, [[true, 'today'], [false, 'all']].map(([d, k]) => h('button', { 'aria-pressed': press(view.day === d), onclick: set({ day: d }) }, t(k))))),
    h('div.seg', { role: 'group' }, ['stickers', 'runs', 'drop'].map(k => h('button', { 'aria-pressed': press(key === k), onclick: set({ by: k }) }, t('by_' + k)))),
    h('div.race', {}, rows.map(r => { const f = value(r) / top * 100; return h('button.lane', { 'aria-label': `${r.p.name}: ${value(r)}`, onclick: () => editPerson(r.p) }, h('span.name.cut', {}, r.p.name), h('span.val.nums', {}, fmt(value(r))), h('span.track', {}, h('i', { style: { width: `calc(${f}% + 8px)` } }), sized(draw(avatar(r.p)), f))); })),
    h('p.soft.small', {}, t('race_note')));
}
const sized = (el, f) => { el.style.left = `calc(${f}% - 4px)`; return el; };

function diary() {
  const list = days().reverse();
  if (!list.length) return h('section', { style: { 'padding-top': '26px' } }, h('h2', {}, t('diary')), h('p.soft', { style: { 'margin-top': '8px' } }, t('diary_empty')));
  const log = entries();
  return h('section.stack', { style: { 'padding-top': '26px' } }, h('h2', {}, t('diary')), list.map(day => {
    const l = log.filter(e => dayKey(e.t) === day), s = sum(l.filter(e => e.k === 'run')), like = compare(s.drop);
    return h('div.card', {}, h('div.row', { style: { 'align-items': 'flex-start' } }, h('div.grow', {}, h('h3', {}, t('day', { n: dayNumber(day) })), h('p.soft.small', {}, dateName(day))), s.runs > 0 && h('button.btn', { 'aria-label': t('share_day'), onclick: () => shareDay(day) }, ico('share'))),
      s.runs > 0 && h('p', { style: { margin: '8px 0 4px' } }, h('b', {}, `${t('runs', { n: s.runs })} · ${t('down_m', { m: Math.round(s.drop) })} · ${t('km', { x: fmt(s.dist / 1000, 1) })}`), like && h('span.soft.small', { style: { display: 'block' } }, t('like', { n: fmt(like.n, 1), x: t('t_' + like.id) }))),
      h('div.list', {}, l.map(line)));
  }));
}
function line(e) {
  const p = piste(e.p), n = e.x ?? 1;
  return h('button.item', { onclick: () => editEntry(e.id) }, e.k === 'stop' ? h('span', { style: { width: '36px', display: 'grid', 'place-items': 'center' } }, ico('cup')) : e.k === 'snow' ? draw(snowIcon(e.s)) : draw(disc(p ?? { c: 'blue' })),
    h('span.grow', {}, h('b.cut', { style: { display: 'block' } }, e.k === 'stop' ? e.h : p?.name ?? '?'), h('span.soft.small.cut', { style: { display: 'block' } }, [hour(e.t), e.k === 'snow' && t('s_' + e.s), e.src === 'gps' && t('by_gps'), e.note].filter(Boolean).join(' · '))),
    e.k === 'run' && e.s && draw(snowIcon(e.s, 'i')), n > 1 && h('span.times', {}, '×' + n), faces(e.w, 3));
}
export { person };
