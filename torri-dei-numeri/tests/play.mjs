// Test nel browser (Playwright, Chromium headless):
// avvia il gioco, gioca davvero un'ondata, prova errori/riprova/vittoria,
// salvataggi e migrazioni, e salva gli screenshot in tests/screens/.
// Fallisce su qualunque errore della pagina.
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const shots = join(here, 'screens');
mkdirSync(shots, { recursive: true });
const url = pathToFileURL(join(here, '..', 'dist', 'preview.html')).href;
const KEY = 'torri-dei-numeri-v1';

const launchOpts = {};
if (existsSync('/opt/pw-browsers/chromium')) {
  // ambiente cloud: Chromium preinstallato
  // se la versione attesa da Playwright non c'è, si usa quella preinstallata
  let exe = null;
  try { exe = chromium.executablePath(); } catch (e) { /* ok */ }
  launchOpts.executablePath = exe && existsSync(exe) ? exe : '/opt/pw-browsers/chromium';
}
const browser = await chromium.launch(launchOpts);
let fails = 0;
const errors = [];
const check = (cond, msg) => { if (!cond) { fails++; console.log('  ✗ ' + msg); } else console.log('  ✓ ' + msg); };

async function newPage(width, height, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
  // niente rete: i font Google non servono per i test
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await ctx.addInitScript(([seed, noStorage, key]) => {
    window.__TDN_TEST__ = true;
    if (noStorage) {
      Object.defineProperty(window, 'localStorage', { get() { throw new Error('storage disabilitato'); } });
    } else if (seed !== null) {
      if (!sessionStorage.getItem('seeded')) { localStorage.setItem(key, seed); sessionStorage.setItem('seeded', '1'); }
    }
  }, [opts.seed === undefined ? null : opts.seed, !!opts.noStorage, KEY]);
  if (opts.fake) {
    // finto claude.ai: capability db (in memoria) e user, come li vede il gioco dentro un Artifact
    await ctx.addInitScript(fake => {
      window.__fakeStore = fake.store || {};
      window.__fakeWrites = [];
      const wait = ms => new Promise(r => setTimeout(r, ms));
      window.claude = { use: async name => {
        await wait(80);
        if (name === 'user') return { id: async () => 'u-test' };
        if (name === 'db') return { doc: path => ({
          get: async () => { const v = window.__fakeStore[path]; return { exists: !!v, data: () => v }; },
          set: async d => { await wait(20); if (fake.reject) throw { code: 'invalid_argument', message: 'no' }; window.__fakeWrites.push({ path, at: Date.now(), d }); window.__fakeStore[path] = d; }
        }) };
        return null;
      } };
    }, opts.fake);
  }
  const page = await ctx.newPage();
  page.on('pageerror', e => { errors.push(e.message); console.log('  PAGE ERROR: ' + e.message); });
  page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|net::|fonts/.test(m.text())) { errors.push(m.text()); console.log('  CONSOLE: ' + m.text()); } });
  await page.goto(url);
  await page.waitForFunction(() => !!window.__tdn);
  return { page, ctx };
}
const shot = (page, name) => page.screenshot({ path: join(shots, name + '.png') });
const tick = (page, ms) => page.waitForTimeout(ms);
const noHScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

// i pulsanti risposta devono essere visibili e non coperti
// (aspetta che il pannello sia sbloccato: da bloccato i pulsanti hanno pointer-events:none
// e elementFromPoint non li vede, anche se niente li copre)
async function answersClear(page) {
  await page.waitForFunction(() => !document.getElementById('panel').classList.contains('locked'), null, { timeout: 4000 }).catch(() => {});
  return page.evaluate(() => Array.from(document.querySelectorAll('#answers .ans')).every(b => {
    const r = b.getBoundingClientRect();
    if (r.width < 48 || r.height < 48) return false;
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return el && (el === b || b.contains(el));
  }));
}

// risponde giusto finché la condizione non è vera (max n)
async function answerUntil(page, cond, n = 40) {
  for (let i = 0; i < n; i++) {
    if (await page.evaluate(cond)) return true;
    await page.evaluate(() => window.__tdn.answerRight());
    await tick(page, 520);
  }
  return page.evaluate(cond);
}

