/* ============================================================
   30-core.js — utilità, salvataggio, suoni.
   ============================================================ */
const SVGNS = 'http://www.w3.org/2000/svg';
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));
function svgEl(tag, attrs, parent) {
  const n = document.createElementNS(SVGNS, tag);
  if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}
function h(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const RAND = () => Math.random();
const REDUCED = (() => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();

function showScreen(id) {
  $$('#tdn > .screen').forEach(s => { s.hidden = s.id !== id; });
  try { window.scrollTo(0, 0); } catch (e) { /* ok */ }
}
let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
}

/* ---------------- salvataggio ---------------- */
const SAVE_KEY = 'torri-dei-numeri-v1';
const SAVE_VERSION = 5;
const MONDI_N = 7;            // mondi in tutto (il 7 è il gran finale)
const ALL_TABLES = [2, 3, 4, 5, 6, 7, 8, 9, 10];
const DEFAULT_SAVE = {
  v: SAVE_VERSION,
  name: 'Filippo',
  bolts: 0,
  owned: ['cannone'],          // tipi di torre comprati
  skins: [],                   // stili comprati
  equipped: [],                // stili attivi
  perks: [],                   // bonus di partenza comprati
  team: [],                    // ultima squadra scelta (max Rules.C.TEAM_MAX torri); vuota = tutte quelle possedute
  caserma: 'cavalieri',        // aspetto dei soldatini della Caserma: 'cavalieri' o 'astronauti' (Rules.C.LOOKS)
  unlocked: 1,                 // mondo più alto sbloccato
  medals: {},                  // { "1": 3 } miglior medaglia per mondo (1 bronzo, 2 argento, 3 oro)
  stats: {},                   // { topic: { ok, ko } } per papà
  facts: {},                   // { "7x8": { ok, ko } } tabelline
  totals: { popped: 0, bosses: 0, megas: 0, gifts: 0, adventures: 0, right: 0, answers: 0, waves: 0, built: 0 },
  settings: { tables: ALL_TABLES.slice(), sound: true, fast: false },
  run: null,                   // partita in corso { mondo, snap, bolts }
  savedAt: 0                   // quando è cambiato l'ultima volta (ms): tra due copie vince la più recente (Cloud)
};

let storageOK = true;
function readStore() {
  try { return window.localStorage.getItem(SAVE_KEY); } catch (e) { storageOK = false; return null; }
}
function writeStore(txt) {
  try { window.localStorage.setItem(SAVE_KEY, txt); return true; } catch (e) { storageOK = false; return false; }
}

// porta un salvataggio vecchio o rovinato al formato attuale
function migrate(raw) {
  const s = JSON.parse(JSON.stringify(DEFAULT_SAVE));
  if (!raw || typeof raw !== 'object') return s;
  // Quando il formato cambia: alza SAVE_VERSION, aggiungi qui un blocco
  // `if ((raw.v || 0) < N) { ... }` che converte i campi vecchi, e uno
  // scenario in tests/play.mjs (vedi "migrazioni").
  if (typeof raw.name === 'string' && raw.name.trim()) s.name = raw.name.trim().slice(0, 16);
  if (Number.isFinite(+raw.bolts)) s.bolts = Math.max(0, Math.floor(+raw.bolts));
  if (Array.isArray(raw.owned)) s.owned = Rules.C.TOWER_ORDER.filter(t => t === 'cannone' || raw.owned.indexOf(t) >= 0);
  if (Array.isArray(raw.skins)) s.skins = raw.skins.filter(x => typeof x === 'string');
  if (Array.isArray(raw.equipped)) s.equipped = raw.equipped.filter(x => s.skins.indexOf(x) >= 0);
  if (Array.isArray(raw.perks)) s.perks = raw.perks.filter(x => typeof x === 'string');
  if (Number.isFinite(+raw.unlocked)) s.unlocked = clamp(Math.floor(+raw.unlocked), 1, MONDI_N);
  if (raw.medals && typeof raw.medals === 'object') for (const k in raw.medals) { const v = +raw.medals[k]; if (v >= 1 && v <= 3 && +k >= 1 && +k <= MONDI_N) s.medals[k] = v; }
  if (raw.stats && typeof raw.stats === 'object') for (const k in raw.stats) { const o = raw.stats[k]; if (o && Number.isFinite(o.ok) && Number.isFinite(o.ko)) s.stats[k] = { ok: o.ok, ko: o.ko }; }
  if (raw.facts && typeof raw.facts === 'object') for (const k in raw.facts) { const o = raw.facts[k]; if (o && Number.isFinite(o.ok) && Number.isFinite(o.ko)) s.facts[k] = { ok: o.ok, ko: o.ko }; }
  if (raw.totals && typeof raw.totals === 'object') for (const k in s.totals) if (Number.isFinite(+raw.totals[k])) s.totals[k] = +raw.totals[k];
  if (raw.settings && typeof raw.settings === 'object') {
    const t = raw.settings.tables;
    if (Array.isArray(t)) { const ok = t.map(Number).filter(n => ALL_TABLES.indexOf(n) >= 0); if (ok.length) s.settings.tables = ok; }
    if (typeof raw.settings.sound === 'boolean') s.settings.sound = raw.settings.sound;
    if (typeof raw.settings.fast === 'boolean') s.settings.fast = raw.settings.fast;
  }
  if ((raw.v || 0) < 2) {
    // v1.0 non aveva la squadra: resta vuota e il setup propone tutte le torri possedute (max 4)
    s.team = [];
  } else if (Array.isArray(raw.team)) s.team = cleanTeam(raw.team, s.owned);
  if ((raw.v || 0) < 3) {
    // fino alla v1.1 non c'era la Caserma: i soldatini partono come cavalieri
    s.caserma = 'cavalieri';
  } else if (typeof raw.caserma === 'string' && Rules.C.LOOKS[raw.caserma]) s.caserma = raw.caserma;
  // v1.3: i mondi diventano 7 (sblocchi e medaglie fino a MONDI_N, qui sopra) e c'è il contatore totals.megas,
  // che per i salvataggi vecchi parte da 0. Chi aveva già vinto il Mondo 6 trova il finale aperto.
  if ((raw.v || 0) < 4 && s.medals[6] && s.unlocked < MONDI_N) s.unlocked = MONDI_N;
  if (Number.isFinite(+raw.savedAt) && +raw.savedAt > 0) s.savedAt = +raw.savedAt;
  if (raw.run && typeof raw.run === 'object' && raw.run.snap && Array.isArray(raw.run.snap.towers) && +raw.run.mondo >= 1 && +raw.run.mondo <= s.unlocked) s.run = raw.run;
  s.v = SAVE_VERSION;
  return s;
}

// squadra valida: solo torri possedute, nell'ordine standard, senza doppioni, max TEAM_MAX
function cleanTeam(list, owned) {
  return Rules.C.TOWER_ORDER.filter(t => owned.indexOf(t) >= 0 && list.indexOf(t) >= 0).slice(0, Rules.C.TEAM_MAX);
}
// la squadra da usare: l'ultima scelta, altrimenti tutte le torri possedute (max TEAM_MAX)
function teamFor(save) {
  const t = cleanTeam(save.team || [], save.owned);
  return t.length ? t : save.owned.slice(0, Rules.C.TEAM_MAX);
}

// v1.5, una volta sola (richiesta di papà): chi aveva già un salvataggio trova il Mondo 6 finito e il finale
// (Mondo 7) aperto. Il Mondo 6 riceve almeno il bronzo; tutto il resto resta com'era.
// Non tocca un salvataggio nuovo né "Cancella i progressi" (migrate(null)), né quelli già alla versione 5.
function upgradeLoaded(raw, s) {
  if (!raw || typeof raw !== 'object' || (raw.v || 0) >= 5) return s;
  s.unlocked = Math.max(s.unlocked, MONDI_N);
  s.medals[6] = Math.max(s.medals[6] || 0, 1);
  return s;
}
function loadSave() {
  const txt = readStore();
  if (!txt) return migrate(null);
  let raw = null;
  try { raw = JSON.parse(txt); } catch (e) { return migrate(null); }
  return upgradeLoaded(raw, migrate(raw));
}
let SAVE = null;
// contenuto del salvataggio senza la data: serve a capire se è davvero cambiato qualcosa
function saveContent(s) { return JSON.stringify(Object.assign({}, s, { savedAt: 0 })); }
let lastContent = '';
function persist() {
  if (!SAVE) return;
  const c = saveContent(SAVE);
  if (c !== lastContent) { lastContent = c; SAVE.savedAt = Date.now(); Cloud.push(); }
  writeStore(JSON.stringify(SAVE));
}

/* ---------------- salvataggio nell'account claude.ai (capability db) ----------------
   Una copia privata per chi gioca in data/users/<id>/salvataggio, così i progressi restano anche
   cambiando dispositivo o browser. localStorage resta la copia veloce e la riserva.
   All'apertura vince la copia più recente (savedAt). Fuori da claude.ai, o senza account, è spenta. */
const Cloud = (function () {
  let ref = null, writing = false, again = false, timer = 0, state = 'off';
  function push() {
    if (!ref) return;
    clearTimeout(timer);
    timer = setTimeout(flush, 2000);
  }
  async function flush() {
    clearTimeout(timer);
    if (!ref || !SAVE) return;
    if (writing) { again = true; return; }
    writing = true;
    try {
      await ref.set({ json: JSON.stringify(SAVE), savedAt: SAVE.savedAt, v: SAVE_VERSION });
      state = 'on';
    } catch (e) {
      // niente permesso di scrittura (chi può solo guardare) o accesso tolto: resta solo il browser
      const code = e && e.code;
      if (code === 'invalid_argument' || code === 'revoked' || code === 'not_granted' || code === 'capability_disabled') { ref = null; state = 'off'; }
    }
    writing = false;
    if (again) { again = false; flush(); }
  }
  // onNewer(save): chiamata se nell'account c'è una copia più recente di quella del browser
  async function init(onNewer) {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') return;
      const both = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      const db = both[0], user = both[1];
      if (!db || !user) return;
      const id = await user.id();
      if (!id) return;
      const r = db.doc('data/users/' + id + '/salvataggio');
      const snap = await r.get();
      ref = r; state = 'on';
      const body = snap.exists ? snap.data() : null;
      let remote = null;
      if (body && typeof body.json === 'string') { try { remote = JSON.parse(body.json); } catch (e) { remote = null; } }
      const remoteAt = remote && Number.isFinite(+remote.savedAt) ? +remote.savedAt : 0;
      if (remote && remoteAt > (SAVE.savedAt || 0)) onNewer(remote);
      else if (!remote || (SAVE.savedAt || 0) > remoteAt) flush();
    } catch (e) { ref = null; state = 'off'; }
  }
  try {
    // chiudendo o nascondendo la pagina non si aspettano i 2 secondi
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    window.addEventListener('pagehide', () => flush());
  } catch (e) { /* ok */ }
  return { init, push, flush, state: () => state };
})();
function addBolts(n) {
  if (!n) return;
  SAVE.bolts += n;
  persist();
  $$('.js-bolts').forEach(b => { b.textContent = SAVE.bolts; });
}
function hasPerk(p) { return SAVE.perks.indexOf(p) >= 0; }
function skinOn(k) { return SAVE.equipped.indexOf(k) >= 0; }

