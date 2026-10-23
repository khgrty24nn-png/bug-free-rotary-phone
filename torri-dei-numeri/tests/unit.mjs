// Test veloci senza browser: geometria mappe, generatori di domande, regole base.
import { loadPure } from './load.mjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';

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
const EXPECT_OPTS = { 1: [4], 2: [3], 3: [3, 4], 4: [3, 4], 5: [3, 4], 6: [4], 7: [3, 4] };
for (let m = 1; m <= 7; m++) {
  const R = rng(77 + m);
  let checked = 0;
  for (let i = 0; i < 3000; i++) {
    const q = Questions.make(m, R, { tables: m === 1 || m === 7 ? [[2, 3, 4, 5, 6, 7, 8, 9, 10], [7], [3, 9]][i % 3] : null, name: 'Filippo' });
    const labels = q.options.map(o => o.label);
    const where = `mondo ${m} «${q.text}» [${labels.join(' | ')}]`;
    ok(EXPECT_OPTS[m].indexOf(q.options.length) >= 0, 'numero opzioni ' + q.options.length + ' ' + where);
    ok(new Set(labels).size === labels.length, 'opzioni doppie ' + where);
    ok(q.answer >= 0 && q.answer < q.options.length, 'indice risposta ' + where);
    ok(!/undefined|NaN|null|Infinity|-\d/.test(q.text + labels.join() + q.hint), 'testo strano ' + where);
    ok(typeof q.key === 'string' && q.key.length > 2, 'chiave ' + where);
    ok(Questions.TOPICS.length === 7, 'topics');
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

// 4. torri nuove, Zeppelin, squadra (batch A)
const C = Rules.C;
// stato pronto per la marcia con le torri date (spot, type, level) e nessuno in coda
function arena(mondo, towers) {
  const s = Rules.newRun(mondo, { owned: C.TOWER_ORDER });
  Rules.beginWave(s, []);
  s.queue = []; s.phase = 'march'; s.spotsOpen = 8;
  for (const [spot, type, level] of towers) s.towers.push({ spot, type, level: level || 1, cd: 0, ang: 0 });
  return s;
}
function put(s, d, extra) {
  const mp = Rules.getMap(s.mondo), p = Rules.posAt(mp.path, d);
  const e = Object.assign({ id: s.nextId++, hp: 50, maxHp: 50, d, x: p.x, y: p.y, ang: p.ang, speed: 0, boss: false, pending: 0, alive: true }, extra || {});
  s.enemies.push(e);
  return e;
}
// primo punto del percorso (passo 1) entro il raggio r dalla piazzola
function firstInRange(mondo, spot, r) {
  const mp = Rules.getMap(mondo), sp = mp.spots[spot];
  for (let d = 0; d < mp.path.total; d += 1) { const p = Rules.posAt(mp.path, d); if (Math.hypot(p.x - sp.x, p.y - sp.y) <= r && p.x > 0 && p.y > 0) return d; }
  return -1;
}
{
  // Tesla: al massimo 5 nemici diversi, ognuno entro la distanza di salto dal precedente
  const spot = Rules.getMap(1).order[0];
  const L = C.TOWERS.tesla.levels[0];
  const s = arena(1, [[spot, 'tesla', 1]]);
  const d0 = firstInRange(1, spot, L.range - 5);
  for (let k = 0; k < 8; k++) put(s, d0 + 20 + k * 14);
  const ev = [];
  Rules.step(s, 1e-4, ev);
  const ch = ev.filter(e => e.type === 'chain');
  ok(ch.length === 1, 'tesla spara un fulmine: ' + ch.length);
  ok(ch[0] && ch[0].ids.length === C.CHAIN_MAX && new Set(ch[0].ids).size === C.CHAIN_MAX, 'tesla colpisce 5 nemici diversi');
  ok(ch[0] && ch[0].pts.every((p, i) => !i || Math.hypot(p[0] - ch[0].pts[i - 1][0], p[1] - ch[0].pts[i - 1][1]) <= L.chain + 0.5), 'salti entro la distanza');
  ok(s.enemies.filter(e => e.hp < 50).length === C.CHAIN_MAX, 'danno solo ai 5 colpiti');
  // nemici troppo lontani tra loro: il fulmine non salta
  const s2 = arena(1, [[spot, 'tesla', 1]]);
  put(s2, d0 + 20); put(s2, d0 + 20 + L.chain + 25);
  const ev2 = [];
  Rules.step(s2, 1e-4, ev2);
  const c2 = ev2.find(e => e.type === 'chain');
  ok(c2 && c2.ids.length === 1, 'tesla: niente salto oltre la distanza (' + (c2 && c2.ids.length) + ')');
}
{
  // Lanciafiamme: brucia solo chi è nel cono
  const L = C.TOWERS.fiamma.levels[0], sp = { x: 0, y: 0 };
  const at = (x, y, extra) => Object.assign({ x, y, boss: false }, extra || {});
  ok(Rules.inCone(sp, 0, L, at(40, 0)), 'cono: davanti');
  ok(Rules.inCone(sp, 0, L, at(40, 20)), 'cono: davanti di lato');
  ok(!Rules.inCone(sp, 0, L, at(40, 40)), 'cono: fuori angolo');
  ok(!Rules.inCone(sp, 0, L, at(-40, 0)), 'cono: dietro');
  ok(!Rules.inCone(sp, 0, L, at(L.range + 10, 0)), 'cono: troppo lontano');
  ok(Rules.inCone(sp, Math.PI / 2, L, at(0, 50)), 'cono: ruota con la mira');
  // nel gioco: un nemico davanti viene bruciato, uno dall'altra parte della torre no
  const mondo = 1, spot = Rules.getMap(mondo).order[0];
  const s = arena(mondo, [[spot, 'fiamma', 1]]);
  const d0 = firstInRange(mondo, spot, L.range - 4);
  const front = put(s, d0 + 6);
  const mp = Rules.getMap(mondo), p = mp.spots[spot];
  const back = put(s, d0 + 6); back.x = p.x - (front.x - p.x); back.y = p.y - (front.y - p.y); back.d = 0;
  const ev = [];
  Rules.step(s, 1e-4, ev);
  const fl = ev.filter(e => e.type === 'flame');
  ok(fl.length === 1 && fl[0].n === 1, 'fiamma: un colpo, un nemico nel cono');
  ok(front.hp < 50 && back.hp === 50, 'fiamma: brucia davanti, non dietro');
  ok(ev.some(e => e.type === 'hurt' && e.burn), 'fiamma: evento bruciatura');
}
{
  // Zeppelin: quando scoppia libera i figli al posto giusto; se entra costa 2 cuori
  const s = arena(2, []);
  const z = put(s, 200, { zep: true, hp: 1, maxHp: 2, kids: 5, kidHp: 3 });
  s.superMeter = C.SUPER_MAX;
  const ev = [];
  ok(Rules.useSuper(s, ev), 'super usato sullo zeppelin');
  const kids = s.enemies.filter(e => e.kid);
  ok(!z.alive && kids.length === 5, 'zeppelin scoppiato: 5 figli (' + kids.length + ')');
  ok(kids.every((e, k) => Math.abs(e.d - (200 - k * C.ZEP_KID_GAP)) < 1e-6 && e.hp === 3 && !e.zep), 'figli indietro lungo il percorso, vita giusta');
  const pk = Rules.posAt(Rules.getMap(2).path, 200 - 2 * C.ZEP_KID_GAP);
  ok(Math.hypot(kids[2].x - pk.x, kids[2].y - pk.y) < 1e-6, 'figli sul percorso');
  ok(ev.filter(e => e.type === 'spawn' && e.kid).length === 5 && ev.some(e => e.type === 'pop' && e.zep), 'eventi pop e spawn dei figli');
  // i figli non contano per MAX_LIVE
  const s2 = arena(2, []);
  for (let i = 0; i < C.MAX_LIVE; i++) put(s2, 10 + i);
  put(s2, 300, { zep: true, hp: 1, maxHp: 2, kids: 6, kidHp: 3 });
  s2.superMeter = C.SUPER_MAX; Rules.useSuper(s2, []);
  ok(s2.enemies.filter(e => e.kid).length === 6, 'figli oltre il limite MAX_LIVE');
  // leak
  const s3 = arena(2, []);
  const h0 = s3.hearts;
  put(s3, Rules.getMap(2).path.total - 0.01, { zep: true, speed: 30, kids: 5, kidHp: 3 });
  const ev3 = [];
  Rules.step(s3, 0.05, ev3);
  ok(s3.hearts === h0 - C.ZEP_LEAK && C.ZEP_LEAK === 2, 'zeppelin nel castello: −2 cuori');
  ok(ev3.some(e => e.type === 'leak' && e.zep && e.cost === 2), 'evento leak zeppelin');
  // ondate: mai nelle prime tre, nel Mondo 1 solo 8 (uno) e 9 (due)
  for (let m = 1; m <= 7; m++) for (let w = 1; w <= 3; w++) ok(!Rules.waveSpec(m, w).enemies.some(e => e.zep), `niente zeppelin mondo ${m} ondata ${w}`);
  const m1 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(w => Rules.waveSpec(1, w).enemies.filter(e => e.zep).length);
  ok(m1.join() === '0,0,0,0,0,0,0,1,2,0', 'zeppelin nel mondo 1: ' + m1.join());
  ok(Rules.waveSpec(6, 9).enemies.filter(e => e.zep).length >= 2, 'più zeppelin nei mondi avanti');
  const ws = Rules.waveSpec(4, 8).enemies;
  ok(ws.every((e, i) => !i || e.at >= ws[i - 1].at), 'coda ordinata per tempo');
}
{
  // squadra: la rotazione usa solo le torri scelte
  const s = Rules.newRun(1, { owned: ['tesla', 'mago'] });
  ok(s.owned.join() === 'mago,tesla' && s.nextType === 'mago', 'squadra senza cannone: ' + s.owned.join());
  Rules.beginWave(s, []);
  for (let i = 0; i < 3; i++) Rules.answer(s, true, []);
  ok(s.towers.map(t => t.type).join() === 'mago,tesla,mago', 'rotazione nella squadra: ' + s.towers.map(t => t.type).join());
  const s2 = Rules.newRun(1, { owned: C.TOWER_ORDER });
  ok(s2.owned.length === C.TEAM_MAX, 'squadra al massimo ' + C.TEAM_MAX);
  const s3 = Rules.newRun(1, {});
  ok(s3.owned.join() === 'cannone', 'senza squadra: solo cannone');
  // la squadra resta dopo Riprova
  s.hearts = 0; s.phase = 'over'; Rules.retryWave(s, []);
  ok(s.owned.join() === 'mago,tesla', 'riprova: stessa squadra');
}

// arena che non finisce da sola: un nemico in coda molto più avanti nel tempo
function arenaU(mondo, towers) { const s = arena(mondo, towers); s.queue = [{ at: 1e9, hp: 1, boss: false }]; return s; }
// 5. Caserma: rally, soldatini, portata di cavalieri e astronauti (batch B)
{
  const K = C.TOWERS.caserma;
  // rally: sul percorso, dentro il raggio, il punto più avanti (passo 2) — per ogni mappa, piazzola e livello
  let bad = 0;
  for (let m = 1; m <= 7; m++) {
    const mp = Rules.getMap(m);
    for (const sp of mp.spots) for (const L of K.levels) {
      const rp = Rules.rallyPoint(mp, sp.i, L.range);
      if (Rules.distToPath(mp.path, rp.x, rp.y) > 0.01) { bad++; console.log('  rally fuori dal percorso', m, sp.i); }
      if (Math.hypot(rp.x - sp.x, rp.y - sp.y) > L.range + 1e-6) { bad++; console.log('  rally fuori raggio', m, sp.i, L.range); }
      for (let d = rp.d + 2; d <= mp.path.total; d += 2) {
        const p = Rules.posAt(mp.path, d);
        if (p.x >= 8 && p.x <= 392 && p.y >= 8 && p.y <= 292 && Math.hypot(p.x - sp.x, p.y - sp.y) <= L.range) { bad++; console.log('  rally non è il più avanti', m, sp.i, d); break; }
      }
    }
  }
  ok(!bad, 'rally sul percorso, nel raggio, più avanti possibile');
}
{
  // i soldatini escono dalla porta e raggiungono il loro posto attorno al rally; mai sovrapposti
  const K = C.TOWERS.caserma, spot = Rules.getMap(1).order[0];
  const s = arenaU(1, [[spot, 'caserma', 1]]);
  const ev = [];
  Rules.step(s, 1e-4, ev);
  const t = s.towers[0], sp = Rules.getMap(1).spots[spot];
  ok(t.units.length === 2 && ev.filter(e => e.type === 'unitOut').length === 2, 'livello 1: 2 soldatini');
  ok(t.units.every(u => Math.hypot(u.x - sp.x, u.y - sp.y - C.UNIT_DOOR) < 1), 'escono dalla porta');
  for (let k = 0; k < 6 * 60; k++) Rules.step(s, 1 / 60, []);
  const rp = Rules.rallyPoint(Rules.getMap(1), spot, K.levels[0].range);
  ok(t.units.every(u => { const sl = Rules.unitSlot(rp, u.i); return Math.hypot(u.x - sl.x, u.y - sl.y) < 1e-6 && !u.walk; }), 'arrivati al proprio posto');
  ok(t.units.every(u => Math.hypot(u.x - rp.x, u.y - rp.y) <= 12), 'vicini al rally');
  ok(Math.hypot(t.units[0].x - t.units[1].x, t.units[0].y - t.units[1].y) >= 10, 'non sovrapposti');
  // potenziamento: un soldatino nuovo esce dalla porta; al livello 3 restano 3
  t.level = 2;
  const ev2 = [];
  Rules.step(s, 1e-4, ev2);
  ok(t.units.length === 3 && ev2.some(e => e.type === 'unitOut' && e.i === 2), 'livello 2: arriva il terzo');
  ok(Math.hypot(t.units[2].x - sp.x, t.units[2].y - sp.y - C.UNIT_DOOR) < 1, 'il nuovo esce dalla porta');
  t.level = 3; Rules.step(s, 1e-4, []);
  ok(t.units.length === 3, 'livello 3: sempre 3 (più forti e veloci)');
  ok(K.levels[2].dmg > K.levels[1].dmg && K.levels[2].walk > K.levels[1].walk && K.levels[2].rate > K.levels[1].rate, 'livello 3 più forte e veloce');
  // in preparazione camminano (advance) ma non attaccano
  const s2 = arenaU(1, [[spot, 'caserma', 1]]);
  s2.phase = 'build';
  Rules.advance(s2, 0.25, []);
  ok(s2.towers[0].units.length === 2 && s2.towers[0].units[0].y !== sp.y + C.UNIT_DOOR, 'camminano anche in preparazione');
}
// arena con la Caserma e i soldatini già al loro posto
function barracks(look, level) {
  const spot = Rules.getMap(1).order[0];
  const s = arenaU(1, [[spot, 'caserma', level || 1]]);
  s.look = look;
  for (let k = 0; k < 8 * 60; k++) Rules.step(s, 1 / 60, []);
  return s;
}
// un nemico fermo sul percorso, a distanza r dal soldatino 0 (cercando all'indietro dal rally)
function nearUnit(s, r) {
  const t = s.towers[0], u = t.units[0];
  const mp = Rules.getMap(1), rp = Rules.rallyPoint(mp, t.spot, C.TOWERS.caserma.levels[t.level - 1].range);
  let d = rp.d;
  while (d > 0) { const p = Rules.posAt(mp.path, d); if (Math.hypot(p.x - u.x, p.y - u.y) >= r) break; d -= 0.02; }
  const e = put(s, d, { hp: 50, maxHp: 50 });
  // gli altri soldatini fuori gioco, per misurare solo il primo
  for (const o of t.units) if (o !== u) o.cd = 1e9;
  return e;
}
for (const look of ['cavalieri', 'astronauti']) {
  const R = C.LOOKS[look].reach;
  // fuori portata: nessun colpo
  const s1 = barracks(look); const far = nearUnit(s1, R + 4);
  const ev1 = []; Rules.step(s1, 1e-4, ev1);
  ok(!ev1.some(e => e.type === 'strike') && far.hp === 50, look + ': niente colpi fuori portata');
  // dentro: colpisce, con il danno del suo aspetto
  const s2 = barracks(look); const near = nearUnit(s2, R - 2);
  const ev2 = []; Rules.step(s2, 1e-4, ev2);
  const st = ev2.filter(e => e.type === 'strike');
  ok(st.length === 1 && st[0].look === look && st[0].id === near.id, look + ': colpisce a portata');
  ok(Math.abs(near.hp - (50 - C.TOWERS.caserma.levels[0].dmg * C.LOOKS[look].dmg)) < 1e-9, look + ': danno giusto');
}
ok(C.LOOKS.cavalieri.reach < C.LOOKS.astronauti.reach && C.LOOKS.cavalieri.dmg > C.LOOKS.astronauti.dmg, 'cavalieri: corti e forti; astronauti: lunghi e più deboli');
{
  // a metà strada tra le due portate: l'astronauta colpisce, il cavaliere no
  const mid = (C.LOOKS.cavalieri.reach + C.LOOKS.astronauti.reach) / 2;
  const a = barracks('astronauti'); nearUnit(a, mid); const ea = []; Rules.step(a, 1e-4, ea);
  const k = barracks('cavalieri'); nearUnit(k, mid); const ek = []; Rules.step(k, 1e-4, ek);
  ok(ea.some(e => e.type === 'strike') && !ek.some(e => e.type === 'strike'), 'astronauti arrivano più lontano dei cavalieri');
}
{
  // i soldatini non spariscono mai: un'ondata vera con fughe e scoppi, Riprova compresa
  const spot = Rules.getMap(6).order[0];
  const s = Rules.newRun(6, { owned: ['caserma'], look: 'cavalieri' });
  Rules.beginWave(s, []);
  while (s.phase === 'build') Rules.answer(s, true, []);
  let minUnits = Infinity, bounced = false;
  for (let k = 0; k < 120 * 30 && s.phase === 'march'; k++) {
    Rules.step(s, 1 / 30, []);
    for (const t of s.towers) { minUnits = Math.min(minUnits, t.units ? t.units.length : 0); if (t.units && t.units.some(u => u.bump > 0)) bounced = true; }
  }
  ok(s.towers.length >= 3 && s.towers.every(t => t.units.length === C.TOWERS.caserma.levels[t.level - 1].units), 'tutti i soldatini ancora lì');
  ok(minUnits >= 2, 'mai meno di 2 soldatini per caserma: ' + minUnits);
  ok(bounced, 'i palloncini che passano li fanno solo saltellare');
  ok(s.look === 'cavalieri' && Rules.newRun(1, { look: 'boh' }).look === 'cavalieri' && Rules.newRun(1, { look: 'astronauti' }).look === 'astronauti', 'aspetto valido');
  s.hearts = 0; s.phase = 'over'; Rules.retryWave(s, []);
  Rules.advance(s, 0.2, []);
  ok(s.look === 'cavalieri' && s.towers.every(t => t.units && t.units.length === C.TOWERS.caserma.levels[t.level - 1].units), 'riprova: i soldatini escono di nuovo');
  ok(JSON.stringify(Rules.persistentPart(s).towers).indexOf('units') < 0, 'i soldatini non finiscono nel salvataggio');
  void spot;
}

// 6. disegni delle frazioni: mai misure negative (una tavoletta da 13 pezzi dava width="-2.3" e un errore in console)
{
  const Art = new Function(readFileSync(join(here, '..', 'src', '50-sprites.js'), 'utf8') + '; return Art;')();
  let bad = 0;
  for (const shape of ['pizza', 'bar', 'choco']) for (let parts = 2; parts <= 16; parts++) for (let sh = 1; sh < parts; sh++)
    if (/(width|height|r)="-/.test(Art.pic({ shape, parts, shaded: sh }))) bad++;
  const R = rng(555);
  for (let i = 0; i < 3000; i++) {
    const q = Questions.make(5, R, {});
    for (const pic of [q.visual && q.visual.pic].concat(q.options.map(o => o.pic)).filter(Boolean)) if (/(width|height|r)="-/.test(Art.pic(pic))) bad++;
  }
  ok(!bad, 'disegni delle frazioni senza misure negative: ' + bad);
}

// 7. Mondo 7: domande di tutti gli argomenti, mai tre uguali di fila (batch C)
{
  const R = rng(4077);
  const topics = [], count = {};
  let triple = 0, double = 0, tables = true, keys = true;
  for (let i = 0; i < 600; i++) {
    const q = Questions.make(7, R, { tables: [6, 7, 8], name: 'Filippo', topics: topics.slice(-8) });
    topics.push(q.topic);
    count[q.topic] = (count[q.topic] || 0) + 1;
    const n = topics.length;
    if (n >= 3 && topics[n - 1] === topics[n - 2] && topics[n - 2] === topics[n - 3]) triple++;
    if (n >= 2 && topics[n - 1] === topics[n - 2]) double++;
    if (q.topic === 'tabelline' && [6, 7, 8].indexOf(q.table) < 0) tables = false;
    if (q.mondo !== 7 || Questions.MIX_KEYS.indexOf(q.topic) < 0) keys = false;
  }
  ok(Questions.MIX_KEYS.every(k => count[k] >= 60), 'mondo 7: tutti e 6 gli argomenti (' + JSON.stringify(count) + ')');
  ok(!triple && !double, 'mondo 7: mai lo stesso argomento di fila (' + triple + ' tris, ' + double + ' doppi)');
  ok(tables, 'mondo 7: tabelline scelte da papà');
  ok(keys, 'mondo 7: ogni domanda tiene il suo argomento (statistiche di papà)');
  // il ripasso delle tabelline difficili passa solo alle tabelline
  const Rf = rng(9);
  let forced = 0, bad = 0;
  for (let i = 0; i < 300; i++) { const q = Questions.make(7, Rf, { tables: [6, 7, 8], force: [7, 8] }); if (q.topic === 'tabelline') { if (q.key === 't:7x8') forced++; else bad++; } }
  ok(forced > 0 && !bad, 'mondo 7: le tabelline sbagliate tornano (' + forced + ')');
}
// 8. Mega-Boss del Mondo 7
{
  ok(Rules.isMegaWave(7, 10) && !Rules.isMegaWave(6, 10) && !Rules.isMegaWave(7, 5), 'mega-boss solo all\'ondata 10 del mondo 7');
  const w10 = Rules.waveSpec(7, 10).enemies;
  ok(w10.filter(e => e.mega).length === 1 && w10.filter(e => e.boss).length === 1, 'ondata 10: un solo Re dei Mostriciattoli');
  ok(Rules.waveSpec(7, 5).enemies.some(e => e.boss && !e.mega), 'mondo 7 ondata 5: boss normale');
  ok(Rules.waveSpec(7, 8).enemies.some(e => e.zep), 'mondo 7: ci sono gli Zeppelin');
  const mq = w10.find(e => e.mega), boss5 = Rules.waveSpec(7, 5).enemies.find(e => e.boss);
  ok(mq.hp === Math.round(Math.round(C.BOSS_HP[10] * C.MONDI[6].boss) * C.MEGA_HP_MUL) && mq.hp > 3 * boss5.hp, 'il Re ha più vita dei boss del suo mondo (' + mq.hp + ')');
  // fasi: a 66% e a 33% libera gli Zeppelin, una volta sola per soglia, anche con tanti colpi piccoli
  const s = arena(7, []);
  s.queue = [{ at: 1e9, hp: 1, boss: false }];
  const mp = Rules.getMap(7), d = 300, p = Rules.posAt(mp.path, d);
  const m = { id: s.nextId++, hp: 300, maxHp: 300, d, x: p.x, y: p.y, ang: p.ang, speed: 0, boss: true, mega: true, phase: 0, zepSpec: mq.zep, pending: 0, alive: true };
  s.enemies.push(m);
  const ev = [];
  s.superMeter = 0;
  const hit = n => { for (let k = 0; k < n; k++) { s.superMeter = C.SUPER_MAX; Rules.useSuper(s, ev); } };
  // un colpo da 12% alla volta (Super sul boss): 300 → sotto 198 dopo 3, sotto 99 dopo 6
  hit(2);
  ok(!ev.some(e => e.type === 'megaPhase'), 'nessuna fase sopra il 66%');
  hit(1);
  const ph1 = ev.filter(e => e.type === 'megaPhase');
  ok(ph1.length === 1 && ph1[0].phase === 1, 'prima fase sotto il 66%');
  ok(s.enemies.filter(e => e.zep).length === C.MEGA_ZEPS, 'escono ' + C.MEGA_ZEPS + ' Zeppelin');
  ok(s.enemies.filter(e => e.zep).every(e => e.d <= 0 && e.kids > 0), 'gli Zeppelin escono dalla grotta');
  hit(2);
  ok(ev.filter(e => e.type === 'megaPhase').length === 1, 'nessuna fase doppia');
  hit(1);
  ok(ev.filter(e => e.type === 'megaPhase').length === 2 && ev.filter(e => e.type === 'spawn' && e.megaKid).length === 2 * C.MEGA_ZEPS, 'seconda fase sotto il 33%');
  hit(10);
  ok(ev.filter(e => e.type === 'megaPhase').length === 2 && ev.filter(e => e.type === 'spawn' && e.megaKid).length === 2 * C.MEGA_ZEPS, 'solo due fasi in tutto');
  m.hp = 1; s.superMeter = C.SUPER_MAX; Rules.useSuper(s, ev);
  const pop = ev.find(e => e.type === 'pop' && e.mega);
  ok(pop && pop.bolts === C.BOLTS.mega && !m.alive && s.megaBeaten, 'Re scoppiato: bulloni speciali, partita segnata');
  // se entra nel castello costa 5 cuori, non tutti
  const s3 = arena(7, []);
  s3.queue = [{ at: 1e9, hp: 1, boss: false }];
  const pe = Rules.posAt(mp.path, mp.path.total - 0.01);
  s3.enemies.push({ id: s3.nextId++, hp: 500, maxHp: 500, d: mp.path.total - 0.01, x: pe.x, y: pe.y, ang: 0, speed: 30, boss: true, mega: true, phase: 0, zepSpec: mq.zep, pending: 0, alive: true });
  const ev3 = []; const h0 = s3.hearts;
  Rules.step(s3, 0.05, ev3);
  ok(C.MEGA_LEAK === 5 && s3.hearts === h0 - 5 && ev3.some(e => e.type === 'leak' && e.mega && e.cost === 5), 'Re nel castello: −5 cuori');
  ok(s3.phase !== 'over', 'mai una partita persa di colpo');
  // la vera ondata: il Re nasce dalla coda con la sua velocità lenta
  const s4 = Rules.newRun(7, { owned: ['cannone'] });
  for (let w = 0; w < 9; w++) Rules.beginWave(s4, []);
  Rules.beginWave(s4, []);
  ok(s4.wave === 10 && s4.waveMega, 'ondata del Re segnata');
  Rules.startMarch(s4, []);
  for (let k = 0; k < 30 * 30 && !s4.enemies.some(e => e.mega); k++) Rules.step(s4, 1 / 30, []);
  const me = s4.enemies.find(e => e.mega);
  ok(me && Math.abs(me.speed - C.ENEMY_SPEED * C.MEGA_SPEED_MUL) < 1e-9 && Rules.bulk(me) === C.MEGA_BULK, 'Re lento e grosso');
}

// 9. Palloncino Regalo (v1.4)
{
  let perWave = true, perWorld = [];
  for (let m = 1; m <= 7; m++) {
    let n = 0;
    for (let w = 1; w <= 10; w++) {
      const g = Rules.waveSpec(m, w).enemies.filter(e => e.gift).length;
      if (g > 1 || (g && (w === 1 || Rules.isBossWave(w)))) perWave = false;
      if (g !== (Rules.isGiftWave(m, w) ? 1 : 0)) perWave = false;
      n += g;
    }
    perWorld.push(n);
  }
  ok(perWave && perWorld.every(n => n >= 2 && n <= 3), 'regalo: al massimo uno per ondata, 2–3 per mondo, mai prima ondata né boss (' + perWorld.join(',') + ')');
  // arriva al castello: vola via, nessun cuore perso
  const mp = Rules.getMap(2);
  const s1 = arena(2, []); s1.queue = [{ at: 1e9, hp: 1 }];
  const pe = Rules.posAt(mp.path, mp.path.total - 0.01);
  s1.enemies.push({ id: s1.nextId++, hp: 9, maxHp: 9, d: mp.path.total - 0.01, x: pe.x, y: pe.y, ang: 0, speed: 30, boss: false, gift: true, pending: 0, alive: true });
  const h0 = s1.hearts, ev1 = [];
  Rules.step(s1, 0.05, ev1);
  ok(s1.hearts === h0 && ev1.some(e => e.type === 'leak' && e.gift && e.cost === 0), 'regalo nel castello: niente cuori persi');
  // premi: scoppiandolo si apre il premio giusto
  const pop = (owned, prize, extra) => {
    const s = Rules.newRun(2, Object.assign({ owned }, extra || {})); Rules.beginWave(s, []);
    s.phase = 'march'; s.queue = [{ at: 1e9, hp: 1 }]; s.spotsOpen = 8;
    const p = Rules.posAt(mp.path, 200);
    s.enemies.push({ id: s.nextId++, hp: 1, maxHp: 1, d: 200, x: p.x, y: p.y, ang: 0, speed: 0, boss: false, gift: true, prize, pending: 0, alive: true });
    const ev = []; s.superMeter = C.SUPER_MAX; Rules.useSuper(s, ev);
    return { s, g: ev.find(e => e.type === 'gift') };
  };
  const b = pop(['cannone'], 'bulloni');
  ok(b.g && b.g.prize === 'bulloni' && b.s.boltsRun === C.GIFT_BOLTS, 'premio: +15 bulloni');
  const t = pop(['cannone'], 'turbo');
  ok(t.g.prize === 'turbo' && t.s.turboT === C.GIFT_TURBO_T, 'premio: torri turbo');
  // turbo: un Cannone spara il doppio dei colpi
  const shots = turbo => {
    const s = arena(1, [[Rules.getMap(1).order[0], 'cannone', 1]]); s.queue = [{ at: 1e9, hp: 1 }];
    const d0 = firstInRange(1, Rules.getMap(1).order[0], 70);
    put(s, d0 + 30, { hp: 1e6, maxHp: 1e6 });
    if (turbo) s.turboT = 100;
    const ev = []; for (let k = 0; k < 4 * 60; k++) Rules.step(s, 1 / 60, ev);
    return ev.filter(e => e.type === 'fire').length;
  };
  const n1 = shots(false), n2 = shots(true);
  ok(n2 >= 2 * n1 - 2 && n2 <= 2 * n1 && n1 > 0, 'turbo: il doppio dei colpi (' + n1 + ' → ' + n2 + ')');
  // il soldatino extra solo con la Caserma, e resta dopo Riprova
  ok(Rules.giftPool(Rules.newRun(2, { owned: ['cannone'] })).indexOf('soldato') < 0, 'niente soldatino extra senza Caserma');
  const so = pop(['cannone', 'caserma'], 'soldato');
  ok(so.g.prize === 'soldato' && so.s.extraUnit, 'premio: soldatino extra');
  const sp = Rules.getMap(2).order[0];
  so.s.towers = [{ spot: sp, type: 'caserma', level: 2, cd: 0, ang: 0 }];
  Rules.step(so.s, 1e-4, []);
  ok(so.s.towers[0].units.length === 4, 'Caserma livello 2 con il regalo: 4 soldatini');
  Rules.beginWave(so.s, []); so.s.hearts = 0; so.s.phase = 'over'; Rules.retryWave(so.s, []);
  ok(so.s.extraUnit, 'il soldatino extra resta dopo Riprova');
  // il pezzo segreto solo se non ce l'ha già
  ok(Rules.giftPool(Rules.newRun(2, { hasSecret: true })).indexOf('segreto') < 0, 'niente pezzo segreto se già trovato');
  const se = pop(['cannone'], 'segreto');
  ok(se.g.prize === 'segreto' && se.s.hasSecret && Rules.giftPool(se.s).indexOf('segreto') < 0, 'premio: pezzo segreto, una volta sola');
  // un premio che non ha senso viene sostituito
  const bad = pop(['cannone'], 'soldato');
  ok(bad.g.prize !== 'soldato', 'premio impossibile sostituito: ' + bad.g.prize);
}

if (fails) { console.log(`\n${fails} test falliti`); process.exit(1); }
console.log('\nunit OK');
