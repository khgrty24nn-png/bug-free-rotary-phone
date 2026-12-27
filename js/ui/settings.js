// Settings, backups, and the emergency card.
import { h, sheet, ico, draw, fill, toast, confirm } from '../dom.js';
import { state, setPref, shareable, merge, wipe, entries, save, replaceAll } from '../store.js';
import { piste } from '../data.js';
import { badgeIcon } from '../art.js';
import { toGpx } from '../codec.js';
import { t, setLang, lang } from '../i18n.js';
import { shareFile, play } from '../fx.js';
import { whereAmI, nearby } from './track.js';
import { howToInstall, installed } from './hello.js';

const today = () => new Date().toISOString().slice(0, 10);
export const net = { ready: false };                // set by main.js once everything is stored for offline use

export function settings() {
  const row = (i, label, onclick) => h('button.item', { onclick }, typeof i === 'string' ? ico(i) : i, h('b.grow', {}, label), ico('next', 'i soft'));
  const flip = (i, label, key, def) => { const el = h('button.item', { role: 'switch', 'aria-checked': String(state.prefs[key] ?? def), onclick: () => { setPref({ [key]: !(state.prefs[key] ?? def) }); el.setAttribute('aria-checked', String(state.prefs[key])); play('pop'); } }, ico(i), h('b.grow', {}, label), h('span.toggle')); return el; };
  const langs = h('div.seg', { style: { width: '176px', flex: 'none' } }, [['en', 'English'], ['it', 'Italiano']].map(([l, n]) => h('button', { 'aria-pressed': String(lang() === l), onclick: () => { setLang(l); s.close(true); setPref({ lang: l }); settings(); } }, n)));
  const s = sheet({ title: t('settings'), tall: true }, h('div.list', {}, h('div.item', {}, ico('globe'), h('b.grow', {}, t('language')), langs), flip('sound', t('sound'), 'sound', true), flip('voice', t('voice'), 'voice', false),
    row('phone', t('safety'), sos), !installed() && row('home', t('install'), howToInstall), row('info', t('tips'), tips),
    row('save', t('backup'), backup), row('load', t('restore'), restore), row('map', t('gpx'), gpx), row('trash', t('wipe'), async () => { if (await confirm(t('wipe'), t('wipe_q'), t('wipe_yes'), { danger: true })) { s.close(true); wipe(); location.reload(); } })),
    h('div.stack.small.soft', { style: { 'padding-top': '18px', gap: '8px' } }, h('p', {}, t(net.ready ? 'offline_ok' : 'offline_wait')), h('p', {}, t('about')), h('p', {}, t('credits')), h('a.link', { href: 'https://www.alpecimbra.it/', target: '_blank', rel: 'noopener' }, t('official'))));
}
function tips() { const s = sheet({ title: t('tips') }, h('div.stack', {}, [['info', 'track_how1'], ['lock', 'track_how2'], [null, 'track_how3']].map(([i, k]) => h('div.row', { style: { 'align-items': 'flex-start' } }, i ? ico(i) : draw(badgeIcon('sun')), h('p.grow', {}, t(k)))), h('button.btn.main.wide', { onclick: () => s.close() }, t('ok')))); }