for (const [W, H, tag] of [[400, 860, 'phone'], [1280, 820, 'desktop']]) {
  console.log(`\n== ${tag} ${W}x${H}`);
  const { page, ctx } = await newPage(W, H);
  await tick(page, 300);
  await shot(page, `${tag}-01-home`);
  check(await noHScroll(page), 'home senza scroll orizzontale');
  check(await page.locator('#logo .flag-w').count() === 0 && await page.locator('#logo .re-amico').count() === 0, 'home nuova: castello senza bandierine né Re');

  await page.click('.js-play');
  await tick(page, 200);
  await shot(page, `${tag}-02-mondi`);
  check(await noHScroll(page), 'mondi senza scroll orizzontale');
  check(await page.locator('.mondo-card.locked').count() === 6, '6 mondi bloccati all\'inizio');
  check(await page.locator('.mondo-card.finale').count() === 1, 'il Mondo 7 è la carta del gran finale');
  check(await page.locator('#mondi-restart').isHidden(), 'niente "Nuova avventura" all\'inizio');

  await page.click('.mondo-card >> nth=0');
  await tick(page, 200);
  // scelta tabelline: tolgo il 2 e il 10
  await page.click('#tables-grid .tbl >> nth=0');
  await page.click('#tables-grid .tbl >> nth=8');
  await shot(page, `${tag}-03-setup`);
  check(JSON.stringify(await page.evaluate(() => window.__tdn.save().settings.tables)) === '[3,4,5,6,7,8,9]', 'tabelline scelte salvate');
  await page.click('.js-go');
  await tick(page, 700);
  await shot(page, `${tag}-04-ondata1-banner`);
  check(await answersClear(page), 'pulsanti risposta liberi e grandi');
  check(await noHScroll(page), 'partita senza scroll orizzontale');
  const q1 = await page.evaluate(() => window.__tdn.question());
  check(q1.mondo === 1 && q1.table >= 3 && q1.table <= 9, 'domanda di tabellina scelta (' + q1.text + ')');

  // preparazione: 3 risposte giuste = 3 torri, poi parte la marcia
  await answerUntil(page, () => window.__tdn.state().phase === 'march', 6);
  const st1 = await page.evaluate(() => ({ t: window.__tdn.state().towers.length, ph: window.__tdn.state().phase }));
  check(st1.t === 3 && st1.ph === 'march', 'tre torri costruite e marcia partita');

  // errore: niente torri tolte, pannello bloccato un attimo, suggerimento visibile
  await page.evaluate(() => window.__tdn.answerWrong());
  await tick(page, 250);
  const wrongState = await page.evaluate(() => ({ hint: !document.getElementById('q-hint').hidden, locked: document.getElementById('panel').classList.contains('locked'), towers: window.__tdn.state().towers.length }));
  check(wrongState.hint && wrongState.locked && wrongState.towers === 3, 'errore: suggerimento, pausa breve, torri intatte');
  await shot(page, `${tag}-05-errore`);
  await tick(page, 2300);
  check(!(await page.evaluate(() => document.getElementById('panel').classList.contains('locked'))), 'pannello sbloccato dopo la pausa');

  // un po' di battaglia vera: aspetto proiettili e scoppi
  await answerUntil(page, () => false, 3);
  let sawProj = false;
  for (let i = 0; i < 30 && !sawProj; i++) { await tick(page, 200); const live = await page.evaluate(() => window.__tdn.live()); sawProj = live.proj > 0 && live.enemies > 0; }
  check(sawProj, 'proiettili e nemici visibili durante la marcia');
  await tick(page, 600);
  await shot(page, `${tag}-06-battaglia`);
  check(await answersClear(page), 'risposte non coperte durante la battaglia');
  // fine ondata
  let cleared = false;
  for (let i = 0; i < 90 && !cleared; i++) { await tick(page, 400); cleared = await page.evaluate(() => window.__tdn.state().wave >= 2); if (i % 6 === 0) await page.evaluate(() => window.__tdn.answerRight()); }
  check(cleared, 'ondata 1 superata davvero (senza scorciatoie)');
  const bolts1 = await page.evaluate(() => window.__tdn.save().bolts);
  check(bolts1 > 0, 'bulloni guadagnati e salvati: ' + bolts1);
  const runSaved = await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('torri-dei-numeri-v1')).run; return r && r.mondo === 1 && r.snap.wave === 1; });
  check(runSaved, 'partita in corso salvata a inizio ondata 2');

  if (tag === 'phone') {
    // Super Fulmine
    await page.evaluate(() => { const s = window.__tdn.state(); s.superMeter = window.__tdn.rules.C.SUPER_MAX; });
    await answerUntil(page, () => window.__tdn.state().phase === 'march', 6);
    await tick(page, 2500);
    const ready = await page.evaluate(() => !document.getElementById('super-btn').disabled);
    check(ready, 'Super pronto quando la barra è piena');
    await shot(page, `${tag}-07-super-pronto`);
    await page.evaluate(() => document.getElementById('super-btn').click());
    await tick(page, 120);
    await shot(page, `${tag}-08-super-fulmine`);
    check(await page.evaluate(() => window.__tdn.state().superMeter === 0), 'Super usato');

    // game over → Riprova ripristina le torri di inizio ondata
    const before = await page.evaluate(() => JSON.stringify(window.__tdn.state().snap.towers));
    await page.evaluate(() => window.__tdn.lose());
    await tick(page, 2200);
    check(!(await page.locator('#ov-over').isHidden()), 'schermata Riprova');
    await shot(page, `${tag}-09-riprova`);
    await page.click('.js-retry');
    await tick(page, 400);
    const after = await page.evaluate(() => ({ t: JSON.stringify(window.__tdn.state().towers.map(t => ({ spot: t.spot, type: t.type, level: t.level }))), ph: window.__tdn.state().phase, h: window.__tdn.state().hearts, bl: window.__tdn.state().buildLeft }));
    check(after.t === before && after.ph === 'build' && after.h >= 5, 'Riprova: stesse torri, cuori ≥5, di nuovo preparazione');
    check(after.bl === 2 + 2, 'Riprova: +2 risposte di preparazione bonus');

    // vittoria → medaglia e mondo 2 sbloccato
    await answerUntil(page, () => window.__tdn.state().phase === 'march', 8);
    await page.evaluate(() => window.__tdn.win());
    await tick(page, 2200);
    check(!(await page.locator('#ov-win').isHidden()), 'schermata vittoria');
    await shot(page, `${tag}-10-vittoria`);
    const sv = await page.evaluate(() => window.__tdn.save());
    check(sv.unlocked === 2 && sv.medals[1] >= 1 && sv.run === null, 'mondo 2 sbloccato, medaglia salvata, partita chiusa');
    await page.click('.js-next');
    await tick(page, 200);
    await shot(page, `${tag}-11-mondi-dopo`);

    // garage: compra la catapulta
    await page.evaluate(() => { window.__tdn.save().bolts = 500; });
    await page.click('#scr-mondi .js-back');
    await page.click('#scr-home .js-garage');
    await tick(page, 200);
    check(await page.locator('#garage .item[data-id="cannone-arcobaleno"]').count() === 0, 'il pezzo segreto non si vede nel Garage');
    await page.click('#garage .item[data-id="catapulta"] .btn');
    await tick(page, 200);
    await shot(page, `${tag}-12-garage`);
    check(await page.evaluate(() => window.__tdn.save().owned.indexOf('catapulta') >= 0), 'catapulta comprata');
    // le torri nuove: Lanciafiamme e Tesla
    await page.click('#garage .item[data-id="fiamma"] .btn');
    await page.click('#garage .item[data-id="tesla"] .btn');
    await tick(page, 200);
    await shot(page, `${tag}-12b-garage-torri-nuove`);
    const own = await page.evaluate(() => ({ owned: window.__tdn.save().owned.join(), team: window.__tdn.save().team.join() }));
    check(own.owned === 'cannone,catapulta,fiamma,tesla', 'Lanciafiamme e Tesla comprati: ' + own.owned);
    check(own.team === 'cannone,catapulta,fiamma,tesla', 'torri nuove entrate in squadra: ' + own.team);
    await page.click('#garage .item[data-id="occhiali"] .btn');
    check(await page.evaluate(() => window.__tdn.save().equipped.indexOf('occhiali') >= 0), 'stile comprato e attivo');
    await page.click('#scr-garage .js-back');
    await page.click('.js-trofei');
    await tick(page, 150);
    await shot(page, `${tag}-13-trofei`);
    await page.click('#scr-trofei .js-back');
    await page.click('.js-papa');
    await tick(page, 150);
    await shot(page, `${tag}-14-papa`);
    check(await noHScroll(page), 'pagina papà senza scroll orizzontale');
    await page.click('#scr-papa .js-back');

    // tutti i mondi: domanda e mappa a 400 px
    await page.evaluate(() => { const s = window.__tdn.save(); s.unlocked = 7; s.owned = ['cannone', 'catapulta', 'mago', 'fiamma', 'tesla']; s.team = ['catapulta', 'mago', 'fiamma', 'tesla']; });
    await page.evaluate(() => window.__tdn.ui.mondi());
    await page.waitForFunction(() => document.getElementById('toast').hidden, null, { timeout: 4000 }).catch(() => {});
    await page.locator('.mondo-card.finale').scrollIntoViewIfNeeded();
    await shot(page, `${tag}-mondi-finale`);
    check(await noHScroll(page), 'mondi con il finale senza scroll orizzontale');
    for (let m = 1; m <= 7; m++) {
      await page.evaluate(m => window.__tdn.ui.setup(m), m);
      await page.click('.js-go');
      await tick(page, 300);
      await answerUntil(page, () => window.__tdn.state().phase === 'march', 8);
      // qualche risposta e un po' di tempo per vedere torri diverse in azione
      for (let k = 0; k < 4; k++) { await page.evaluate(() => window.__tdn.answerRight()); await tick(page, 600); }
      await tick(page, 1500);
      await shot(page, `${tag}-mondo${m}`);
      check(await answersClear(page), `mondo ${m}: risposte libere`);
      check(await noHScroll(page), `mondo ${m}: niente scroll orizzontale`);
      const types = await page.evaluate(() => window.__tdn.state().towers.map(t => t.type).join(','));
      if (m === 6) check(/catapulta/.test(types) && /mago/.test(types) && /fiamma/.test(types) && !/cannone/.test(types), 'torri della squadra costruite: ' + types);
      await page.evaluate(() => window.__tdn.state() && 0);
      await page.click('.js-pause');
      await page.click('#ov-pause .js-quit');
      await tick(page, 150);
    }
    check(await page.evaluate(() => !document.querySelector('.js-continue').hidden), 'pulsante Continua in home');
    await shot(page, `${tag}-15-home-continua`);
    // continua la partita salvata
    await page.click('.js-continue');
    await tick(page, 400);
    check(await page.evaluate(() => window.__tdn.state().mondo === 7 && window.__tdn.state().phase === 'build'), 'Continua riprende il mondo salvato');
    // ricarica pagina: tutto salvato
    await page.reload();
    await page.waitForFunction(() => !!window.__tdn);
    const sv2 = await page.evaluate(() => window.__tdn.save());
    check(sv2.unlocked === 7 && sv2.owned.length === 5 && sv2.team.length === 4 && sv2.skins.indexOf('occhiali') >= 0 && sv2.stats.tabelline && sv2.stats.tabelline.ok > 0, 'salvataggio persiste dopo ricarica');
  }
  await ctx.close();
}

