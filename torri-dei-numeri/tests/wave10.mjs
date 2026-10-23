// Analisi dell'ondata 10 del Mondo 7 (90%/6 s, squadra TEAM, default quella della sim): chi entra nel castello? Re, Zeppelin, altri.
//   node tests/wave10.mjs 150     M7='{"hp":4.1,"boss":1.7}' SET='{"MEGA_HP_MUL":1.4}' node tests/wave10.mjs
import { loadPure } from './load.mjs';
const { Rules } = loadPure(); const C = Rules.C;
if (process.env.SET) Object.assign(C, JSON.parse(process.env.SET));
if (process.env.M7) Object.assign(C.MONDI[6], JSON.parse(process.env.M7));
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
const N = +process.argv[2] || 100, acc = 0.9, T = 6, team = (process.env.TEAM || 'catapulta,fiamma,tesla,caserma').split(',');
const tot = { re: 0, zeppelin: 0, altri: 0 }; let reach10 = 0, win = 0, megaPopD = [], phaseAt = [], heartsAt10 = [];
for (let i = 0; i < N; i++) {
  const R = rng(1000*7 + i*7919 + 90*31 + 6);
  const s = Rules.newRun(7, { owned: team });
  while (s.wave < C.WAVES) {
    Rules.beginWave(s, null);
    while (s.phase === 'build') Rules.answer(s, R() < acc, null);
    const w10 = s.wave === 10; if (w10) { reach10++; heartsAt10.push(s.hearts); }
    let next = T * (0.5 + R());
    while (s.phase === 'march') {
      const ev = w10 ? [] : null;
      Rules.step(s, 1/30, ev);
      if (ev) for (const e of ev) {
        if (e.type === "leak") tot[e.mega ? "re" : e.zep ? "zeppelin" : "altri"] += e.cost;
        if (e.type === 'megaPhase') phaseAt.push(Math.round(s.enemies.find(x=>x.mega).d));
        if (e.type === 'pop' && e.mega) megaPopD.push(Math.round(e.x)+','+Math.round(e.y));
      }
      next -= 1/30;
      if (next <= 0) { const ok = R() < acc; Rules.answer(s, ok, null); next = T*(0.5+R()) + (ok?0:1.5); }
      if (Rules.superReady(s) && (s.enemies.length >= 5 || s.enemies.some(e=>e.boss))) Rules.useSuper(s, null);
    }
    if (s.phase === 'over' || s.phase === 'won') break;
  }
  if (s.phase === 'won') win++;
}
const med = a => a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
console.log(`vittorie ${win}/${N}, arrivano all'ondata 10: ${reach10}, cuori a inizio 10 (mediana) ${med(heartsAt10)}`);
console.log('cuori persi nell\'ondata 10 (totale):', JSON.stringify(tot), ' fasi a d≈', med(phaseAt), ' percorso', Math.round(Rules.getMap(7).path.total));
