// Simulazione di bilanciamento: usa le regole VERE (src/40-rules.js) senza DOM.
// Un "Filippo simulato" risponde a una domanda ogni ~T secondi con una certa precisione.
//   npm run sim            → tabella completa + controllo obiettivi
//   node tests/sim.mjs 500 → meno partite (più veloce)
import { loadPure } from './load.mjs';
const { Rules } = loadPure();
const C = Rules.C;
// esplorazione: SIM_SET='{"WAVE_HP0":3}' node tests/sim.mjs 300
if (process.env.SIM_SET) Object.assign(C, JSON.parse(process.env.SIM_SET));
const QUICK = !!process.env.SIM_QUICK; // solo la tabella principale, senza riprova/passivo
const ONLY = process.env.SIM_ONLY ? process.env.SIM_ONLY.split(',').map(Number) : null;

const N = +process.argv[2] || 2000;
const DT = 1 / 30;
const LOCK = 1.5; // pausa dopo un errore

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// squadra del giocatore tipico: Tesla (220) e Lanciafiamme (160) costano più di un mondo vinto,
// quindi nei mondi 1–5 di solito non ci sono; al Mondo 6 ha messo da parte per il Lanciafiamme.
const OWNED = { 1: ['cannone'], 2: ['cannone', 'catapulta'], 3: ['cannone', 'catapulta', 'mago'], 4: ['cannone', 'catapulta', 'mago'], 5: ['cannone', 'catapulta', 'mago'], 6: ['cannone', 'catapulta', 'mago', 'fiamma'],
  // Mondo 7, il finale: ha comprato tutto e porta le torri nuove (Lanciafiamme, Tesla, Caserma) più la Catapulta
  7: ['catapulta', 'fiamma', 'tesla', 'caserma'] };
// aspetto dei soldatini della Caserma: SIM_LOOK=astronauti (default cavalieri)
const LOOK = process.env.SIM_LOOK || 'cavalieri';
// "con tutte le torri": squadre forti da 4 (misurano quanto le torri nuove rendono facile il gioco).
// Una senza Caserma e una con la Caserma, provata con i due aspetti. SIM_ALL=a,b,c,d → solo quella.
const ALL_TEAMS = process.env.SIM_ALL ? [[process.env.SIM_ALL.split(','), LOOK]]
  : [[['cannone', 'catapulta', 'fiamma', 'tesla'], 'cavalieri'], [['catapulta', 'fiamma', 'tesla', 'caserma'], 'cavalieri'], [['catapulta', 'fiamma', 'tesla', 'caserma'], 'astronauti']];
// esplorazione: SIM_TEAM=tesla → tutte le righe con quella squadra (es. un bambino che sceglie sempre la Tesla)
if (process.env.SIM_TEAM) for (const k in OWNED) OWNED[k] = process.env.SIM_TEAM.split(',');

// gioca una sola ondata (fase preparazione + marcia). Ritorna lo stato finale.
function playWave(s, R, acc, T, opts) {
  if (s.phase !== 'build' && s.phase !== 'march') Rules.beginWave(s, null);
  let guard = 0;
  while (s.phase === 'build' && guard++ < 200) Rules.answer(s, R() < acc, null);
  let next = T * (0.5 + R());
  while (s.phase === 'march') {
    Rules.step(s, DT, null);
    if (opts.passive) continue;
    next -= DT;
    if (next <= 0) {
      const ok = R() < acc;
      Rules.answer(s, ok, null);
      next = T * (0.5 + R()) + (ok ? 0 : LOCK);
    }
    if (Rules.superReady(s)) {
      const live = s.enemies.length, boss = s.enemies.some(e => e.boss);
      if (live >= 5 || boss) Rules.useSuper(s, null);
    }
  }
  return s;
}

function playMondo(m, acc, T, seed, allowRetry, team, look) {
  const R = rng(seed);
  const s = Rules.newRun(m, { owned: team || OWNED[m], look: look || LOOK });
  let retries = 0, lostAt = 0;
  while (s.wave < C.WAVES) {
    playWave(s, R, acc, T, {});
    if (s.phase === 'over') {
      if (!lostAt) lostAt = s.wave;
      if (!allowRetry || retries > 30) return { win: false, lostAt, retries, s };
      retries++;
      Rules.retryWave(s, null);
      continue;
    }
    if (s.phase === 'won') break;
  }
  return { win: s.phase === 'won', heartsLost: s.maxHearts - s.hearts, lostAt, retries, bolts: s.boltsRun, s, medal: Rules.medalFor(s) };
}