// ---- torri nuove e Zeppelin: squadra scelta nel setup, fulmine, fiamme, scoppio ----
for (const [W, H, tag] of [[400, 860, 'phone'], [1280, 820, 'desktop']]) {
  console.log(`\n== torri nuove ${tag}`);
  const seed = JSON.stringify({ v: 5, unlocked: 2, owned: ['cannone', 'catapulta', 'mago', 'fiamma', 'tesla'], team: ['cannone', 'catapulta', 'mago'], totals: { waves: 5 } });
  const { page, ctx } = await newPage(W, H, { seed });
  await page.evaluate(() => window.__tdn.ui.setup(2));
  await tick(page, 150);
  check(await page.locator('#setup-team .team-item.on').count() === 3, 'squadra salvata proposta nel setup');
  // tolgo il Cannone, provo ad aggiungere 2 torri: la seconda non entra (max 4)
  await page.click('#setup-team .team-item[data-type="cannone"]');
  await page.click('#setup-team .team-item[data-type="fiamma"]');
  await page.click('#setup-team .team-item[data-type="tesla"]');
  await page.click('#setup-team .team-item[data-type="cannone"]');
  await tick(page, 150);
  const team = await page.evaluate(() => window.__tdn.save().team.join());
  check(team === 'catapulta,mago,fiamma,tesla', 'squadra scelta toccando: ' + team);
  check(!(await page.locator('#toast').isHidden()), 'avviso "al massimo 4"');
  await page.locator('#setup-team').scrollIntoViewIfNeeded();
  await shot(page, `${tag}-squadra`);
  check(await noHScroll(page), 'setup squadra senza scroll orizzontale');
  check(await page.evaluate(() => Array.from(document.querySelectorAll('#setup-team .team-item')).every(b => { const r = b.getBoundingClientRect(); return r.width >= 48 && r.height >= 48; })), 'squadra: tasti ≥ 48 px');
  await page.click('.js-go');
  await tick(page, 400);
  const chips = await page.evaluate(() => Array.from(document.querySelectorAll('#type-chips .type-chip')).map(b => b.dataset.type).join());
  check(chips === 'catapulta,mago,fiamma,tesla', 'in partita solo le torri della squadra: ' + chips);
  check(await page.evaluate(() => window.__tdn.state().owned.join()) === 'catapulta,mago,fiamma,tesla', 'regole con la squadra');
  // Tesla, Lanciafiamme, Lanciafiamme (scelti con i chip; la terza piazzola è vicina all'inizio del percorso)
  for (const t of ['tesla', 'fiamma', 'fiamma']) {
    await page.click(`#type-chips .type-chip[data-type="${t}"]`);
    await page.evaluate(() => window.__tdn.answerRight()); await tick(page, 520);
  }
  const types = await page.evaluate(() => window.__tdn.state().towers.map(t => t.type).join());
  check(types === 'tesla,fiamma,fiamma' && await page.evaluate(() => window.__tdn.state().phase === 'march'), 'costruite Tesla e Lanciafiamme: ' + types);
  check(await answersClear(page), 'risposte libere con 4 chip');
  check(await noHScroll(page), 'partita con 4 chip senza scroll orizzontale');
  await page.evaluate(() => window.__tdn.addEnemy({ zep: true, hp: 24, kids: 5, kidHp: 3 }));
  // fulmine Tesla
  let sawChain = false;
  for (let i = 0; i < 200 && !sawChain; i++) { await tick(page, 40); sawChain = (await page.evaluate(() => window.__tdn.live().chains)) > 0; }
  check(sawChain, 'fulmine della Tesla visibile');
  if (sawChain) await shot(page, `${tag}-tesla`);
  // fiamme
  let sawFlame = false;
  for (let i = 0; i < 200 && !sawFlame; i++) { await tick(page, 40); sawFlame = (await page.evaluate(() => window.__tdn.live().flames)) >= 3; }
  check(sawFlame, 'fiamme del Lanciafiamme visibili');
  if (sawFlame) await shot(page, `${tag}-flame`);
  // zeppelin: prima intero, poi lo scoppio con i figli
  const zepUp = await page.evaluate(() => window.__tdn.state().enemies.some(e => e.zep));
  if (zepUp) await shot(page, `${tag}-zeppelin-arriva`);
  let sawPop = false;
  for (let i = 0; i < 400 && !sawPop; i++) {
    await tick(page, 40);
    sawPop = !!(await page.evaluate(() => window.__tdn.seen().zepPop));
    if (i % 25 === 24) await page.evaluate(() => window.__tdn.answerRight());
  }
  check(sawPop, 'zeppelin scoppiato');
  if (sawPop) {
    await tick(page, 120);
    await shot(page, `${tag}-zeppelin`);
    const kids = await page.evaluate(() => window.__tdn.state().enemies.filter(e => e.kid).length + window.__tdn.seen().pop);
    check(kids >= 1, 'figli dello zeppelin in campo');
  }
  const clear = await answersClear(page);
  check(clear, 'risposte libere durante fulmini e fiamme');
  if (!clear) console.log('   stato: ' + JSON.stringify(await page.evaluate(() => ({ ph: window.__tdn.state().phase, h: window.__tdn.state().hearts, ov: Array.from(document.querySelectorAll('.overlay')).filter(o => !o.hidden).map(o => o.id) }))));
  await ctx.close();
}

