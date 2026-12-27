// The best part: a new sticker lands, confetti flies.
import { h, draw, ico, toast, topSheet } from '../dom.js';
import { piste, OWN } from '../data.js';
import { badgeIcon } from '../art.js';
import { progress, missions, BADGES, badges } from '../stats.js';
import { sticker } from './album.js';
import { t } from '../i18n.js';
import { play, confetti } from '../fx.js';

let busy = Promise.resolve();
/** Show what was won, one thing after the other. */
export function party(won) {
  const shows = [...won.stickers.map(id => () => stickerShow(id)), ...won.badges.map(id => () => badgeShow(id))];
  for (const id of won.missions) { const m = missions().find(m => m.id === id); if (m) shows.push(async () => { play('badge'); toast(t('mission_done', { x: t('m_' + m.id, { x: m.x }) }), { art: draw(badgeIcon(m.art, m.x)), ms: 5200 }); if (missions().every(m => m.done)) { confetti(200); toast(t('all_missions'), { art: ico('quests'), ms: 6000 }); } }); }
  if (won.badges.length) { const n = badges().filter(b => b.done).length; if (n >= 5 && n - won.badges.length < 5) shows.push(async () => { toast(t('yeti'), { ms: 7000 }); }); }
  for (const f of shows) busy = busy.then(f).catch(e => console.warn(e));
  return busy;
}
function stage(...kids) {
  return new Promise(done => {
    const under = topSheet()?.el ?? document.getElementById('app'), was = under.inert, back = document.activeElement; under.inert = true;
    const end = () => { el.remove(); under.inert = was; if (back?.isConnected) back.focus?.({ preventScroll: true }); done(); };
    const btn = h('button.btn.main', { style: { 'min-width': '220px' }, onclick: end }, kids.pop()), el = h('div.party', { role: 'dialog', 'aria-modal': 'true', 'aria-label': kids[1].textContent }, ...kids, btn);
    document.body.append(el); setTimeout(() => btn.focus({ preventScroll: true }), 50);
  });
}
function stickerShow(id) {
  const p = piste(id), g = progress(); setTimeout(() => { play('stick'); confetti(p.c === 'black' ? 220 : 130); }, 260);
  return stage(h('div.slot', { class: p.c === 'black' ? 'foil' : '' }, sticker(p, { count: false })), h('h1', {}, t('new_sticker')), p.z !== OWN && h('p', {}, t('album_n', { a: g.n, b: g.of })), t('stick'));
}
function badgeShow(id) {
  const b = BADGES.find(b => b.id === id); setTimeout(() => { play('badge'); confetti(160); }, 200);
  return stage(h('div.medal.done', {}, draw(badgeIcon(b.art))), h('h1', {}, t('b_' + id)), h('p', {}, t('bx_' + id)), t('hooray'));
}
