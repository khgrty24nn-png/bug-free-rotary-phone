// The sticker album: one page per area, one sticker per piste. A slot stays empty until somebody skis it.
import { h, draw, fill, press } from '../dom.js';
import { pages, BONUS, piste } from '../data.js';
import { people, state } from '../store.js';
import { runs, sum, progress } from '../stats.js';
import { scene, disc, avatar } from '../art.js';
import { t } from '../i18n.js';
import { zoneName } from './log.js';
import { openPiste } from './piste.js';

const tilt = id => (([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 33) - 16) / 10;
export const filter = { who: null, show: 'all' };

export function sticker(p, { count = 0 } = {}) {
  return h('div.stick', {}, draw(disc(p)), count > 1 && h('span.times', {}, '×' + count), draw(scene(p)), h('div.name', {}, p.name));
}
const gap = p => h('div.gap', {}, draw(disc(p)), draw(scene(p, { photo: false })), h('div.name', {}, p.name));

export function album(root) {
  const who = filter.who && people().some(p => p.id === filter.who) ? filter.who : null, count = new Map();
  for (const e of runs({ who })) count.set(e.p, (count.get(e.p) ?? 0) + (e.x ?? 1));
  const g = progress(who), set = patch => () => { Object.assign(filter, patch); album(root); };
  const shows = p => filter.show === 'all' || (filter.show === 'missing' ? !count.get(p.id) : p.c === filter.show);
  const list = pages().map(z => ({ ...z, seen: z.pistes.filter(shows), have: z.pistes.filter(p => count.get(p.id)).length })).filter(z => z.seen.length);
  const keep = root.scrollTop;
  fill(root, h('div', {}, h('h1', {}, t('tab_album')), h('p.soft', { style: { margin: '6px 0 9px' } }, t('album_n', { a: g.n, b: g.of })), h('div.lanes', { role: 'img', 'aria-label': t('album_n', { a: g.n, b: g.of }) }, h('i', { style: { width: `${g.n / g.of * 100}%` } }))),
    people().length > 1 && h('div.chips', { style: { 'padding-top': '16px' } }, h('button.chip', { 'aria-pressed': press(!who), onclick: set({ who: null }) }, t('everyone')), people().map(p => h('button.chip', { 'aria-pressed': press(who === p.id), onclick: set({ who: p.id }) }, draw(avatar(p)), p.name))),
    h('div.chips', { style: { 'padding-top': people().length > 1 ? '0' : '16px' } }, ['all', 'missing', 'blue', 'red', 'black'].map(f => h('button.chip', { 'aria-pressed': press(filter.show === f), onclick: set({ show: f }) }, 'blue red black'.includes(f) && draw(disc({ c: f, n: '' }, 'sm')), f === 'all' ? t('all') : f === 'missing' ? t('missing') : t(`c_${f}_n`)))),
    list.map(z => h('section.page', { id: 'page-' + z.id }, h('header', {}, h('div', {}, h('h2', {}, zoneName(z.id)), z.id === BONUS && h('p.soft.small', { style: { 'margin-top': '5px' } }, t('bonus'))), h('span.num', { style: { 'font-size': '19px', 'white-space': 'nowrap' }, class: z.have === z.pistes.length ? 'times' : 'soft' }, `${z.have}/${z.pistes.length}`)),
      h('div.grid', {}, z.seen.map(p => { const n = count.get(p.id) ?? 0; return h('button.slot', { class: n && p.c === 'black' ? 'foil' : '', style: { '--tilt': tilt(p.id) + 'deg' }, 'aria-label': `${p.n} ${p.name}, ${t('c_' + p.c)}, ${n ? t('got_n', { n }) : t('missing')}`, onclick: () => openPiste(p.id) }, n ? sticker(p, { count: n }) : gap(p)); })))),
    !list.length && h('p.soft.center', { style: { 'margin-top': '40px' } }, t('nothing_here')));
  root.scrollTop = keep;
}
export { state, sum, piste };