// ---- Caserma: comprata nel Garage, aspetto scelto lì, un'ondata con ciascun aspetto ----
console.log('\n== Caserma');
{
  const seed = JSON.stringify({ v: 5, bolts: 400, unlocked: 2, owned: ['cannone', 'catapulta', 'mago'], team: ['cannone', 'catapulta', 'mago'], totals: { waves: 5 } });
  const { page, ctx } = await newPage(400, 860, { seed });
  await page.click('#scr-home .js-garage');
  await tick(page, 150);
  check(await page.locator('#caserma-looks .look-btn:disabled').count() === 2, 'aspetti bloccati prima di comprare la Caserma');
  await page.click('#garage .item[data-id="caserma"] .btn');
  await tick(page, 200);
  const sv = await page.evaluate(() => window.__tdn.save());
  check(sv.owned.indexOf('caserma') >= 0 && sv.team.join() === 'cannone,catapulta,mago,caserma' && sv.bolts === 220, 'Caserma comprata (180) ed entrata in squadra: ' + sv.team.join());
  check(sv.caserma === 'cavalieri' && await page.locator('#caserma-looks .look-btn.on[data-look="cavalieri"]').count() === 1, 'si parte con i cavalieri');
  check(await page.evaluate(() => Array.from(document.querySelectorAll('#caserma-looks .look-btn')).every(b => !b.disabled && b.getBoundingClientRect().height >= 48 && b.querySelector('svg'))), 'due tasti grandi con i soldatini');
  check(await page.evaluate(() => /da vicino/.test(document.getElementById('caserma-looks').textContent) && /da lontano/.test(document.getElementById('caserma-looks').textContent)), 'la descrizione spiega vicino/lontano');
  await page.locator('#caserma-looks').scrollIntoViewIfNeeded();
  await shot(page, 'phone-garage-caserma');
  check(await noHScroll(page), 'garage senza scroll orizzontale');
  for (const look of ['astronauti', 'cavalieri']) {
    await page.click(`#caserma-looks .look-btn[data-look="${look}"]`);
    await tick(page, 150);
    check(await page.evaluate(() => window.__tdn.save().caserma) === look && await page.locator(`#caserma-looks .look-btn.on[data-look="${look}"]`).count() === 1, 'aspetto scelto nel Garage: ' + look);
    check(await page.evaluate(() => JSON.parse(localStorage.getItem('torri-dei-numeri-v1')).caserma) === look, 'aspetto salvato: ' + look);
    await page.click('#scr-garage .js-back');
    await page.evaluate(() => window.__tdn.ui.setup(1));
    await tick(page, 150);
    if (look === 'astronauti') {
      check(await page.evaluate(() => /astronauti/.test(document.querySelector('#setup-team .team-item[data-type="caserma"]').textContent)), 'squadra: la Caserma mostra il suo aspetto');
      check(await noHScroll(page), 'squadra con 6 torri senza scroll orizzontale');
      check(await page.evaluate(() => Array.from(document.querySelectorAll('#setup-team .team-item')).every(b => { const r = b.getBoundingClientRect(); return r.width >= 48 && r.height >= 48; })), 'squadra con 6 torri: tasti ≥ 48 px');
      await page.locator('#setup-team').scrollIntoViewIfNeeded();
      await shot(page, 'phone-squadra-caserma');
    }
    await page.click('.js-go');
    await tick(page, 400);
    for (let k = 0; k < 3; k++) {
      await page.click('#type-chips .type-chip[data-type="caserma"]');
      await page.evaluate(() => window.__tdn.answerRight()); await tick(page, 520);
    }
    const st = await page.evaluate(() => ({ types: window.__tdn.state().towers.map(t => t.type).join(), look: window.__tdn.state().look, ph: window.__tdn.state().phase }));
    check(st.types === 'caserma,caserma,caserma' && st.look === look && st.ph === 'march', look + ': tre Caserme costruite (' + st.types + ')');
    // i mostri arrivano al punto di raccolta dopo un po': aspetto qualche colpo, poi un colpo visibile
    const strikes0 = await page.evaluate(() => window.__tdn.seen().strike || 0);
    let sawStrike = false;
    for (let i = 0; i < 200 && !sawStrike; i++) { await tick(page, 200); sawStrike = (await page.evaluate(() => window.__tdn.seen().strike || 0)) > strikes0 + 3; }
    for (let i = 0; i < 100 && sawStrike; i++) { if ((await page.evaluate(() => window.__tdn.live().strikes)) > 0) break; await tick(page, 25); }
    check(sawStrike && (await page.evaluate(() => window.__tdn.live().strikes)) > 0, look + ': i soldatini colpiscono');
    await shot(page, `phone-${look}`);
    const lv = await page.evaluate(() => ({ live: window.__tdn.live().units, cls: Array.from(document.querySelectorAll('#map .unit')).every(n => n.classList.contains(window.__tdn.state().look)), flags: document.querySelectorAll('#map .rally').length }));
    check(lv.live === 6 && lv.cls && lv.flags === 3, look + ': 6 soldatini con il loro aspetto e 3 bandierine');
    check(await answersClear(page), look + ': risposte libere');
    // l'ondata fino in fondo: i soldatini non spariscono mai
    let always = true, cleared = false;
    for (let i = 0; i < 120 && !cleared; i++) {
      await tick(page, 300);
      const u = await page.evaluate(() => ({ n: window.__tdn.state().towers.reduce((a, t) => a + (t.units ? t.units.length : 0), 0), dom: window.__tdn.live().units, w: window.__tdn.state().wave }));
      if (u.n < 6 || u.dom < 6) always = false;
      cleared = u.w >= 2;
      if (i % 8 === 0) await page.evaluate(() => window.__tdn.answerRight());
    }
    check(cleared, look + ': ondata 1 superata con le Caserme');
    check(always, look + ': soldatini sempre tutti in campo');
    await page.click('.js-pause');
    await page.click('#ov-pause .js-quit');
    await tick(page, 150);
    await page.click('#scr-home .js-garage');
    await tick(page, 150);
  }
  await ctx.close();
}

