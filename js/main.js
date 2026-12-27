// Starts everything and switches between the tabs.
import { h, $, ico, fill, toast } from './dom.js';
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
  greeted = true; offlineNews();
  navigator.storage?.persist?.().catch(() => {});
}
boot().catch(e => { console.error(e); fill($('#splash'), h('p.center', { style: { padding: '30px' } }, 'Pista! could not start. Please reload.', h('br'), String(e.message ?? e))); });

// ---------------------------------------------------------------- works without signal
let greeted = false;
/** Tell once that everything is on the phone, but not in the middle of the welcome. */
function offlineNews() { if (net.ready && greeted && !state.prefs.saved) { state.prefs.saved = 1; save(); toast(t('offline_ok'), { art: ico('check'), ms: 7000 }); } }

if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !/[?&]nosw/.test(location.search)) {
  const sw = navigator.serviceWorker, had = !!sw.controller;
  sw.addEventListener('message', e => { if (e.data === 'ready') { net.ready = true; offlineNews(); } });
  sw.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    // A new version waits politely: it starts when somebody taps the note, or with the next start of the app.
    const offer = w => { if (had) toast(t('update'), { action: t('reload'), ms: 60_000, run: () => live.on ? toast(t('track_stop_q')) : w.postMessage('go') }); };
    if (reg.waiting && had && !live.on) reg.waiting.postMessage('go');
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') offer(w); }); });
    const fill = () => sw.ready.then(r => r.active?.postMessage('fill'));
    fill(); addEventListener('online', fill);
    document.addEventListener('visibilitychange', () => { if (document.hidden || !navigator.onLine) return; fill(); reg.update().catch(() => {}); });
  }).catch(e => console.warn('offline mode is off', e));
  let once = false; sw.addEventListener('controllerchange', () => { if (had && !once) { once = true; location.reload(); } });
}
