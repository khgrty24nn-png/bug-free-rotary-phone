// Controllo geometria mappe: piazzole lontane dal percorso, dentro lo schermo, non sovrapposte.
import { loadPure } from './load.mjs';
const { Rules } = loadPure();
const C = Rules.C;
let bad = 0;
for (let m = 1; m <= Rules.MAPS.length; m++) {
  const mp = Rules.getMap(m);
  const issues = [];
  for (const s of mp.spots) {
    const d = Rules.distToPath(mp.path, s.x, s.y);
    if (d < C.PATH_W / 2 + C.SPOT_R) issues.push(`spot ${s.i} (${s.x},${s.y}) troppo vicino al percorso: ${d.toFixed(1)}`);
    if (s.x - C.SPOT_R < 0 || s.x + C.SPOT_R > C.VIEW_W || s.y - C.SPOT_R < 0 || s.y + C.SPOT_R > C.VIEW_H) issues.push(`spot ${s.i} (${s.x},${s.y}) fuori schermo`);
    for (const o of mp.spots) if (o.i > s.i && Math.hypot(o.x - s.x, o.y - s.y) < 2 * C.SPOT_R + 2) issues.push(`spot ${s.i} e ${o.i} sovrapposti`);
  }
  console.log(`Mondo ${m} ${mp.def.name}: percorso ${mp.path.total.toFixed(0)}, ordine ${mp.order.join(',')}, copertura ${mp.order.map(i => mp.spots[i].cov).join(',')}`);
  for (const i of issues) console.log('   ✗ ' + i);
  bad += issues.length;
}
if (bad) { console.log(bad + ' problemi'); process.exitCode = 1; } else console.log('mappe OK');