// ---- Mondo 7: domande miste, il Re dei Mostriciattoli, il Campione delle Torri ----
for (const [W, H, tag] of [[400, 860, 'phone'], [1280, 820, 'desktop']]) {
  console.log(`\n== Mondo 7 ${tag}`);
  const seed = JSON.stringify({ v: 5, name: 'Filippo', unlocked: 7, medals: { 1: 3, 2: 2, 3: 2, 4: 1, 5: 2, 6: 1 }, owned: ['cannone', 'catapulta', 'mago', 'fiamma', 'tesla', 'caserma'], team: ['cannone', 'fiamma', 'tesla', 'caserma'], caserma: 'cavalieri', totals: { waves: 30 } });
  const { page, ctx } = await newPage(W, H, { seed });
  await page.evaluate(() => window.__tdn.ui.setup(7));
  await tick(page, 150);
  check(!(await page.locator('#setup-tables').isHidden()), 'mondo 7: si scelgono le tabelline');
  await page.click('.js-go');
  await tick(page, 400);
  // domande di tanti argomenti, mai due uguali di fila
  const topics = [];
  for (let i = 0; i < 14; i++) {
    topics.push(await page.evaluate(() => window.__tdn.question().topic));
    await page.evaluate(() => window.__tdn.answerRight()); await tick(page, 520);
  }
  check(new Set(topics).size >= 4 && topics.every((t, i) => !i || t !== topics[i - 1]), 'mondo 7: argomenti misti senza ripetizioni di fila (' + topics.join(',') + ')');
  const st = await page.evaluate(() => window.__tdn.save().stats);
  check(Object.keys(st).length >= 4, 'statistiche per argomento: ' + Object.keys(st).join(','));
  // ondata 10: il Re
  await page.evaluate(() => window.__tdn.jumpWave(10));
  await tick(page, 300);
  const bannerTxt = await page.evaluate(() => document.getElementById('banner').textContent);
  check(/Re dei Mostriciattoli/.test(bannerTxt) && await page.evaluate(() => document.getElementById('banner').classList.contains('mega')), 'banner del Re prima dell\'ondata 10');
  if (tag === 'phone') await shot(page, 'phone-megaboss-arriva');
  check(await noHScroll(page), 'banner del Re senza scroll orizzontale');
  await answerUntil(page, () => window.__tdn.state().phase === 'march', 12);
  let up = false;
  for (let i = 0; i < 200 && !up; i++) {
    await tick(page, 150);
    up = await page.evaluate(() => { const m = window.__tdn.state().enemies.find(e => e.mega); return !!m && m.x > 30 && m.y > 30 && window.__tdn.live().megaBar; });
  }
  check(up, 'il Re è in campo con la barra della vita');
  await tick(page, 300);
  await shot(page, `${tag}-megaboss`);
  check(await answersClear(page), 'risposte libere con il Re in campo');
  const barTxt = await page.evaluate(() => { const b = document.querySelector('#map .mega-bar text'); return b ? b.textContent : ''; });
  check(barTxt === 'Il Re dei Mostriciattoli', 'nome del Re sulla barra');
  // prima fase: sotto il 66% chiama gli Zeppelin (una volta)
  await page.evaluate(() => { const m = window.__tdn.state().enemies.find(e => e.mega); m.hp = Math.floor(m.maxHp * 0.67); });
  let phased = false;
  for (let i = 0; i < 150 && !phased; i++) { await tick(page, 60); phased = (await page.evaluate(() => window.__tdn.seen().megaPhase || 0)) >= 1; }
  check(phased, 'il Re chiama gli Zeppelin sotto il 66%');
  check(await page.evaluate(() => window.__tdn.state().enemies.filter(e => e.zep).length >= 1), 'Zeppelin del Re in campo');
  if (tag === 'phone') { await tick(page, 250); await shot(page, 'phone-megaboss-fase'); }
  // vittoria forzata → Campione delle Torri
  await page.evaluate(() => window.__tdn.win());
  await tick(page, 2400);
  check(!(await page.locator('#ov-champ').isHidden()) && await page.locator('#ov-win').isHidden(), 'schermata del Campione delle Torri');
  const ch = await page.evaluate(() => ({ t: document.getElementById('champ-text').textContent, n: document.querySelectorAll('#champ-medals > div').length, m7: !!window.__tdn.save().medals[7], b: window.__tdn.save().bolts }));
  check(/Filippo/.test(ch.t) && ch.n === 7 && ch.m7, 'campione: nome, 7 medaglie, medaglia del Mondo 7 salvata');
  check(/difeso il castello d'oro/.test(ch.t) && !/hai battuto/.test(ch.t), 'campione senza aver scoppiato il Re: il testo non dice "battuto"');
  check(ch.b >= 80, 'bonus grande per il primo finale: ' + ch.b);
  check(await noHScroll(page), 'campione senza scroll orizzontale');
  await shot(page, `${tag}-campione`);
  await page.click('#ov-champ .js-next');
  await tick(page, 200);
  check(await page.locator('#ov-champ').isHidden() && !(await page.locator('#scr-mondi').isHidden()), 'dal campione si torna ai mondi');
  await page.evaluate(() => window.__tdn.ui.trofei());
  await tick(page, 150);
  check(await page.locator('#trofei .trofeo').count() === 7 + 10, 'trofei: 7 medaglie e 10 trofei speciali');
  if (tag === 'phone') await shot(page, 'phone-trofei-7');
  await ctx.close();
}

// ---- v1.4: Palloncino Regalo, castello della home che cresce, Nuova avventura ----
console.log('\n== Palloncino Regalo, home, Nuova avventura');
{
  const seed = JSON.stringify({ v: 5, name: 'Filippo', bolts: 333, unlocked: 7, medals: { 1: 3, 2: 2, 3: 3, 4: 1, 5: 2, 6: 1, 7: 2 }, owned: ['cannone', 'catapulta', 'mago', 'fiamma', 'tesla', 'caserma'], team: ['cannone', 'catapulta', 'tesla', 'caserma'], skins: ['occhiali'], equipped: ['occhiali'], caserma: 'astronauti', totals: { waves: 70, megas: 1, popped: 2000 } });
  const { page, ctx } = await newPage(400, 860, { seed });
  await tick(page, 200);
  // home: 7 bandierine (3 d'oro), castello d'oro, il Re amico con il fumetto
  const logo = await page.evaluate(() => ({ flags: document.querySelectorAll('#logo .flag-w').length, gold: Array.from(document.querySelectorAll('#logo .flag-w')).filter(f => f.getAttribute('fill') === '#ffd23f').length, re: document.querySelectorAll('#logo .re-amico').length, txt: (document.querySelector('#logo .re-fumetto text') || {}).textContent }));
  check(logo.flags === 7 && logo.gold === 2 && logo.re === 1 && logo.txt === 'Forza Filippo!', 'home: 7 bandierine (2 d\'oro), Re amico che fa il tifo (' + JSON.stringify(logo) + ')');
  await shot(page, 'phone-home-campione');
  check(await noHScroll(page), 'home del campione senza scroll orizzontale');
  // in partita il Re amico fa il tifo accanto al castello (non nel Mondo 7, dove è il boss)
  await page.evaluate(() => window.__tdn.ui.setup(2));
  await page.click('.js-go');
  await tick(page, 500);
  check(await page.evaluate(() => window.__tdn.live().friend), 'il Re amico accanto al castello');
  await answerUntil(page, () => window.__tdn.state().phase === 'march', 8);
  // Palloncino Regalo con il pezzo segreto
  const ansTop = () => page.evaluate(() => Math.round(document.getElementById('answers').getBoundingClientRect().top));
  const top0 = await ansTop();
  await page.evaluate(() => window.__tdn.addEnemy({ gift: true, hp: 4, prize: 'segreto' }));
  let up = false;
  for (let i = 0; i < 150 && !up; i++) { await tick(page, 60); up = await page.evaluate(() => { const g = window.__tdn.state().enemies.find(e => e.gift); return !!g && g.x > 20 && g.y > 20 && g.x < 380; }); }
  check(up, 'Palloncino Regalo in campo');
  if (up) await shot(page, 'phone-regalo');
  let opened = false;
  for (let i = 0; i < 300 && !opened; i++) { await tick(page, 60); opened = !!(await page.evaluate(() => window.__tdn.seen().gift)); }
  check(opened, 'Palloncino Regalo scoppiato e aperto');
  await tick(page, 120);
  if (opened) await shot(page, 'phone-regalo-aperto');
  const sv = await page.evaluate(() => ({ skins: window.__tdn.save().skins.join(), eq: window.__tdn.save().equipped.join(), gifts: window.__tdn.save().totals.gifts, radio: document.getElementById('radio-text').textContent }));
  check(/cannone-arcobaleno/.test(sv.skins) && /cannone-arcobaleno/.test(sv.eq) && sv.gifts === 1, 'pezzo segreto salvato e attivo: ' + sv.skins);
  check(/Cannone arcobaleno/.test(sv.radio), 'la radio annuncia il pezzo segreto');
  const top1 = await ansTop();
  check(top1 === top0, 'i messaggi della radio non spostano i pulsanti risposta (' + top0 + ' → ' + top1 + ')');
  check(await page.evaluate(() => { const r = document.getElementById('radio-text'); return r.scrollHeight <= r.clientHeight + 2 || getComputedStyle(r).webkitLineClamp === '2'; }), 'radio al massimo su due righe');
  check(await answersClear(page), 'risposte libere con il Palloncino Regalo');
  await page.click('.js-pause'); await page.click('#ov-pause .js-quit');
  await page.click('#scr-home .js-garage');
  await tick(page, 150);
  check(await page.locator('#garage .item[data-id="cannone-arcobaleno"]').count() === 1, 'il Cannone arcobaleno compare nel Garage');
  await page.locator('#garage .item[data-id="cannone-arcobaleno"]').scrollIntoViewIfNeeded();
  await shot(page, 'phone-garage-segreto');
  await page.click('#scr-garage .js-back');
  // Mondo 7: niente Re amico (lì è il boss)
  await page.evaluate(() => window.__tdn.ui.setup(7));
  await page.click('.js-go');
  await tick(page, 400);
  check(!(await page.evaluate(() => window.__tdn.live().friend)), 'nel Mondo 7 il Re non è accanto al castello');
  await page.click('.js-pause'); await page.click('#ov-pause .js-quit');
  // Nuova avventura: due tocchi, si riparte dal Mondo 1, il resto resta
  await page.click('.js-play');
  await tick(page, 150);
  check(!(await page.locator('#mondi-restart').isHidden()), 'pulsante "Nuova avventura" nei Mondi');
  const before = await page.evaluate(() => { const s = window.__tdn.save(); return JSON.stringify({ owned: s.owned, skins: s.skins, bolts: s.bolts, medals: s.medals, perks: s.perks, popped: s.totals.popped }); });
  await page.locator('#mondi-restart').scrollIntoViewIfNeeded();
  await page.click('.js-restart-adv');
  await tick(page, 100);
  check(/Sicuro/.test(await page.locator('.js-restart-adv').textContent()) && await page.evaluate(() => window.__tdn.save().unlocked) === 7, 'primo tocco: chiede conferma, niente cambia');
  await shot(page, 'phone-nuova-avventura-conferma');
  await page.click('.js-restart-adv');
  await tick(page, 250);
  const after = await page.evaluate(() => { const s = window.__tdn.save(); return { keep: JSON.stringify({ owned: s.owned, skins: s.skins, bolts: s.bolts, medals: s.medals, perks: s.perks, popped: s.totals.popped }), unlocked: s.unlocked, run: s.run, adv: s.totals.adventures, stored: JSON.parse(localStorage.getItem('torri-dei-numeri-v1')).unlocked }; });
  check(after.unlocked === 1 && after.stored === 1 && after.run === null && after.adv === 1, 'nuova avventura: si riparte dal Mondo 1 (salvato)');
  check(after.keep === before, 'nuova avventura: torri, stili, bulloni, medaglie e statistiche restano');
  check(await page.locator('.mondo-card.locked').count() === 6 && await page.evaluate(() => document.querySelector('.mondo-card').classList.contains('next')), 'mondi di nuovo da sbloccare, il Mondo 1 lampeggia');
  check(await page.locator('#mondi-restart').isHidden(), 'dopo il reset il pulsante sparisce finché non si va avanti');
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, 'phone-nuova-avventura');
  await page.click('#scr-mondi .js-back');
  check(await page.locator('#logo .flag-w').count() === 7, 'il castello della home tiene le bandierine');
  await ctx.close();
}