// Controllo "le torri reggono da sole": stato del giocatore tipico a inizio
// ondata, poi marcia SENZA risposte. Conta i cuori persi.
function passiveCheck(m, acc, T, seed) {
  const R = rng(seed);
  const s = Rules.newRun(m, { owned: OWNED[m] });
  const leaks = [];
  for (let w = 1; w <= C.WAVES; w++) {
    const snapBefore = Rules.clone(s);
    const probe = Rules.clone(s);
    probe.hearts = 99; probe.maxHearts = 99;
    playWave(probe, R, acc, T, { passive: true });
    leaks.push(99 - probe.hearts);
    Object.assign(s, snapBefore);
    playWave(s, R, acc, T, {});
    if (s.phase === 'over') { s.hearts = s.maxHearts; s.phase = 'cleared'; }
  }
  return leaks;
}

function median(a) { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; }
function pct(x) { return (100 * x).toFixed(0).padStart(3) + '%'; }

const rows = [];
console.log(`Simulazione: ${N} partite per riga, risposta ogni ~T s, pausa errore ${LOCK}s\n`);
console.log('Mondo  prec.  T   vittorie  cuori persi(med/p90)  dove si perde (ondata: %)        riprova medie  bulloni  medaglie o/a/b');
for (let m = 1; m <= 7; m++) {
  if (ONLY && ONLY.indexOf(m) < 0) continue;
  for (const [acc, T] of [[0.8, 6], [0.9, 6], [0.7, 8]]) {
    let wins = 0; const lost = []; const where = {}; let retr = 0; let bolts = 0; const med = [0, 0, 0, 0];
    for (let i = 0; i < N; i++) {
      const r = playMondo(m, acc, T, 1000 * m + i * 7919 + Math.round(acc * 100) * 31 + T, false);
      if (r.win) { wins++; lost.push(r.heartsLost); bolts += r.bolts; med[r.medal]++; } else where[r.lostAt] = (where[r.lostAt] || 0) + 1;
    }
    if (!QUICK) for (let i = 0; i < Math.min(N, 100); i++) retr += playMondo(m, acc, T, 99 + i * 31 + m, true).retries;
    const ws = Object.keys(where).sort((a, b) => where[b] - where[a]).slice(0, 4).map(k => `${k}:${pct(where[k] / N).trim()}`).join(' ');
    const row = { m, acc, T, where10: (where[10] || 0) / Math.max(1, N - wins), win: wins / N, lostMed: lost.length ? median(lost) : NaN, lostP90: lost.length ? lost.slice().sort((a, b) => a - b)[Math.floor(lost.length * 0.9)] : NaN, retr: retr / Math.min(N, 100) };
    rows.push(row);
    console.log(`  ${m}    ${(acc * 100).toFixed(0)}%   ${T}    ${pct(row.win)}      ${String(row.lostMed).padStart(3)} / ${String(row.lostP90).padEnd(3)}          ${ws.padEnd(32)} ${row.retr.toFixed(2).padStart(6)}      ${(bolts / Math.max(1, wins)).toFixed(0).padStart(4)}    ${med[3]}/${med[2]}/${med[1]}`);
  }
}

if (!QUICK) console.log('\nControllo passivo (torri del giocatore tipico 80%/6s, nessuna risposta durante la marcia) — cuori persi mediani per ondata:');
for (let m = 1; m <= 7; m++) {
  if (QUICK || (ONLY && ONLY.indexOf(m) < 0)) continue;
  const all = [];
  for (let i = 0; i < 60; i++) all.push(passiveCheck(m, 0.8, 6, 555 + i * 13 + m));
  const meds = [];
  for (let w = 0; w < C.WAVES; w++) meds.push(median(all.map(a => a[w])));
  console.log(`  Mondo ${m}: ${meds.map(x => String(x).padStart(2)).join(' ')}`);
}

