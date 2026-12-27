// Starts everything and switches between the tabs.
import { h, $, ico, fill, toast, closeAll } from './dom.js';
import { loadData } from './data.js';
import { state, load, save, subscribe, people } from './store.js';
import { t, setLang, guess } from './i18n.js';
import { wakeSound, play } from './fx.js';
import { nav } from './nav.js';
import { home, startMap, mapInfo } from './ui/home.js';
import { album } from './ui/album.js';
import { crew } from './ui/crew.js';
import { quests } from './ui/quests.js';
import { logRun } from './ui/log.js';
import { hello } from './ui/hello.js';
import { net } from './ui/settings.js';
import { resume, live } from './ui/track.js';
import * as M from './map.js';

const SCREENS = { map: home, album, crew, quests };
let tab = 'map';

function tabs() {
  const one = (id, i) => h('button.tab', { 'aria-current': tab === id ? 'page' : null, onclick: () => show(id) }, ico(i), t('tab_' + id));
  fill($('#tabs'), one('map', 'map'), one('album', 'album'), h('div.go', {}, h('button', { 'aria-label': t('tab_go'), onclick: () => logRun() }, ico('ski'))), one('crew', 'crew'), one('quests', 'quests'));
}
function show(id) {
  if (id !== tab) play('tap');
  tab = id; tabs();
  const el = h('main.screen', { id: 'screen-' + id }); fill($('#screens'), el); SCREENS[id](el);
}
const repaint = () => { const el = $('#screens').firstChild; if (el) SCREENS[tab](el); };
nav.go = show;
nav.showOnMap = id => { show('map'); M.select(id); setTimeout(() => M.focus([id], { low: .12 }), 60); };

async function boot() {
  addEventListener('pointerdown', wakeSound); addEventListener('touchend', wakeSound);
  setLang(guess()); await loadData(); load(); setLang(state.prefs.lang ?? guess());
  tabs(); show('map');
  let full = false;
  subscribe(what => { if (what === 'prefs') tabs(); repaint(); if (what !== 'prefs' && what !== 'asks') mapInfo(); if (!save() && !full) { full = true; toast(t('disk_full'), { ms: 9000 }); } });
  const met = people().length ? null : hello();
  $('#splash').classList.add('bye'); setTimeout(() => $('#splash').remove(), 500);
  resume();
  await Promise.all([startMap(), met]);
  navigator.storage?.persist?.().catch(() => {});
}
boot().catch(e => { console.error(e); fill($('#splash'), h('p.center', { style: { padding: '30px' } }, 'Pista! could not start. Please reload.', h('br'), String(e.message ?? e))); });

// ---------------------------------------------------------------- works without signal
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !/[?&]nosw/.test(location.search)) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('message', e => { if (e.data === 'ready') net.ready = true; });
  navigator.serviceWorker.register('sw.js').then(reg => {
    const fresh = w => w?.addEventListener('statechange', () => { if (w.state === 'installed' && had) toast(t('update'), { action: t('reload'), ms: 60_000, run: () => { if (live.on) return toast(t('track_stop_q')); w.postMessage('go'); } }); });
    reg.addEventListener('updatefound', () => fresh(reg.installing)); if (reg.waiting && had) reg.waiting.postMessage('go');
    navigator.serviceWorker.ready.then(r => r.active.postMessage('ready?'));
    document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine) reg.update().catch(() => {}); });
  }).catch(e => console.warn('offline mode is off', e));
  let once = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !once) { once = true; location.reload(); } });
}
export { closeAll };