// ---- salvataggio nell'account claude.ai (capability db, qui finta) ----
console.log('\n== salvataggio nell\'account');
{
  const DOC = 'data/users/u-test/salvataggio';
  // 1) nell'account c'è una partita più recente (altro dispositivo): il gioco la riprende
  const remote = { v: 5, name: 'Filippo', bolts: 77, unlocked: 5, medals: { 1: 3, 2: 2, 3: 1, 4: 1 }, owned: ['cannone', 'catapulta', 'mago'], savedAt: Date.now() };
  const local = JSON.stringify({ v: 5, name: 'Filippo', bolts: 5, unlocked: 1, savedAt: 1000 });
  {
    const { page, ctx } = await newPage(400, 860, { seed: local, fake: { store: { [DOC]: { json: JSON.stringify(remote), savedAt: remote.savedAt, v: 4 } } } });
    await page.waitForFunction(() => window.__tdn.save().unlocked === 5, null, { timeout: 5000 }).catch(() => {});
    const sv = await page.evaluate(() => ({ u: window.__tdn.save().unlocked, b: window.__tdn.save().bolts, ls: JSON.parse(localStorage.getItem('torri-dei-numeri-v1')).unlocked, home: document.querySelector('.js-bolts').textContent, toast: document.getElementById('toast').textContent }));
    check(sv.u === 5 && sv.b === 77 && sv.ls === 5 && sv.home === '77', 'account più recente: i progressi vengono ripresi (' + JSON.stringify(sv) + ')');
    check(/ritrovato/.test(sv.toast), 'avviso "Ho ritrovato i progressi"');
    check(await page.evaluate(() => window.__fakeWrites.length === 0), 'riprendere i progressi non riscrive l\'account');
    await page.click('.js-papa');
    check(/account claude\.ai/.test(await page.locator('#papa').textContent()), 'pagina di papà: "salvati nel tuo account"');
    await shot(page, 'phone-papa-account');
    await ctx.close();
  }
  // 2) il browser è più recente (o l'account è vuoto): la copia sale nell'account, poi solo quando cambia qualcosa
  {
    const seed = JSON.stringify({ v: 5, name: 'Filippo', bolts: 200, unlocked: 3, owned: ['cannone'], savedAt: Date.now() });
    const { page, ctx } = await newPage(400, 860, { seed, fake: {} });
    await page.waitForFunction(() => window.__fakeWrites.length >= 1, null, { timeout: 5000 }).catch(() => {});
    const w1 = await page.evaluate(d => { const w = window.__fakeWrites; const last = w[w.length - 1]; return { n: w.length, path: last && last.path, save: last && JSON.parse(last.d.json) }; }, DOC);
    check(w1.n === 1 && w1.path === DOC && w1.save.bolts === 200 && w1.save.unlocked === 3, 'browser più recente: la copia sale nell\'account (' + w1.n + ' scrittura)');
    await tick(page, 2600);
    check(await page.evaluate(() => window.__fakeWrites.length) === 1, 'nessuna scrittura se non cambia niente');
    // compra la Catapulta: una sola scrittura dopo la pausa, con i dati nuovi
    await page.click('#scr-home .js-garage');
    await page.click('#garage .item[data-id="catapulta"] .btn');
    await tick(page, 2800);
    const w2 = await page.evaluate(() => { const w = window.__fakeWrites; return { n: w.length, save: JSON.parse(w[w.length - 1].d.json) }; });
    check(w2.n === 2 && w2.save.bolts === 140 && w2.save.owned.indexOf('catapulta') >= 0, 'dopo un acquisto l\'account si aggiorna (una scrittura, ' + w2.n + ' in tutto)');
    await ctx.close();
  }
  // 3) chi non può scrivere (o un errore): si gioca lo stesso, salvando solo nel browser
  {
    const { page, ctx } = await newPage(400, 860, { fake: { reject: true } });
    await tick(page, 600);
    await page.click('.js-play');
    await page.click('.mondo-card >> nth=0');
    await page.click('.js-go');
    await tick(page, 300);
    await answerUntil(page, () => window.__tdn.state().phase === 'march', 6);
    check(await page.evaluate(() => window.__tdn.state().towers.length === 3 && JSON.parse(localStorage.getItem('torri-dei-numeri-v1')).totals.right >= 3), 'senza permesso di scrittura nell\'account si gioca e si salva nel browser');
    await ctx.close();
  }
}

