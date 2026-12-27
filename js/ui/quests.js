// Three missions a day and a shelf full of badges.
import { h, draw, fill, sheet } from '../dom.js';
import { missions, badges } from '../stats.js';
import { badgeIcon } from '../art.js';
import { t, fmt } from '../i18n.js';

const medal = (b, x = '') => h('div.medal', { class: b.done ? 'done' : '' }, draw(badgeIcon(b.art, x)));
const bar = b => h('div.lanes', { style: { 'margin-top': '7px' } }, h('i', { style: { width: `${b.have / b.need * 100}%` } }));

export function quests(root) {
  const all = badges(), won = all.filter(b => b.done).length;
  fill(root, h('h1', {}, t('tab_quests')),
    h('section.card.stack', { style: { 'margin-top': '16px' } }, h('h2', {}, t('missions')), missions().map(m => h('div.quest', {}, medal(m, m.x), h('div.grow', {}, h('b', {}, t('m_' + m.id, { x: m.x })), bar(m)), h('span.num', { style: { 'font-size': '18px' } }, `${fmt(m.have)}/${fmt(m.need)}`)))),
    h('section', { style: { 'padding-top': '26px' } }, h('div.row', { style: { 'margin-bottom': '16px' } }, h('h2.grow', {}, t('badges')), h('span.num.soft', { style: { 'font-size': '19px' } }, `${won}/${all.length}`)),
      h('div.medals', {}, [...all].sort((a, b) => b.done - a.done).map(b => h('button', { onclick: () => { const s = sheet({ title: t('b_' + b.id) }, h('div.stack', { style: { 'justify-items': 'center' } }, medal(b), h('p.center', {}, t('bx_' + b.id)), h('p.num', { style: { 'font-size': '22px' } }, `${fmt(b.have)}/${fmt(b.need)}`), h('button.btn.wide', { onclick: () => s.close() }, t('ok')))); } }, medal(b), t('b_' + b.id), !b.done && b.have > 0 && h('small', {}, `${fmt(b.have)}/${fmt(b.need)}`))))));
}