/* ---------------- suoni (WebAudio, creato al primo tocco) ---------------- */
const Snd = (function () {
  let ctx = null, master = null, noiseBuf = null;
  function init() {
    if (ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ctx = null; }
  }
  function on() { return ctx && SAVE && SAVE.settings.sound; }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!on()) return;
    try {
      const t0 = ctx.currentTime + (delay || 0);
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) { /* ok */ }
  }
  function noise(dur, vol, freq, q, delay) {
    if (!on()) return;
    try {
      const t0 = ctx.currentTime + (delay || 0);
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1500; f.Q.value = q || 1;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol || 0.3, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0); src.stop(t0 + dur + 0.02);
    } catch (e) { /* ok */ }
  }
  let lastPop = 0, lastShot = 0, lastFlame = 0;
  return {
    init,
    resume() { try { if (ctx && ctx.state === 'suspended') ctx.resume(); } catch (e) { /* ok */ } },
    pop(big) {
      if (!ctx) return; const now = ctx.currentTime; if (now - lastPop < 0.03) return; lastPop = now;
      noise(big ? 0.35 : 0.09, big ? 0.5 : 0.28, (big ? 500 : 1400) + Math.random() * 900, 1.2);
      tone(big ? 220 : 700 + Math.random() * 300, big ? 0.3 : 0.06, 'triangle', 0.12, big ? 60 : 300);
    },
    shot(kind) {
      if (!ctx) return; const now = ctx.currentTime; if (now - lastShot < 0.05) return; lastShot = now;
      if (kind === 'lob') tone(180, 0.12, 'triangle', 0.06, 90);
      else if (kind === 'chain') { noise(0.12, 0.12, 4000, 0.6); tone(1800, 0.1, 'sawtooth', 0.04, 400); }
      else if (kind === 'magic') tone(1200, 0.08, 'sine', 0.04, 1800);
      else if (kind === 'sword') { noise(0.07, 0.1, 2600, 2); tone(1400, 0.05, 'triangle', 0.04, 900); }
      else if (kind === 'ray') tone(1600, 0.1, 'square', 0.03, 2600);
      else noise(0.05, 0.08, 400, 0.8);
    },
    splash() { noise(0.2, 0.18, 300, 0.7); },
    flame() { if (!ctx) return; const now = ctx.currentTime; if (now - lastFlame < 0.3) return; lastFlame = now; noise(0.3, 0.07, 700, 0.5); },
    build() { tone(110, 0.15, 'square', 0.18, 70); noise(0.15, 0.25, 250, 0.8); tone(440, 0.1, 'triangle', 0.12, null, 0.12); tone(660, 0.14, 'triangle', 0.12, null, 0.2); },
    upgrade() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.13, null, i * 0.07)); },
    right() { tone(880, 0.09, 'sine', 0.13); tone(1320, 0.12, 'sine', 0.11, null, 0.07); },
    charge() { tone(660, 0.08, 'sine', 0.1); tone(990, 0.1, 'sine', 0.08, null, 0.06); },
    wrong() { tone(300, 0.28, 'sine', 0.16, 140); tone(200, 0.3, 'sine', 0.1, 110, 0.1); },
    trumpet() { [392, 392, 523, 659].forEach((f, i) => tone(f, i === 3 ? 0.4 : 0.12, 'sawtooth', 0.09, null, i * 0.13)); },
    fanfare() { [262, 330, 392, 523, 392, 523].forEach((f, i) => tone(f, 0.2, 'sawtooth', 0.1, null, i * 0.15)); noise(0.6, 0.15, 120, 0.5, 0.2); },
    victory() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i === 6 ? 0.6 : 0.16, 'square', 0.09, null, i * 0.13)); },
    leak() { tone(500, 0.5, 'sine', 0.13, 120); },
    zap() { noise(0.5, 0.35, 3000, 0.4); tone(1500, 0.4, 'sawtooth', 0.08, 80); },
    bomb() { noise(0.8, 0.5, 120, 0.6); tone(90, 0.6, 'square', 0.15, 40); },
    coin() { tone(988, 0.08, 'square', 0.08); tone(1319, 0.2, 'square', 0.08, null, 0.08); },
    click() { tone(600, 0.04, 'triangle', 0.08); }
  };
})();