// ---- localStorage disabilitato: il gioco funziona lo stesso ----
console.log('\n== localStorage disabilitato');
{
  const { page, ctx } = await newPage(400, 860, { noStorage: true });
  await page.click('.js-play');
  await page.click('.mondo-card >> nth=0');
  await page.click('.js-go');
  await tick(page, 300);
  await answerUntil(page, () => window.__tdn.state().phase === 'march', 6);
  check(await page.evaluate(() => window.__tdn.state().towers.length === 3 && !window.__tdn.storageOK()), 'si gioca anche senza salvataggio');
  await ctx.close();
}

// ---- migrazioni / salvataggi strani ----
console.log('\n== migrazioni');
const scenarios = [
  ['JSON rovinato', '{non è json', s => s.bolts === 0 && s.unlocked === 1 && s.v === 5 && Array.isArray(s.team) && !s.team.length && s.caserma === 'cavalieri'],
  ['save v1.1 senza aspetto della Caserma', JSON.stringify({ v: 2, bolts: 12, owned: ['cannone', 'caserma'], team: ['caserma'] }), s => s.v === 5 && s.caserma === 'cavalieri' && s.owned.join() === 'cannone,caserma' && s.team.join() === 'caserma' && s.bolts === 12],
  ['save v1.2 con il Mondo 6 vinto', JSON.stringify({ v: 3, bolts: 300, unlocked: 6, medals: { 5: 3, 6: 2 }, owned: ['cannone', 'caserma'], caserma: 'astronauti', totals: { popped: 900, bosses: 9 } }), s => s.v === 5 && s.unlocked === 7 && s.medals[6] === 2 && !s.medals[7] && s.totals.megas === 0 && s.totals.popped === 900 && s.caserma === 'astronauti'],
  ['save v1.2 con il Mondo 6 ancora da vincere', JSON.stringify({ v: 3, unlocked: 6, medals: { 5: 1 } }), s => s.v === 5 && s.unlocked === 7 && s.medals[6] === 1 && s.medals[5] === 1],
  ['v1.4: finale aperto, Mondo 6 finito', JSON.stringify({ v: 4, bolts: 321, unlocked: 5, medals: { 1: 3, 2: 2, 5: 1 }, owned: ['cannone', 'tesla'], skins: ['cannone-arcobaleno'], totals: { gifts: 3 } }), s => s.v === 5 && s.unlocked === 7 && s.medals[6] === 1 && s.medals[1] === 3 && !s.medals[7] && s.bolts === 321 && s.owned.join() === 'cannone,tesla' && s.skins[0] === 'cannone-arcobaleno' && s.totals.gifts === 3],
  ['v1.4: oro nel Mondo 6 resta oro', JSON.stringify({ v: 4, unlocked: 7, medals: { 6: 3 } }), s => s.medals[6] === 3 && s.unlocked === 7],
  ['v1.5: Nuova avventura non riapre il finale', JSON.stringify({ v: 5, unlocked: 1, medals: { 6: 2, 7: 1 } }), s => s.unlocked === 1 && s.medals[6] === 2],
  ['finale salvato', JSON.stringify({ v: 4, unlocked: 7, medals: { 7: 3, 8: 2 }, totals: { megas: 2 }, run: { mondo: 7, snap: { wave: 9, hearts: 8, maxHearts: 10, towers: [], energy: 0, superMeter: 0, surplus: 0, nextType: 'cannone', owned: ['cannone'] } } }), s => s.unlocked === 7 && s.medals[7] === 3 && !s.medals[8] && s.totals.megas === 2 && s.run && s.run.mondo === 7],
  ['aspetto della Caserma salvato', JSON.stringify({ v: 3, owned: ['cannone', 'caserma'], caserma: 'astronauti' }), s => s.caserma === 'astronauti'],
  ['aspetto della Caserma sconosciuto', JSON.stringify({ v: 3, owned: ['cannone', 'caserma'], caserma: 'pirati' }), s => s.caserma === 'cavalieri'],
  ['save v1.0 senza squadra', JSON.stringify({ v: 1, bolts: 7, owned: ['cannone', 'catapulta', 'mago'], unlocked: 3, run: { mondo: 2, snap: { wave: 3, hearts: 9, maxHearts: 10, towers: [{ spot: 0, type: 'catapulta', level: 2 }], energy: 0, superMeter: 3, surplus: 0, nextType: 'mago', owned: ['cannone', 'catapulta', 'mago'] } } }), s => s.v === 5 && s.team.length === 0 && s.owned.length === 3 && s.bolts === 7 && s.run && s.run.mondo === 2],
  ['squadra con torre non comprata', JSON.stringify({ v: 2, owned: ['cannone', 'mago'], team: ['tesla', 'mago', 'mago', 'laser'] }), s => s.team.join() === 'mago'],
  ['salvataggio senza versione e parziale', JSON.stringify({ bolts: 42, name: 'Pippo' }), s => s.bolts === 42 && s.name === 'Pippo' && s.owned[0] === 'cannone' && s.settings.tables.length === 9],
  ['tipi sbagliati', JSON.stringify({ v: 1, bolts: 'tanti', unlocked: 99, owned: ['laser', 'mago'], settings: { tables: [1, 7, 'x'] }, medals: { 1: 5, 2: 2 } }), s => s.bolts === 0 && s.unlocked === 7 && s.owned.join() === 'cannone,mago' && s.settings.tables.join() === '7' && !s.medals[1] && s.medals[2] === 2],
  ['partita salvata di un mondo bloccato', JSON.stringify({ v: 1, unlocked: 1, run: { mondo: 4, snap: { towers: [] } } }), s => s.run === null],
  ['stile attivo non comprato', JSON.stringify({ v: 1, skins: ['occhiali'], equipped: ['occhiali', 'cannone-oro'] }), s => s.equipped.join() === 'occhiali']
];
for (const [name, seed, ok] of scenarios) {
  const { page, ctx } = await newPage(400, 800, { seed });
  const s = await page.evaluate(() => window.__tdn.save());
  check(ok(s), 'migrazione: ' + name);
  await ctx.close();
}
// salvataggio v1.0: la partita salvata riprende e il setup propone tutte le torri possedute
{
  const seed = scenarios.find(x => x[0] === 'save v1.0 senza squadra')[1];
  const { page, ctx } = await newPage(400, 860, { seed });
  await page.click('.js-continue');
  await tick(page, 400);
  const st = await page.evaluate(() => ({ m: window.__tdn.state().mondo, w: window.__tdn.state().wave, own: window.__tdn.state().owned.join(), ph: window.__tdn.state().phase }));
  check(st.m === 2 && st.w === 4 && st.own === 'cannone,catapulta,mago' && st.ph === 'build', 'v1.0: Continua riprende la partita (' + JSON.stringify(st) + ')');
  await page.click('.js-pause'); await page.click('#ov-pause .js-quit');
  await page.evaluate(() => window.__tdn.ui.setup(1));
  check(await page.locator('#setup-team .team-item.on').count() === 3, 'v1.0: squadra = torri possedute');
  await ctx.close();
}

