// One skier: a name, an animal, a helmet.
import { h, sheet, draw, fill, press, confirm } from '../dom.js';
import { avatar, animals, HELMETS } from '../art.js';
import { people, savePerson, removePerson } from '../store.js';
import { badges } from '../stats.js';
import { t } from '../i18n.js';
import { play } from '../fx.js';

/** The Yeti is a reward: it appears after five badges. */
export const yetiFree = () => badges().filter(b => b.done).length >= 5;

export function editPerson(p = null) {
  return new Promise(done => {
    const used = new Set(people().filter(q => q.id !== p?.id).map(q => q.animal)), usedColor = new Set(people().filter(q => q.id !== p?.id).map(q => q.color));
    const me = { animal: p?.animal ?? animals.find(a => !used.has(a)) ?? 'fox', color: p?.color ?? HELMETS.find(c => !usedColor.has(c)) ?? HELMETS[0] }; let saved = null;
    const name = h('input.field', { value: p?.name ?? '', placeholder: t('name_ph'), 'aria-label': t('name'), maxLength: 18, autocomplete: 'off', enterKeyHint: 'done', onkeydown: e => { if (e.key === 'Enter') name.blur(); } });
    const big = h('div', { style: { display: 'grid', 'place-items': 'center' } }), zoo = h('div.pickava', { role: 'group', 'aria-label': t('animal') }), hats = h('div.dots', { role: 'group', 'aria-label': t('helmet') });
    const list = [...animals, ...(yetiFree() || p?.animal === 'yeti' ? ['yeti'] : [])];
    const paint = () => {
      const a = draw(avatar(me)); a.style.width = '118px'; a.style.height = '120px'; fill(big, a);
      fill(zoo, list.map(x => h('button', { 'aria-pressed': press(me.animal === x), 'aria-label': t('a_' + x), onclick: () => { me.animal = x; play('tap'); paint(); } }, draw(avatar({ animal: x, color: me.color })))));
      fill(hats, HELMETS.map((c, i) => h('button', { 'aria-pressed': press(me.color === c), 'aria-label': `${t('helmet')} ${i + 1}`, onclick: () => { me.color = c; play('tap'); paint(); } }, h('i', { style: { background: c } }))));
    };
    paint();
    const s = sheet({ title: p ? t('edit_skier') : t('add_skier'), tall: true, onclose: () => done(saved), foot: h('button.btn.main.wide', { onclick: () => { saved = savePerson({ ...(p && { id: p.id }), name: name.value.trim() || t('a_' + me.animal), ...me }); play('pop'); s.close(); } }, t('save')) },
      h('div.stack', {}, big, name, h('h3', {}, t('animal')), zoo, h('h3', {}, t('helmet')), hats, p && h('button.btn.danger.wide', { onclick: async () => { if (await confirm(t('remove_skier'), t('remove_skier_q'), t('remove_skier'), { danger: true })) { removePerson(p.id); s.close(); } } }, t('remove_skier'))));
  });
}