// obiettivi di accettazione
// potenza tipica a inizio ondata
console.log('\nGiocatore tipico (80%/6s) a inizio marcia: torri/livelli totali, HP ondata');
for (let m = 1; m <= 7; m++) {
  if (ONLY && ONLY.indexOf(m) < 0) continue;
  const R = rng(4242 + m);
  const s = Rules.newRun(m, { owned: OWNED[m] });
  const out = [];
  for (let w = 1; w <= C.WAVES; w++) {
    Rules.beginWave(s, null);
    while (s.phase === 'build') Rules.answer(s, R() < 0.8, null);
    const hp = s.queue.reduce((a, q) => a + q.hp, 0);
    out.push(`${s.towers.length}/${s.towers.reduce((a, t) => a + t.level, 0)}:${hp}`);
    playWave(s, R, 0.8, 6, {});
    if (s.phase === 'over') { s.hearts = s.maxHearts; s.phase = 'cleared'; }
  }
  console.log(`  Mondo ${m}: ${out.join('  ')}`);
}

// con tutte le torri (squadre ALL_TEAMS), mondi 4–6 a 90%/6s
const allRows = {};
for (const [team, look] of ALL_TEAMS) {
  const label = team.join(', ') + (team.indexOf('caserma') >= 0 ? ' — ' + look : '');
  console.log(`\nCon tutte le torri (squadra ${label}), 90%/6s:`);
  for (let m = 4; m <= 7; m++) {
    if (ONLY && ONLY.indexOf(m) < 0) continue;
    let wins = 0; const lost = [];
    for (let i = 0; i < N; i++) {
      const r = playMondo(m, 0.9, 6, 1000 * m + i * 7919 + 90 * 31 + 6, false, team, look);
      if (r.win) { wins++; lost.push(r.heartsLost); }
    }
    allRows[m] = Math.max(allRows[m] || 0, wins / N);
    console.log(`  ${m}    90%   6    ${pct(wins / N)}      ${lost.length ? median(lost) : '-'} cuori persi (mediana)`);
  }
}

const m1 = rows.find(r => r.m === 1 && r.acc === 0.8 && r.T === 6);
const m6 = rows.find(r => r.m === 6 && r.acc === 0.9 && r.T === 6);
if (!m1 || !m6) process.exit(0);
const ok1 = m1.win >= 0.95 && m1.lostMed <= 3;
const ok6 = m6.win >= 0.85;
console.log(`\nObiettivo Mondo 1 (80%, 6s): vince ≥95% e perde ≤3 cuori → ${pct(m1.win)} vittorie, ${m1.lostMed} cuori persi (mediana) ${ok1 ? '✓' : '✗'}`);
console.log(`Obiettivo Mondo 6 (90%, 6s): almeno 85% (ondate 8–10 alleggerite: torri al massimo le reggono anche con risposte lente) → ${pct(m6.win)} ${ok6 ? '✓' : '✗'}`);
let okAll = true;
// il mondo "difficile" adesso è il 7 (il 6 è stato alleggerito apposta): lì le torri nuove non devono rendere tutto banale
if (allRows[7] !== undefined) {
  okAll = allRows[7] <= 0.85;
  console.log(`Obiettivo Mondo 7 con tutte le torri (90%, 6s): non oltre ~85% (la squadra migliore) → ${pct(allRows[7])} ${okAll ? '✓' : '✗'}`);
}
// Mondo 7 (il finale, squadra con la Caserma): ~70% al primo colpo, e non si perde solo contro il Re
const m7 = rows.find(r => r.m === 7 && r.acc === 0.9 && r.T === 6);
let ok7 = true;
if (m7) {
  ok7 = m7.win >= 0.62 && m7.win <= 0.78 && m7.where10 < 0.8;
  console.log(`Obiettivo Mondo 7 (90%, 6s, con la Caserma): vince ~70% e l'ondata 10 non è l'unico ostacolo → ${pct(m7.win)}, perse all'ondata 10: ${pct(m7.where10)} delle sconfitte ${ok7 ? '✓' : '✗'}`);
}
if (!(ok1 && ok6 && okAll && ok7)) process.exitCode = 1;