// ---- reduced motion ----
console.log('\n== prefers-reduced-motion');
{
  const seed = JSON.stringify({ v: 5, owned: ['cannone', 'caserma'], team: ['cannone', 'caserma'], caserma: 'cavalieri' });
  const { page, ctx } = await newPage(400, 860, { reduced: true, seed });
  await page.click('.js-play');
  await page.click('.mondo-card >> nth=0');
  await page.click('.js-go');
  await tick(page, 300);
  await answerUntil(page, () => window.__tdn.state().phase === 'march', 6);
  await tick(page, 4000);
  check(await page.evaluate(() => window.__tdn.live().parts === 0), 'niente coriandoli con movimento ridotto');
  const still = await page.evaluate(() => ({ n: document.querySelectorAll('#map .unit').length, moved: document.querySelectorAll('#map .unit .u-l1[transform], #map .unit .u-l2[transform], #map .unit .u-up[transform]').length }));
  check(still.n >= 2 && still.moved === 0, 'soldatini fermi (niente passo né respiro) con movimento ridotto');
  await ctx.close();
}

await browser.close();
if (errors.length) { fails++; console.log('\nErrori nella pagina:\n - ' + errors.join('\n - ')); }
if (fails) { console.log(`\n${fails} controlli falliti`); process.exit(1); }
console.log('\nplay OK — screenshot in tests/screens/');
