/* ============================================================
   40-rules.js — REGOLE PURE del gioco (nessun DOM, nessun Math.random).
   Questo file viene caricato così com'è anche da tests/sim.mjs e
   tests/unit.mjs (via new Function), quindi deve restare autonomo:
   definisce solo `const Rules`.
   Tutte le costanti di bilanciamento stanno in C: si regolano con
   `npm run sim`.
   ============================================================ */
const Rules = (function () {
  const C = {
    VIEW_W: 400, VIEW_H: 300,          // coordinate logiche della mappa
    PATH_W: 40, SPOT_R: 24,
    HEARTS: 10, BOSS_LEAK: 3, RETRY_MIN_HEARTS: 5,
    WAVES: 10, BOSS_WAVES: [5, 10],
    ENEMY_SPEED: 30,                   // unità al secondo, costante
    BOSS_SPEED_MUL: 0.6,
    MAX_LIVE: 40,                      // nemici vivi contemporaneamente (pool)
    BUILD_ANSWERS: [3, 2, 2, 2, 2, 2, 2, 2, 2, 2], // risposte giuste in preparazione
    SPOTS_OPEN: [4, 5, 6, 7, 8, 8, 8, 8, 8, 8],    // piazzole aperte per ondata
    COST: [1, 2, 4],                   // energia: costruire, livello 2, livello 3
    SUPER_MAX: 12,                     // risposte giuste per caricare il Super Fulmine
    SUPER_FRAC: 0.4, SUPER_BOSS_FRAC: 0.12, // il Super toglie il 40% della vita a tutti
    RETRY_BONUS: 2,                    // ogni Riprova della stessa ondata: +2 risposte di preparazione
    BOMB_EVERY: 5, BOMB_BOSS_FRAC: 0.2,  // bombardamento ogni 5 risposte "in più"
    BOLTS: { wave: 3, boss: 10, surplus: 1, winFirst: 25, winReplay: 10, gold: 10 },
    TOWER_ORDER: ['cannone', 'catapulta', 'mago'],
    TOWERS: {
      cannone: {
        name: 'Cannone', kind: 'bullet', levels: [
          { dmg: 1, rate: 1.0, range: 80, speed: 300, size: 4 },
          { dmg: 2, rate: 1.2, range: 92, speed: 330, size: 5.5 },
          { dmg: 3, rate: 1.5, range: 104, speed: 360, size: 7 }]
      },
      catapulta: {
        name: 'Catapulta', kind: 'lob', levels: [
          { dmg: 1, rate: 0.5, range: 95, splash: 30, flight: 0.7, size: 5 },
          { dmg: 2, rate: 0.6, range: 105, splash: 36, flight: 0.7, size: 6.5 },
          { dmg: 3, rate: 0.7, range: 115, splash: 42, flight: 0.7, size: 8 }]
      },
      mago: {
        name: 'Mago', kind: 'magic', levels: [
          { dmg: 1, rate: 0.7, range: 999, speed: 220, size: 4 },
          { dmg: 1, rate: 1.1, range: 999, speed: 240, size: 5 },
          { dmg: 2, rate: 1.2, range: 999, speed: 260, size: 6.5 }]
      }
    },
    // colore per HP attuale: verde, blu, rosso, viola, oro
    TIER_MAX: [6, 14, 30, 60, Infinity],
    // bilanciamento per mondo: moltiplicatori di HP e numero nemici
    MONDI: [
      // tarati con la sim: le mappe hanno lunghezze diverse (Neve è corta, Vulcano lunghissimo)
      { hp: 1.00, count: 1.00, boss: 1.00 },
      { hp: 1.35, count: 1.05, boss: 1.27 },
      { hp: 0.95, count: 1.10, boss: 0.96 },
      { hp: 1.60, count: 1.15, boss: 1.46 },
      { hp: 1.75, count: 1.20, boss: 1.58 },
      { hp: 4.60, count: 1.25, boss: 3.77 }
    ],
    WAVE_HP0: 7, WAVE_HP_GROW: 1.25, WAVE_COUNT0: 8, WAVE_COUNT_STEP: 1.6,
    BOSS_HP: { 5: 350, 10: 1120 },
    GAP0: 1.4, GAP_MIN: 0.8
  };

  /* ---------- mappe: percorso + piazzole, coordinate 400x300 ---------- */
  const MAPS = [
    { name: 'Prato Verde', theme: 't-prato',
      path: [[-30, 50], [330, 50], [330, 150], [70, 150], [70, 250], [430, 250]],
      spots: [[200, 100], [110, 100], [25, 100], [376, 100], [180, 200], [280, 200], [376, 200], [25, 205]] },
    { name: 'Deserto', theme: 't-deserto',
      path: [[50, -30], [50, 240], [150, 240], [150, 60], [250, 60], [250, 240], [350, 240], [350, -30]],
      spots: [[100, 120], [200, 150], [300, 120], [100, 190], [300, 190], [200, 260], [100, 40], [300, 30]] },
    { name: 'Neve', theme: 't-neve',
      path: [[-30, 150], [80, 150], [80, 40], [200, 40], [200, 260], [320, 260], [320, 150], [430, 150]],
      spots: [[140, 110], [260, 200], [140, 200], [260, 100], [30, 95], [370, 205], [140, 265], [260, 30]] },
    { name: 'Spiaggia', theme: 't-spiaggia',
      path: [[40, 330], [40, 50], [185, 50], [185, 240], [330, 240], [330, -30]],
      spots: [[112, 130], [258, 140], [112, 205], [258, 40], [112, 272], [258, 195], [376, 100], [376, 200]] },
    { name: 'Spazio', theme: 't-spazio',
      path: [[-30, 270], [110, 270], [110, 40], [290, 40], [290, 180], [180, 180], [180, 270], [430, 270]],
      spots: [[235, 110], [155, 110], [60, 150], [345, 110], [235, 225], [345, 220], [60, 60], [55, 215]] },
    { name: 'Vulcano', theme: 't-vulcano',
      path: [[-30, 40], [360, 40], [360, 130], [40, 130], [40, 220], [360, 220], [360, 330]],
      spots: [[200, 85], [120, 175], [280, 175], [60, 85], [300, 85], [200, 175], [120, 265], [280, 265]] }
  ];

  function buildPath(points) {
    const segs = [];
    let cum = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, y1] = points[i], [x2, y2] = points[i + 1];
      const len = Math.hypot(x2 - x1, y2 - y1);
      segs.push({ x1, y1, x2, y2, len, cum, ang: Math.atan2(y2 - y1, x2 - x1) });
      cum += len;
    }
    return { points, segs, total: cum };
  }

  function posAt(path, d) {
    const segs = path.segs;
    if (d <= 0) { const s = segs[0]; return { x: s.x1 + Math.cos(s.ang) * d, y: s.y1 + Math.sin(s.ang) * d, ang: s.ang }; }
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (d <= s.cum + s.len || i === segs.length - 1) {
        const u = (d - s.cum) / s.len;
        return { x: s.x1 + (s.x2 - s.x1) * u, y: s.y1 + (s.y2 - s.y1) * u, ang: s.ang };
      }
    }
    return { x: 0, y: 0, ang: 0 };
  }

  // distanza punto-segmento (serve per validare le mappe e per la copertura)
  function distToPath(path, x, y) {
    let best = Infinity;
    for (const s of path.segs) {
      const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
      let u = ((x - s.x1) * dx + (y - s.y1) * dy) / (s.len * s.len);
      u = Math.max(0, Math.min(1, u));
      best = Math.min(best, Math.hypot(s.x1 + dx * u - x, s.y1 + dy * u - y));
    }
    return best;
  }

  // ordine suggerito delle piazzole: prima quelle che "vedono" più percorso
  function coverage(path, x, y, r) {
    let n = 0;
    for (let d = 0; d < path.total; d += 5) {
      const p = posAt(path, d);
      if (p.x >= 0 && p.x <= C.VIEW_W && p.y >= 0 && p.y <= C.VIEW_H && Math.hypot(p.x - x, p.y - y) <= r) n++;
    }
    return n;
  }

  const MAP_CACHE = [];
  function getMap(mondo) {
    if (MAP_CACHE[mondo]) return MAP_CACHE[mondo];
    const def = MAPS[mondo - 1];
    const path = buildPath(def.path);
    const spots = def.spots.map(([x, y], i) => ({ i, x, y, cov: coverage(path, x, y, 90) }));
    const order = spots.slice().sort((a, b) => (b.cov - a.cov) || (a.i - b.i)).map(s => s.i);
    MAP_CACHE[mondo] = { def, path, spots, order };
    return MAP_CACHE[mondo];
  }

  /* ---------- ondate ---------- */
  function isBossWave(w) { return C.BOSS_WAVES.indexOf(w) >= 0; }

  function waveSpec(mondo, w) {
    const M = C.MONDI[mondo - 1];
    const list = [];
    const gap = Math.max(C.GAP_MIN, C.GAP0 - 0.06 * (w - 1));
    // la difficoltà del mondo entra piano: prime ondate più morbide
    const ramp = 0.15 + 0.85 * (w - 1) / (C.WAVES - 1);
    const mult = 1 + (M.hp - 1) * ramp;
    if (isBossWave(w)) {
      // qualche cucciolo davanti, poi il boss con la corona
      const pups = w === 5 ? 4 : 6;
      const pupHp = Math.max(1, Math.round(C.WAVE_HP0 * mult * Math.pow(C.WAVE_HP_GROW, w - 3)));
      for (let i = 0; i < pups; i++) list.push({ at: i * gap, hp: pupHp, boss: false });
      list.push({ at: pups * gap + 1.5, hp: Math.round(C.BOSS_HP[w] * (1 + (M.boss - 1) * ramp)), boss: true });
      return { enemies: list, boss: true };
    }
    const n = Math.round((C.WAVE_COUNT0 + C.WAVE_COUNT_STEP * (w - 1)) * M.count);
    const avg = C.WAVE_HP0 * mult * Math.pow(C.WAVE_HP_GROW, w - 1);
    // mescola nemici "leggeri" e "pesanti" per avere più colori in ogni ondata
    const heavyFrac = Math.min(0.5, 0.1 + 0.05 * w);
    const lo = Math.max(1, Math.round(avg / (1 + heavyFrac)));
    const hi = Math.max(lo + 1, Math.round(lo * 2));
    for (let i = 0; i < n; i++) {
      const heavy = ((i * 7 + 3) % 10) < heavyFrac * 10;
      list.push({ at: i * gap, hp: heavy ? hi : lo, boss: false });
    }
    return { enemies: list, boss: false };
  }

  function tierOf(hp) {
    for (let i = 0; i < C.TIER_MAX.length; i++) if (hp <= C.TIER_MAX[i]) return i;
    return C.TIER_MAX.length - 1;
  }

  /* ---------- stato della partita ---------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function newRun(mondo, opts) {
    opts = opts || {};
    const owned = (opts.owned && opts.owned.length ? opts.owned : ['cannone']).filter(t => C.TOWERS[t]);
    const hearts = C.HEARTS + (opts.bonusHearts || 0);
    const s = {
      mondo, wave: 0, phase: 'idle', hearts, maxHearts: hearts,
      owned: C.TOWER_ORDER.filter(t => owned.indexOf(t) >= 0),
      nextType: 'cannone', towers: [], energy: 0, superMeter: opts.superStart || 0,
      surplus: 0, enemies: [], projectiles: [], queue: [], waveT: 0, t: 0,
      buildLeft: 0, spotsOpen: 0, nextId: 1, boltsRun: 0, snap: null, retries: 0
    };
    if (s.owned.indexOf('cannone') < 0) s.owned.unshift('cannone');
    if (opts.freeTower) {
      const m = getMap(mondo);
      s.towers.push(mkTower(m.order[0], 'cannone'));
    }
    return s;
  }

  function mkTower(spot, type) { return { spot, type, level: 1, cd: 0, ang: -Math.PI / 2, aim: 0 }; }

  function persistentPart(s) {
    return clone({ wave: s.wave, hearts: s.hearts, maxHearts: s.maxHearts, towers: s.towers.map(t => ({ spot: t.spot, type: t.type, level: t.level })),
      energy: s.energy, superMeter: s.superMeter, surplus: s.surplus, nextType: s.nextType, owned: s.owned, retries: s.retries, waveRetries: s.waveRetries || 0 });
  }

  function beginWave(s, ev) {
    s.wave += 1;
    s.phase = 'build';
    s.enemies = []; s.projectiles = []; s.waveT = 0;
    const before = s.spotsOpen;
    s.spotsOpen = C.SPOTS_OPEN[s.wave - 1];
    s.buildLeft = C.BUILD_ANSWERS[s.wave - 1] + C.RETRY_BONUS * (s.waveRetries || 0);
    s.queue = waveSpec(s.mondo, s.wave).enemies.slice();
    s.waveBoss = isBossWave(s.wave);
    s.snap = persistentPart(s);
    s.snap.wave = s.wave - 1;
    ev && ev.push({ type: 'wave', wave: s.wave, boss: s.waveBoss });
    if (before && s.spotsOpen > before) ev && ev.push({ type: 'spotOpen', n: s.spotsOpen - before });
  }

  function startMarch(s, ev) {
    if (s.phase !== 'build') return;
    s.phase = 'march'; s.waveT = 0; s.buildLeft = 0;
    ev && ev.push({ type: 'march', wave: s.wave });
  }

  // Riprova: torna all'inizio dell'ondata corrente con le torri di allora
  function retryWave(s, ev) {
    const snap = s.snap;
    restore(s, snap);
    s.hearts = Math.max(s.hearts, Math.min(s.maxHearts, C.RETRY_MIN_HEARTS));
    s.retries = (snap.retries || 0) + 1;
    s.waveRetries = (snap.waveRetries || 0) + 1;
    beginWave(s, ev);
  }

  function restore(s, snap) {
    s.wave = snap.wave; s.hearts = snap.hearts; s.maxHearts = snap.maxHearts;
    s.towers = snap.towers.map(t => Object.assign(mkTower(t.spot, t.type), { level: t.level }));
    s.energy = snap.energy; s.superMeter = snap.superMeter; s.surplus = snap.surplus;
    s.nextType = snap.nextType; s.retries = snap.retries || 0; s.waveRetries = snap.waveRetries || 0;
    if (snap.owned) s.owned = snap.owned.slice();
    s.spotsOpen = snap.wave > 0 ? C.SPOTS_OPEN[snap.wave - 1] : 0;
    s.enemies = []; s.projectiles = []; s.phase = 'idle';
  }

  // ripresa di una partita salvata (snap preso a inizio ondata)
  function resumeRun(mondo, snap, opts) {
    const s = newRun(mondo, opts);
    s.towers = [];
    restore(s, snap);
    beginWave(s, null);
    return s;
  }

  /* ---------- costruzioni ---------- */
  function towerAt(s, spot) { for (const t of s.towers) if (t.spot === spot) return t; return null; }

  // le piazzole si aprono nell'ordine suggerito (le prime N dell'ordine)
  function nextAction(s) {
    const m = getMap(s.mondo);
    const open = m.order.slice(0, s.spotsOpen);
    for (const i of open) if (!towerAt(s, i)) return { kind: 'build', spot: i, cost: C.COST[0] };
    // potenzia sempre la torre col livello più basso (prima tutte a 2, poi a 3)
    let best = null;
    for (const i of open) {
      const t = towerAt(s, i);
      if (t && t.level < 3 && (!best || t.level < best.level)) best = t;
    }
    if (best) return { kind: 'upgrade', spot: best.spot, cost: C.COST[best.level], level: best.level + 1 };
    return { kind: 'surplus', cost: 1 };
  }

  function cycleType(s) {
    const i = s.owned.indexOf(s.nextType);
    s.nextType = s.owned[(i + 1) % s.owned.length];
  }

  // chiamata ad ogni risposta. Restituisce l'azione eseguita (o null)
  function answer(s, correct, ev) {
    if (!correct) return null;
    if (s.phase !== 'build' && s.phase !== 'march') return null;
    s.superMeter = Math.min(C.SUPER_MAX, s.superMeter + 1);
    s.energy += 1;
    let done = null;
    const act = nextAction(s);
    if (act.kind === 'surplus') {
      s.energy = 0; s.surplus += 1; s.boltsRun += C.BOLTS.surplus;
      done = { kind: 'bonus', bolts: C.BOLTS.surplus };
      ev && ev.push({ type: 'bonus', bolts: C.BOLTS.surplus, n: s.surplus });
      if (s.surplus % C.BOMB_EVERY === 0) { strikeAll(s, 'bomb', ev); done.bomb = true; }
    } else if (s.energy >= act.cost) {
      s.energy -= act.cost;
      if (act.kind === 'build') {
        const t = mkTower(act.spot, s.nextType);
        s.towers.push(t);
        done = { kind: 'build', spot: act.spot, type: t.type };
        ev && ev.push({ type: 'build', spot: act.spot, tower: t.type });
        cycleType(s);
      } else {
        const t = towerAt(s, act.spot);
        t.level += 1;
        done = { kind: 'upgrade', spot: act.spot, level: t.level, type: t.type };
        ev && ev.push({ type: 'upgrade', spot: act.spot, level: t.level, tower: t.type });
      }
    } else {
      done = { kind: 'charge', spot: act.spot, energy: s.energy, cost: act.cost };
      ev && ev.push({ type: 'charge', spot: act.spot, energy: s.energy, cost: act.cost });
    }
    if (s.phase === 'build') {
      s.buildLeft -= 1;
      if (s.buildLeft <= 0) startMarch(s, ev);
    }
    return done;
  }

  function superReady(s) { return s.superMeter >= C.SUPER_MAX && s.phase === 'march'; }

  function useSuper(s, ev) {
    if (!superReady(s)) return false;
    s.superMeter = 0;
    strikeAll(s, 'super', ev);
    return true;
  }

  // Super Fulmine (danno fisso) o Bombardamento (scoppia tutti i normali)
  function strikeAll(s, kind, ev) {
    ev && ev.push({ type: kind });
    for (const e of s.enemies) {
      if (!e.alive) continue;
      let dmg;
      if (e.boss) dmg = Math.ceil(e.maxHp * (kind === 'bomb' ? C.BOMB_BOSS_FRAC : C.SUPER_BOSS_FRAC));
      else dmg = kind === 'bomb' ? e.hp : Math.max(1, Math.ceil(e.maxHp * C.SUPER_FRAC));
      ev && ev.push({ type: 'zap', x: e.x, y: e.y, id: e.id });
      damage(s, e, dmg, ev);
    }
    cleanup(s);
  }

  /* ---------- simulazione ---------- */
  function damage(s, e, dmg, ev) {
    if (!e.alive) return;
    const before = tierOf(e.hp);
    e.hp -= dmg;
    const p = e;
    if (e.hp <= 0) {
      e.alive = false;
      if (e.boss) { s.boltsRun += C.BOLTS.boss; }
      ev && ev.push({ type: 'pop', x: p.x, y: p.y, tier: before, boss: e.boss, id: e.id, bolts: e.boss ? C.BOLTS.boss : 0 });
    } else if (!e.boss && tierOf(e.hp) !== before) {
      ev && ev.push({ type: 'layer', x: p.x, y: p.y, tier: before, id: e.id });
    } else {
      ev && ev.push({ type: 'hurt', id: e.id, boss: e.boss });
    }
  }

  function cleanup(s) {
    if (s.enemies.some(e => !e.alive)) s.enemies = s.enemies.filter(e => e.alive);
  }

  function findTarget(s, t, L, mp) {
    const sp = mp.spots[t.spot];
    let best = null;
    for (const e of s.enemies) {
      if (!e.alive || e.hp - e.pending <= 0) continue;
      const p = e;
      if (p.x < -10 || p.x > C.VIEW_W + 10 || p.y < -10 || p.y > C.VIEW_H + 10) continue;
      const r = L.range + (e.boss ? 18 : 0);
      if ((p.x - sp.x) * (p.x - sp.x) + (p.y - sp.y) * (p.y - sp.y) > r * r) continue;
      if (!best || e.d > best.d) best = e;
    }
    return best;
  }

  function fire(s, t, e, mp, ev) {
    const def = C.TOWERS[t.type], L = def.levels[t.level - 1];
    const sp = mp.spots[t.spot];
    const mx = sp.x + Math.cos(t.ang) * 14, my = sp.y + Math.sin(t.ang) * 14;
    const id = s.nextId++;
    if (def.kind === 'lob') {
      const land = posAt(mp.path, Math.min(mp.path.total, e.d + e.speed * L.flight));
      s.projectiles.push({ id, kind: 'lob', type: t.type, level: t.level, sx: mx, sy: my, x: mx, y: my, tx: land.x, ty: land.y, t: 0, dur: L.flight, dmg: L.dmg, splash: L.splash, target: e.id, size: L.size });
    } else {
      s.projectiles.push({ id, kind: def.kind, type: t.type, level: t.level, x: mx, y: my, tx: 0, ty: 0, speed: L.speed, dmg: L.dmg, target: e.id, size: L.size, life: 3 });
    }
    e.pending += L.dmg;
    ev && ev.push({ type: 'fire', spot: t.spot, tower: t.type, level: t.level, x: mx, y: my, ang: t.ang, id });
  }

  function enemyById(s, id) { for (const e of s.enemies) if (e.id === id) return e; return null; }

  function step(s, dt, ev) {
    if (s.phase !== 'march') return;
    const mp = getMap(s.mondo);
    s.t += dt; s.waveT += dt;
    // nascita
    let live = 0;
    for (const e of s.enemies) if (e.alive) live++;
    while (s.queue.length && s.queue[0].at <= s.waveT && live < C.MAX_LIVE) {
      const q = s.queue.shift();
      const p0 = posAt(mp.path, 0);
      const e = { id: s.nextId++, hp: q.hp, maxHp: q.hp, d: 0, x: p0.x, y: p0.y, ang: p0.ang, speed: C.ENEMY_SPEED * (q.boss ? C.BOSS_SPEED_MUL : 1), boss: q.boss, pending: 0, alive: true };
      s.enemies.push(e); live++;
      ev && ev.push({ type: 'spawn', id: e.id, boss: e.boss, hp: e.hp });
    }
    // movimento
    for (const e of s.enemies) {
      if (!e.alive) continue;
      e.d += e.speed * dt;
      const p = posAt(mp.path, e.d);
      e.x = p.x; e.y = p.y; e.ang = p.ang;
      if (e.d >= mp.path.total) {
        e.alive = false;
        const cost = e.boss ? C.BOSS_LEAK : 1;
        s.hearts = Math.max(0, s.hearts - cost);
        ev && ev.push({ type: 'leak', id: e.id, boss: e.boss, cost });
      }
    }
    // torri
    for (const t of s.towers) {
      const L = C.TOWERS[t.type].levels[t.level - 1];
      t.cd -= dt;
      const e = findTarget(s, t, L, mp);
      if (!e) { if (t.cd < 0) t.cd = 0; continue; }
      const sp = mp.spots[t.spot];
      t.ang = Math.atan2(e.y - sp.y, e.x - sp.x);
      if (t.cd <= 0) { fire(s, t, e, mp, ev); t.cd += 1 / L.rate; }
    }
    // proiettili
    const keep = [];
    for (const p of s.projectiles) {
      const e = enemyById(s, p.target);
      if (p.kind === 'lob') {
        p.t += dt;
        const u = Math.min(1, p.t / p.dur);
        p.x = p.sx + (p.tx - p.sx) * u;
        p.y = p.sy + (p.ty - p.sy) * u - 40 * 4 * u * (1 - u);
        if (u >= 1) {
          if (e) e.pending -= p.dmg;
          ev && ev.push({ type: 'splash', x: p.tx, y: p.ty, r: p.splash, id: p.id });
          for (const o of s.enemies) {
            if (!o.alive) continue;
            const q = o;
            const rr = p.splash + (o.boss ? 16 : 0);
            if ((q.x - p.tx) * (q.x - p.tx) + (q.y - p.ty) * (q.y - p.ty) <= rr * rr) damage(s, o, p.dmg, ev);
          }
          continue;
        }
        keep.push(p);
        continue;
      }
      if (e && e.alive) { p.tx = e.x; p.ty = e.y; }
      else if (!p.lost) { p.lost = true; }
      const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.hypot(dx, dy), stepLen = p.speed * dt;
      p.life -= dt;
      if (dist <= stepLen + (e && e.boss ? 14 : 4)) {
        if (e && e.alive && !p.lost) { e.pending -= p.dmg; damage(s, e, p.dmg, ev); ev && ev.push({ type: 'hit', x: p.tx, y: p.ty, id: p.id, kind: p.kind }); }
        else ev && ev.push({ type: 'fizzle', id: p.id });
        continue;
      }
      if (p.life <= 0) continue;
      p.x += dx / dist * stepLen; p.y += dy / dist * stepLen;
      keep.push(p);
    }
    s.projectiles = keep;
    cleanup(s);
    // fine ondata / fine partita
    if (s.hearts <= 0) {
      s.phase = 'over';
      s.projectiles = [];
      ev && ev.push({ type: 'over', wave: s.wave });
      return;
    }
    if (!s.queue.length && !s.enemies.length) {
      const bolts = C.BOLTS.wave + Math.floor(s.wave / 2);
      s.boltsRun += bolts;
      s.projectiles = [];
      if (s.wave >= C.WAVES) { s.phase = 'won'; ev && ev.push({ type: 'cleared', wave: s.wave, bolts }); ev && ev.push({ type: 'won' }); }
      else { s.phase = 'cleared'; ev && ev.push({ type: 'cleared', wave: s.wave, bolts }); }
      s.waveRetries = 0;
    }
  }

  // avanza con passi piccoli per stabilità (anche a velocità x2)
  function advance(s, dt, ev) {
    let left = Math.min(dt, 0.25);
    while (left > 1e-6 && s.phase === 'march') {
      const h = Math.min(left, 1 / 60);
      step(s, h, ev);
      left -= h;
    }
  }

  function medalFor(s) {
    if (s.phase !== 'won') return 0;
    const lost = s.maxHearts - s.hearts;
    if (lost <= 1 && !s.retries) return 3; // oro
    if (s.hearts >= Math.ceil(s.maxHearts / 2)) return 2; // argento
    return 1; // bronzo
  }

  return {
    C, MAPS, getMap, buildPath, posAt, distToPath, coverage, waveSpec, isBossWave, tierOf,
    newRun, beginWave, startMarch, retryWave, resumeRun, persistentPart, answer, nextAction, towerAt,
    superReady, useSuper, step, advance, medalFor, clone, cycleType
  };
})();