const backup = () => shareFile(new Blob([JSON.stringify({ app: 'pista', ...state })], { type: 'application/json' }), `pista-${today()}.json`, 'Pista!');
function restore() {
  const f = h('input', { type: 'file', accept: '.json,application/json', onchange: async () => {
    try {
      const o = JSON.parse(await f.files[0].text()); if (o.app !== 'pista') throw new Error('not a backup');
      if (!Object.keys(state.log).length && !Object.keys(state.people).length) { const { app, dev, ...rest } = o; replaceAll({ ...rest, dev: state.dev }); return toast(t('swap_done'), { art: ico('check') }); }
      if (await confirm(t('restore'), t('restore_q'), t('restore'))) { const trk = Object.fromEntries(Object.values(o.log).filter(e => e.trk).map(e => [e.id, e.trk])); merge({ v: 1, people: Object.values(o.people), log: Object.values(o.log), fixes: o.fixes }); for (const [id, x] of Object.entries(trk)) if (state.log[id]) state.log[id].trk ??= x; save(); toast(t('swap_done'), { art: ico('check') }); }
    } catch (e) { console.warn(e); toast(t('swap_bad')); }
  } }); f.click();
}
function gpx() { const list = entries().filter(e => e.trk); if (!list.length) return toast(t('no_tracks')); shareFile(new Blob([toGpx(list, e => `${piste(e.p)?.n ?? ''} ${piste(e.p)?.name ?? ''}`.trim())], { type: 'application/gpx+xml' }), `pista-${today()}.gpx`, 'Pista!'); }

/** For a child who is lost, or anyone who needs help: big buttons, no menus. */
export function sos() {
  const where = h('div.card.stack', { style: { background: 'var(--mist)' } }), me = state.prefs.parent;
  const find = async ask => {
    const p = await whereAmI(ask); if (!p) return fill(where, h('h3', {}, t('sos_where')), h('button.btn.wide', { onclick: () => find(true) }, ico('locate'), t('sos_find')));
    const near = piste((await nearby(false))[0]), at = `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}`;
    fill(where, h('h3', {}, t('sos_where')), near && h('b', {}, t('sos_near', { x: [near.n, near.name].filter(Boolean).join(' ') })), h('div', {}, h('span.num.nums', { style: { 'font-size': '23px', 'user-select': 'text', '-webkit-user-select': 'text' } }, at), h('div.soft.small', {}, t('sos_acc', { n: Math.round(p.acc ?? 0) }))),
      h('button.btn.wide', { onclick: async () => { const text = `${t('my_pos')}: ${at}${near ? ` (${t('sos_near', { x: near.name })})` : ''} https://maps.apple.com/?ll=${p.lat.toFixed(5)},${p.lon.toFixed(5)}`; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast(t('copied')); } } catch { /* closed */ } } }, ico('share'), t('sos_share')));
  };
  find(false);
  const dial = (label, num, cls) => h('a.btn.wide', { href: 'tel:' + num.replace(/[^+\d]/g, ''), class: cls, style: { 'text-decoration': 'none' } }, ico('phone'), label);
  const s = sheet({ title: t('sos'), tall: true }, h('div.stack', {}, h('a.btn.main.wide', { href: 'tel:112', style: { background: 'var(--red)', color: '#fff', 'box-shadow': '0 4px 0 #9E1419', 'min-height': '72px', 'font-size': '27px', 'text-decoration': 'none' } }, ico('phone'), t('sos_call')), h('p.small', {}, t('sos_x')), where,
    me?.phone ? h('div.stack', {}, h('h3', {}, t('sos_parent')), dial(`${me.name || ''} ${me.phone}`.trim(), me.phone, 'main'), h('button.link', { onclick: edit }, ico('edit'), t('edit'))) : h('button.btn.wide', { onclick: edit }, ico('plus'), t('sos_set')),
    dial(`${t('ski_office')} +39 0464 720538`, '+390464720538', '')));
  function edit() {
    const name = h('input.field', { value: me?.name ?? '', placeholder: t('sos_name'), 'aria-label': t('sos_name'), autocomplete: 'off' }), phone = h('input.field', { value: me?.phone ?? '', type: 'tel', placeholder: '+39 …', 'aria-label': t('sos_phone'), autocomplete: 'off' });
    const e = sheet({ title: t('sos_set') }, h('div.stack', {}, name, phone, h('button.btn.main.wide', { onclick: () => { setPref({ parent: phone.value.trim() ? { name: name.value.trim(), phone: phone.value.trim() } : null }); e.close(); s.close(true); sos(); } }, t('save'))));
  }
}
