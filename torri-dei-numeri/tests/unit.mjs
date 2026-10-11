// Test veloci senza browser: geometria mappe, generatori di domande, regole base.
import { loadPure } from './load.mjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const { Rules, Questions } = loadPure();
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('  ✗ ' + msg); } };

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// 1. mappe
try { execFileSync('node', [join(here, 'maps.mjs')], { stdio: 'pipe' }); console.log('✓ mappe'); }
catch (e) { fails++; console.log('✗ mappe\n' + e.stdout); }

// 2. domande: struttura, opzioni uniche, niente numeri strani
const EXPECT_OPTS = { 1: [4], 2: [3], 3: [3, 4], 4: [3, 4], 5: [3, 4], 6: [4] };
for (let m = 1; m <= 6; m++) {
  const R = rng(77 + m);
  let checked = 0;
  for (let i = 0; i < 3000; i++) {
    const q = Questions.make(m, R, { tables: m === 1 ? [[2, 3, 4, 5, 6, 7, 8, 9, 10], [7], [3, 9]][i % 3] : null, name: 'Filippo' });
    const labels = q.options.map(o => o.label);
    const where = `mondo ${m} «${q.text}» [${labels.join(' | ')}]`;
    ok(EXPECT_OPTS[m].indexOf(q.options.length) >= 0, 'numero opzioni ' + q.options.length + ' ' + where);
    ok(new Set(labels).size === labels.length, 'opzioni doppie ' + where);
    ok(q.answer >= 0 && q.answer < q.options.length, 'indice risposta ' + where);
    ok(!/undefined|NaN|null|Infinity|-\d/.test(q.text + labels.join() + q.hint), 'testo strano ' + where);
    ok(typeof q.key === 'string' && q.key.length > 2, 'chiave ' + where);
    ok(Questions.TOPICS.length === 6, 'topics');
    // verifica la matematica dove possibile
    let mm;
    if ((mm = /^(\d+) × (\d+) = \?$/.exec(q.text))) ok(+labels[q.answer].replace(/\./g, '') === mm[1] * mm[2], 'tabellina sbagliata ' + where);
    if ((mm = /^(\d+) × \? = (\d+)$/.exec(q.text))) ok(mm[1] * labels[q.answer] === +mm[2], 'fattore sbagliato ' + where);
    if ((mm = /^Quanto fa ([\d.]+) × ([\d.]+)\?$/.exec(q.text))) ok(+labels[q.answer].replace(/\./g, '') === mm[1].replace(/\./g, '') * mm[2].replace(/\./g, ''), 'moltiplicazione sbagliata ' + where);
    if ((mm = /^Quanto fa (\d+)\/(\d+) di (\d+)\?$/.exec(q.text))) ok(+labels[q.answer] === mm[3] / mm[2] * mm[1], 'frazione di sbagliata ' + where);
    if (m === 1 && i % 3 === 1) ok(q.table === 7, 'tabellina non scelta ' + where);
    for (const o of q.options) if (o.frac) ok(o.frac[0] > 0 && o.frac[1] >= 1 && o.frac[0] < 100, 'frazione strana ' + where);
    for (const o of q.options) if (o.pic) ok(o.pic.shaded > 0 && o.pic.shaded < o.pic.parts, 'disegno strano ' + where);
    checked++;
  }
  console.log(`✓ domande mondo ${m} (${checked})`);
}

// 3. regole: costruzione, potenziamento, riprova ripristina le torri
{
  const s = Rules.newRun(1, {});
  Rules.beginWave(s, []);
  ok(s.phase === 'build' && s.spotsOpen === Rules.C.SPOTS_OPEN[0], 'inizio ondata');
  const ev = [];
  for (let i = 0; i < Rules.C.BUILD_ANSWERS[0]; i++) Rules.answer(s, true, ev);
  ok(s.towers.length === 3, 'tre torri dopo tre risposte: ' + s.towers.length);
  ok(s.phase === 'march', 'parte la marcia');
  ok(Rules.answer(s, false, ev) === null && s.towers.length === 3, 'risposta sbagliata non toglie niente');
  const t0 = JSON.stringify(s.snap.towers);
  for (let i = 0; i < 6; i++) Rules.answer(s, true, ev);
  ok(s.towers.length === 4 && s.towers.some(t => t.level > 1), 'quarta torre e un potenziamento');
  s.hearts = 0; s.phase = 'over';
  Rules.retryWave(s, []);
  ok(JSON.stringify(s.towers.map(t => ({ spot: t.spot, type: t.type, level: t.level }))) === t0, 'riprova ripristina le torri');
  ok(s.hearts >= Rules.C.RETRY_MIN_HEARTS && s.wave === 1 && s.phase === 'build', 'riprova: cuori e ondata');
}
{
  // surplus: con tutto al massimo arrivano bulloni e bombardamento
  const s = Rules.newRun(1, {});
  Rules.beginWave(s, []);
  s.spotsOpen = 8;
  for (const i of Rules.getMap(1).order) s.towers.push({ spot: i, type: 'cannone', level: 3, cd: 0, ang: 0 });
  Rules.startMarch(s, []);
  for (let k = 0; k < 40; k++) Rules.step(s, 1 / 30, []);
  const ev = [];
  for (let i = 0; i < Rules.C.BOMB_EVERY; i++) Rules.answer(s, true, ev);
  ok(ev.filter(e => e.type === 'bonus').length === Rules.C.BOMB_EVERY, 'bonus surplus');
  ok(ev.some(e => e.type === 'bomb'), 'bombardamento al quinto surplus');
}
{
  // resume da salvataggio
  const s = Rules.newRun(2, { owned: ['cannone', 'catapulta'] });
  Rules.beginWave(s, []);
  for (let i = 0; i < 3; i++) Rules.answer(s, true, []);
  while (s.phase === 'march') Rules.step(s, 1 / 30, []);
  Rules.beginWave(s, []);
  const r = Rules.resumeRun(2, JSON.parse(JSON.stringify(s.snap)), { owned: ['cannone', 'catapulta'] });
  ok(r.wave === 2 && r.towers.length === 3 && r.phase === 'build', 'ripresa partita salvata');
  ok(r.towers.some(t => t.type === 'catapulta'), 'tipi torre alternati');
}

if (fails) { console.log(`\n${fails} test falliti`); process.exit(1); }
console.log('\nunit OK');
