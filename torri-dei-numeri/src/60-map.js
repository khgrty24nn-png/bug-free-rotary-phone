/* ============================================================
   60-map.js — disegno della mappa (SVG 400x300), nemici e proiettili
   con nodi riusati (pool), effetti (coriandoli, anelli, fulmini).
   Legge lo stato delle regole, non lo modifica mai.
   ============================================================ */
const MapView = (function () {
  const C = Rules.C;
  let svg = null, L = {}, mp = null, theme = '', mondo = 1;
  const enemyNodes = new Map(), freeEnemies = [];
  const projNodes = new Map(), freeProj = { bullet: [], magic: [], lob: [] };
  const towerNodes = {};
  const unitNodes = {};               // piazzola della Caserma → { g, flag, look, level, list: [nodi soldatino] }
  const freeArcs = [], freeBeams = []; let strikeCount = 0;
  const UNIT_K = 1.15;                // scala dei soldatini sulla mappa
  let spotNodes = [];
  const parts = []; const freeShards = []; const freeFlames = []; let flameCount = 0;
  const kidFrom = new Map();          // id figlio di Zeppelin → punto da cui "cade fuori"
  const tweens = [];
  let castleNode = null, bossBar = null, megaBar = null;
  let skins = [];
  let lastMarker = '';
  const TIER_COL = ['#4cd964', '#3e9bff', '#ff4d4d', '#a55cff', '#ffc21a'];

  function seeded(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  function pathD(points) { return points.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' '); }

  // primo/ultimo punto del percorso dentro lo schermo
  function edgePoint(fromEnd) {
    const step = 4;
    if (!fromEnd) { for (let d = 0; d < mp.path.total; d += step) { const p = Rules.posAt(mp.path, d); if (p.x >= 10 && p.x <= 390 && p.y >= 10 && p.y <= 290) return p; } }
    else { for (let d = mp.path.total; d > 0; d -= step) { const p = Rules.posAt(mp.path, d); if (p.x >= 22 && p.x <= 378 && p.y >= 22 && p.y <= 278) return p; } }
    return Rules.posAt(mp.path, 0);
  }

  // opts.friend: il Re dei Mostriciattoli, ormai amico, fa il tifo accanto al castello
  let friendNode = null;
  function build(el, m, skinList, opts) {
    svg = el; mondo = m; skins = skinList || [];
    mp = Rules.getMap(m); theme = mp.def.theme;
    svg.innerHTML = '';
    enemyNodes.clear(); freeEnemies.length = 0;
    projNodes.clear(); freeProj.bullet.length = 0; freeProj.magic.length = 0; freeProj.lob.length = 0;
    for (const k in towerNodes) delete towerNodes[k];
    for (const k in unitNodes) delete unitNodes[k];
    freeArcs.length = 0; freeBeams.length = 0; strikeCount = 0;
    parts.length = 0; freeShards.length = 0; freeFlames.length = 0; flameCount = 0; tweens.length = 0;
    kidFrom.clear();
    bossBar = null; megaBar = null;
    const R = seeded(1234 + m * 99);
    // terreno
    svgEl('rect', { class: 'ground', x: 0, y: 0, width: 400, height: 300 }, svg);
    const ground = svgEl('g', {}, svg);
    for (let i = 0; i < 14; i++) svgEl('ellipse', { class: 'ground2', cx: (R() * 400).toFixed(0), cy: (R() * 300).toFixed(0), rx: (20 + R() * 40).toFixed(0), ry: (10 + R() * 22).toFixed(0), opacity: theme === 't-spiaggia' ? 0 : 0.7 }, ground);
    if (theme === 't-spiaggia') {
      ground.innerHTML += '<path d="M352 300 Q360 262 400 250 L400 300Z" fill="#4cc3e0"/><path d="M360 288 q8 -6 16 0 M372 270 q8 -6 16 0" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>';
    }
    if (theme === 't-spazio') for (let i = 0; i < 70; i++) svgEl('circle', { cx: (R() * 400).toFixed(1), cy: (R() * 300).toFixed(1), r: (0.4 + R() * 1.1).toFixed(1), fill: '#fff', opacity: (0.3 + R() * 0.6).toFixed(2) }, ground);
    // percorso
    const d = pathD(mp.def.path);
    svgEl('path', { d, class: 'path-edge', fill: 'none', 'stroke-width': C.PATH_W + 8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
    svgEl('path', { d, class: 'path-fill', fill: 'none', 'stroke-width': C.PATH_W, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
    if (theme === 't-nuvole') {
      // strada arcobaleno: strisce concentriche sopra il bordo bianco
      ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#b197fc'].forEach((c, i) =>
        svgEl('path', { d, fill: 'none', stroke: c, 'stroke-width': C.PATH_W - 6 - i * 5.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: 0.9 }, svg));
    }
    svgEl('path', { d, class: 'path-line', fill: 'none', 'stroke-width': 2, 'stroke-dasharray': '8 10' }, svg);
    // decorazioni (lontane da percorso e piazzole)
    const decoG = svgEl('g', {}, svg);
    const start = edgePoint(false), end = edgePoint(true);
    const n = theme === 't-spazio' ? 26 : 22;
    let placed = 0, tries = 0, html = '';
    const used = [];
    while (placed < n && tries++ < 600) {
      const x = 10 + R() * 380, y = 10 + R() * 280;
      if (Rules.distToPath(mp.path, x, y) < 34) continue;
      if (mp.spots.some(s => Math.hypot(s.x - x, s.y - y) < 44)) continue;
      if (Math.hypot(end.x - x, end.y - y) < 40 || Math.hypot(start.x - x, start.y - y) < 36) continue;
      if (used.some(u => Math.hypot(u[0] - x, u[1] - y) < 18)) continue;
      used.push([x, y]);
      html += Art.deco(theme, x, y, 0.8 + R() * 0.5, R());
      placed++;
    }
    decoG.innerHTML = html;
    // grotta e castello
    const caveG = svgEl('g', {}, svg);
    caveG.innerHTML = Art.cave(clamp(start.x, 18, 382), clamp(start.y, 18, 282));
    // piazzole
    L.spots = svgEl('g', {}, svg);
    spotNodes = mp.spots.map(s => {
      const g = svgEl('g', { class: 'spot closed', transform: `translate(${s.x} ${s.y})` }, L.spots);
      svgEl('circle', { class: 'glow', r: 29 }, g);
      svgEl('circle', { class: 'stone', r: 22 }, g);
      svgEl('circle', { class: 'stone-in', r: 15 }, g);
      svgEl('circle', { class: 'ring', r: 27 }, g);
      g._segs = svgEl('g', {}, g);
      g._lock = svgEl('g', { transform: 'translate(-8 -9) scale(.7)' }, g);
      g._lock.innerHTML = Art.ICONS.lock.replace(/<\/?svg[^>]*>/g, '');
      return g;
    });
    L.ranges = svgEl('g', {}, svg);
    L.rally = svgEl('g', {}, svg);
    L.shadows = svgEl('g', {}, svg);
    L.towers = svgEl('g', {}, svg);
    L.enemies = svgEl('g', {}, svg);
    L.units = svgEl('g', {}, svg);
    castleNode = svgEl('g', {}, svg);
    castleNode.innerHTML = Art.castle(0, 0, theme === 't-nuvole');
    castleNode._x = clamp(end.x, 26, 374); castleNode._y = clamp(end.y, 34, 278);
    castleNode.setAttribute('transform', `translate(${castleNode._x} ${castleNode._y})`);
    friendNode = null;
    if (opts && opts.friend) {
      // il posto più libero accanto al castello: lontano da piazzole e percorso, dentro lo schermo
      let fx = castleNode._x, fy = castleNode._y, best = -Infinity;
      for (const [dx, dy] of [[-42, 6], [42, 6], [0, 42], [-36, 34], [36, 34], [-36, -26], [36, -26]]) {
        const x = clamp(castleNode._x + dx, 18, 382), y = clamp(castleNode._y + dy, 26, 286);
        const sp = Math.min.apply(null, mp.spots.map(o => Math.hypot(o.x - x, o.y - y)));
        const score = Math.min(sp - 34, Rules.distToPath(mp.path, x, y) - 16);
        if (score > best) { best = score; fx = x; fy = y; }
      }
      friendNode = svgEl('g', { class: 'friend', transform: `translate(${fx} ${fy}) scale(.95)` }, svg);
      friendNode.innerHTML = `<g class="re-amico mega">${Art.friendInner()}</g>`;
      friendNode._x = fx; friendNode._y = fy;
    }
    L.proj = svgEl('g', {}, svg);
    L.fx = svgEl('g', {}, svg);
    L.top = svgEl('g', {}, svg);
    lastMarker = '';
  }

  /* ---------- piazzole: aperte/chiuse, prossima azione, carica ---------- */
  function arc(r, a0, a1) {
    const x0 = r * Math.cos(a0), y0 = r * Math.sin(a0), x1 = r * Math.cos(a1), y1 = r * Math.sin(a1);
    return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
  }
  function updateSpots(s) {
    const act = Rules.nextAction(s);
    const open = mp.order.slice(0, s.spotsOpen);
    const marker = s.spotsOpen + '|' + act.kind + act.spot + '|' + s.energy + '|' + act.cost + '|' + s.phase;
    if (marker === lastMarker) return;
    lastMarker = marker;
    spotNodes.forEach((g, i) => {
      const isOpen = open.indexOf(i) >= 0;
      const isNext = act.kind !== 'surplus' && act.spot === i && (s.phase === 'build' || s.phase === 'march');
      g.setAttribute('class', 'spot' + (isOpen ? '' : ' closed') + (isNext ? ' next' : ''));
      g._lock.style.display = isOpen ? 'none' : '';
      let segs = '';
      if (isNext) {
        const n = act.cost, gap = n > 1 ? 0.35 : 0;
        for (let k = 0; k < n; k++) {
          const a0 = -Math.PI / 2 + k * 2 * Math.PI / n + gap / 2, a1 = a0 + 2 * Math.PI / n - gap;
          segs += `<path class="seg ${k < s.energy ? 'on' : 'off'}" d="${n === 1 ? 'M0 -32 A32 32 0 1 1 -0.01 -32' : arc(32, a0, a1)}"/>`;
        }
      }
      g._segs.innerHTML = segs;
    });
  }

  /* ---------- torri ---------- */
  // Lanciafiamme: bagliore caldo all'ugello (e cono fermo con movimento ridotto) mentre brucia
  function syncFlame(node, t, time) {
    const on = node._flameUntil > time;
    if (!node._fl) {
      node._fl = svgEl('g', { class: 'flame-fx' }, node);
      const L = C.TOWERS.fiamma.levels[t.level - 1];
      // cono di calore: fermo e più marcato con movimento ridotto, leggero sotto le fiammelle altrimenti
      const a = L.cone, r = L.range, n = Art.FLAME_NOZZLE(t.level) + 4;
      svgEl('path', { class: 'cone', d: `M${n} 0 L${(r * Math.cos(-a)).toFixed(1)} ${(r * Math.sin(-a)).toFixed(1)} A${r} ${r} 0 0 1 ${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}Z`,
        fill: REDUCED ? 'rgba(255,140,30,.34)' : 'rgba(255,120,30,.16)', stroke: REDUCED ? 'rgba(255,210,63,.7)' : 'none', 'stroke-width': 1.5 }, node._fl);
      if (!REDUCED) {
        svgEl('circle', { cx: n, cy: 0, r: 9, fill: 'rgba(255,170,40,.45)' }, node._fl);
        svgEl('circle', { cx: n, cy: 0, r: 4.5, fill: 'rgba(255,240,150,.85)' }, node._fl);
      }
      node._flLevel = t.level;
    }
    if (node._flLevel !== t.level) { node._fl.remove(); node._fl = null; syncFlame(node, t, time); return; }
    if (node._flOn !== on) { node._fl.style.display = on ? '' : 'none'; node._flOn = on; }
    if (on) node._fl.setAttribute('transform', `rotate(${(t.ang * 180 / Math.PI).toFixed(0)})`);
  }

  const GIFT_TXT = { turbo: 'TORRI TURBO!', bulloni: '+15 BULLONI!', soldato: 'SOLDATINO EXTRA!', segreto: 'PEZZO SEGRETO!' };
  function syncTowers(s, time) {
    const turbo = s.turboT > 0;
    if (L.towers._turbo !== turbo) { L.towers.classList.toggle('turbo', turbo); L.towers._turbo = turbo; }
    for (const t of s.towers) {
      let node = towerNodes[t.spot];
      const key = t.type + t.level + skins.join() + (t.type === 'caserma' ? s.look : '');
      if (!node) {
        const sp = mp.spots[t.spot];
        node = svgEl('g', { transform: `translate(${sp.x} ${sp.y})` }, L.towers);
        node._in = svgEl('g', {}, node);
        towerNodes[t.spot] = node;
      }
      if (node._key !== key) {
        node._in.innerHTML = Art.tower(t.type, t.level, skins, s.look);
        node._tur = node._in.querySelector('.t-tur');
        node._key = key;
        node._ang = null;
      }
      const deg = Math.round(t.ang * 180 / Math.PI);
      if (node._ang !== deg) { node._tur.setAttribute('transform', `rotate(${deg})`); node._ang = deg; }
      if (t.type === 'fiamma') syncFlame(node, t, time);
    }
    for (const k in towerNodes) if (!s.towers.some(t => String(t.spot) === k)) { towerNodes[k].remove(); delete towerNodes[k]; }
  }

  /* ---------- soldatini della Caserma ---------- */
  // bandierina gialla appena oltre il punto di raccolta, così si capisce dove vanno
  function rallyFlag(rec, t) {
    const rp = Rules.rallyPoint(mp, t.spot, C.TOWERS.caserma.levels[t.level - 1].range);
    const x = rp.x + Math.cos(rp.ang) * 9, y = rp.y + Math.sin(rp.ang) * 9;
    rec.flag.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    rec.flag.innerHTML = '<ellipse rx="3" ry="1.1" fill="rgba(0,0,0,.25)"/><line y2="-12" stroke="#5a3a20" stroke-width="1.3"/><path d="M0 -12 l7.5 2.6 -7.5 2.6z" fill="#ffd23f" stroke="#a36b00" stroke-width=".6"/>';
  }
  function syncUnits(s, time) {
    const seen = {};
    for (const t of s.towers) {
      if (!t.units) continue;
      seen[t.spot] = true;
      let rec = unitNodes[t.spot];
      if (rec && rec.look !== s.look) { rec.g.remove(); rec.flag.remove(); rec = null; }
      if (!rec) rec = unitNodes[t.spot] = { g: svgEl('g', { class: 'units' }, L.units), flag: svgEl('g', { class: 'rally' }, L.rally), look: s.look, level: 0, list: [] };
      if (rec.level !== t.level) { rec.level = t.level; rallyFlag(rec, t); }
      while (rec.list.length < t.units.length) {
        const n = svgEl('g', { class: 'unit ' + s.look }, rec.g);
        n.innerHTML = Art.unitInner(s.look);
        n._l1 = n.querySelector('.u-l1'); n._l2 = n.querySelector('.u-l2'); n._up = n.querySelector('.u-up'); n._sw = n.querySelector('.u-sw');
        n._swing = 0; n._legs = true;
        rec.list.push(n);
      }
      for (let i = 0; i < t.units.length; i++) {
        const u = t.units[i], n = rec.list[i];
        // contatto con un palloncino: un saltello, niente di più
        const hop = !REDUCED && u.bump > 0 ? Math.sin((1 - u.bump / C.UNIT_BUMP_T) * Math.PI) * 3.5 : 0;
        n.setAttribute('transform', `translate(${u.x.toFixed(1)} ${(u.y - hop).toFixed(1)}) scale(${(u.face * UNIT_K).toFixed(2)} ${UNIT_K})`);
        if (REDUCED) continue;
        const ph = time * 15 + i * 1.7;
        if (u.walk) {
          // passo: gambe alternate e un piccolo su e giù
          const a = Math.sin(ph) * 30;
          n._l1.setAttribute('transform', `rotate(${a.toFixed(0)} -1.4 -4)`);
          n._l2.setAttribute('transform', `rotate(${(-a).toFixed(0)} 1.4 -4)`);
          n._up.setAttribute('transform', `translate(0 ${(-Math.abs(Math.cos(ph)) * 0.7).toFixed(2)})`);
          n._legs = true;
        } else {
          if (n._legs) { n._l1.removeAttribute('transform'); n._l2.removeAttribute('transform'); n._legs = false; }
          n._up.setAttribute('transform', `translate(0 ${(Math.sin(time * 3 + i * 2.1) * 0.45).toFixed(2)})`);
        }
        if (n._sw) {
          const k = n._swing > time ? 1 - (n._swing - time) / 0.18 : 1;
          n._sw.setAttribute('transform', k < 1 ? `rotate(${(-70 + 140 * k).toFixed(0)} 4.2 -6)` : '');
        }
      }
    }
    for (const k in unitNodes) if (!seen[k]) { unitNodes[k].g.remove(); unitNodes[k].flag.remove(); delete unitNodes[k]; }
  }

  // colpo di un soldatino: arco della spada (cavalieri) o raggio corto (astronauti), nodi riusati
  function strike(ev, time) {
    const dx = ev.tx - ev.x, dy = ev.ty - (ev.y - 6), a = Math.atan2(dy, dx);
    if (ev.look === 'astronauti') {
      let g = freeBeams.pop();
      if (!g) {
        g = svgEl('g', {}, L.fx);
        g._glow = svgEl('line', { stroke: 'rgba(125,255,234,.4)', 'stroke-width': 4.5, 'stroke-linecap': 'round' }, g);
        g._core = svgEl('line', { stroke: '#eafffb', 'stroke-width': 1.6, 'stroke-linecap': 'round' }, g);
      }
      const gx = ev.x + ev.face * Art.UNIT_GUN[0] * UNIT_K, gy = ev.y + Art.UNIT_GUN[1] * UNIT_K;
      for (const l of [g._glow, g._core]) { l.setAttribute('x1', gx.toFixed(1)); l.setAttribute('y1', gy.toFixed(1)); l.setAttribute('x2', ev.tx.toFixed(1)); l.setAttribute('y2', ev.ty.toFixed(1)); }
      g.style.display = ''; strikeCount++;
      tween(0.13, u => g.setAttribute('opacity', (1 - u * u).toFixed(2)), () => { g.style.display = 'none'; freeBeams.push(g); strikeCount--; });
      return;
    }
    let n = freeArcs.pop();
    if (!n) n = svgEl('path', { fill: 'none', stroke: '#ffffff', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, L.fx);
    const cx = ev.x + ev.face * 3, cy = ev.y - 7, r = 9;
    const a0 = a - 1.1, a1 = a + 1.1;
    n.setAttribute('d', `M${(cx + r * Math.cos(a0)).toFixed(1)} ${(cy + r * Math.sin(a0)).toFixed(1)} A${r} ${r} 0 0 1 ${(cx + r * Math.cos(a1)).toFixed(1)} ${(cy + r * Math.sin(a1)).toFixed(1)}`);
    n.style.display = ''; strikeCount++;
    tween(0.18, u => n.setAttribute('opacity', (1 - u).toFixed(2)), () => { n.style.display = 'none'; freeArcs.push(n); strikeCount--; });
    const rec = unitNodes[ev.spot];
    if (rec && rec.list[ev.i]) rec.list[ev.i]._swing = time + 0.18;
  }

  /* ---------- nemici ---------- */
  function getEnemyNode(boss, zep, mega, gift) {
    let g = boss || zep || gift ? null : freeEnemies.pop();
    if (!g) {
      g = svgEl('g', {}, L.enemies);
      g._wob = null;
    }
    if (zep) {
      g.innerHTML = Art.zepInner(skins);
      g._rot = g.querySelector('.z-rot');
      g._bar = svgEl('g', { transform: 'translate(0 -20)' }, g);
      svgEl('rect', { x: -15, y: 0, width: 30, height: 5, rx: 2.5, fill: 'rgba(0,0,0,.55)' }, g._bar);
      g._barF = svgEl('rect', { x: -14, y: 1, width: 28, height: 3, rx: 1.5, fill: '#7dff9a' }, g._bar);
      g._wob = null; g._pup = null;
    } else {
      g.innerHTML = mega ? Art.megaInner(skins) : gift ? Art.giftInner(skins) : Art.enemyInner(boss, skins);
      g._wob = g.querySelector('.e-wob');
      g._pup = g.querySelector('.e-pup');
    }
    g._tier = -1; g._boss = boss; g._zep = zep; g._mega = mega; g._gift = gift; g._hit = 0; g._burn = 0; g._cls = ''; g._from = null;
    g.style.display = '';
    return g;
  }
  function releaseEnemy(id) {
    const g = enemyNodes.get(id);
    if (!g) return;
    enemyNodes.delete(id);
    if (g._zep || g._gift) { g.remove(); return; }
    if (g._mega) { g.remove(); if (megaBar) { megaBar.remove(); megaBar = null; } return; }
    if (g._boss) { g.remove(); if (bossBar) { bossBar.remove(); bossBar = null; } return; }
    g.style.display = 'none';
    freeEnemies.push(g);
  }

  function renderEnemies(s, time) {
    const alive = new Set();
    for (const e of s.enemies) {
      if (!e.alive) continue;
      alive.add(e.id);
      let g = enemyNodes.get(e.id);
      if (!g) {
        g = getEnemyNode(e.boss, !!e.zep, !!e.mega, !!e.gift); enemyNodes.set(e.id, g);
        const f = kidFrom.get(e.id);
        if (f) { kidFrom.delete(e.id); if (!REDUCED) { g._from = f; g._born = time; } }
      }
      const k = e.mega ? 3.4 : e.boss ? 2.6 : e.gift ? 1.15 : 1;
      let x = e.x, y = e.y, extra = '';
      if (g._from) {
        // figlio di Zeppelin: rotola fuori dal pallone verso il suo posto sul percorso
        const u = Math.min(1, (time - g._born) / 0.4);
        if (u >= 1) g._from = null;
        else {
          const v = 1 - (1 - u) * (1 - u);
          x = g._from.x + (e.x - g._from.x) * v; y = g._from.y + (e.y - g._from.y) * v - Math.sin(u * Math.PI) * 12;
          extra = ` rotate(${(-360 * (1 - u)).toFixed(0)})`;
        }
      }
      g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k})${extra}`);
      const tier = e.boss ? 9 : Rules.tierOf(e.hp);
      const hit = g._hit > time;
      const cls = (e.mega ? 'boss mega' : e.boss ? 'boss' : e.gift ? 'gift' : e.zep ? 'zep' : 'tier-' + tier) + (hit ? ' hit' : '') + (g._burn > time ? ' burn' : '');
      if (g._cls !== cls) { g.setAttribute('class', cls); g._cls = cls; }
      if (e.zep) {
        // segue la direzione del percorso; verso sinistra si specchia per non finire a testa in giù
        const deg = Math.round(e.ang * 180 / Math.PI);
        const flip = Math.cos(e.ang) < -0.01 ? -1 : 1;
        const bob = REDUCED ? 0 : Math.sin(time * 3 + e.id) * 1.2;
        const key = deg + '|' + flip + '|' + bob.toFixed(1);
        if (g._rk !== key) { g._rot.setAttribute('transform', `translate(0 ${bob.toFixed(1)}) rotate(${deg}) scale(1 ${flip})`); g._rk = key; }
        g._barF.setAttribute('width', Math.max(0, 28 * e.hp / e.maxHp).toFixed(1));
        continue;
      }
      if (!REDUCED) {
        const w = Math.sin(time * 9 + e.id * 1.7) * 0.07;
        g._wob.setAttribute('transform', `scale(${(1 + w).toFixed(3)} ${(1 - w).toFixed(3)})`);
      }
      g._pup.setAttribute('transform', `translate(${(Math.cos(e.ang) * 1.2).toFixed(2)} ${(Math.sin(e.ang) * 1.2).toFixed(2)})`);
      if (e.mega) {
        // barra della vita in alto sulla mappa, con il nome e le due soglie delle fasi
        if (!megaBar) {
          // sottile e un po' trasparente: il Re passa proprio lì sotto all'inizio del percorso
          megaBar = svgEl('g', { class: 'mega-bar', opacity: 0.92 }, L.top);
          svgEl('rect', { x: 70, y: 3, width: 260, height: 15, rx: 7.5, fill: 'rgba(20,10,40,.75)', stroke: '#ffd23f', 'stroke-width': 1.2 }, megaBar);
          megaBar._f = svgEl('rect', { x: 72.5, y: 5.5, width: 255, height: 10, rx: 5, fill: '#b06bff' }, megaBar);
          C.MEGA_PHASES.forEach(f => svgEl('line', { x1: 72.5 + 255 * f, x2: 72.5 + 255 * f, y1: 5, y2: 16, stroke: '#ffd23f', 'stroke-width': 1.2 }, megaBar));
          const t = svgEl('text', { x: 200, y: 13.8, 'text-anchor': 'middle', fill: '#fff', 'font-size': 8.5 }, megaBar);
          t.textContent = 'Il Re dei Mostriciattoli';
        }
        megaBar._f.setAttribute('width', Math.max(0, 255 * e.hp / e.maxHp).toFixed(1));
      } else if (e.boss) {
        if (!bossBar) {
          bossBar = svgEl('g', {}, L.top);
          svgEl('rect', { x: -26, y: 0, width: 52, height: 7, rx: 3.5, fill: 'rgba(0,0,0,.55)' }, bossBar);
          bossBar._f = svgEl('rect', { x: -25, y: 1, width: 50, height: 5, rx: 2.5, fill: '#ff5fb0' }, bossBar);
        }
        bossBar.setAttribute('transform', `translate(${e.x.toFixed(1)} ${(e.y - 48).toFixed(1)})`);
        bossBar._f.setAttribute('width', Math.max(0, 50 * e.hp / e.maxHp).toFixed(1));
      }
    }
    for (const id of Array.from(enemyNodes.keys())) if (!alive.has(id)) releaseEnemy(id);
  }

  /* ---------- proiettili ---------- */
  function getProj(kind) {
    let g = freeProj[kind].pop();
    if (!g) {
      g = svgEl('g', {}, L.proj);
      if (kind === 'lob') {
        g._sh = svgEl('ellipse', { rx: 5, ry: 2.2, fill: 'rgba(0,0,0,.3)' }, L.shadows);
        g._b = svgEl('circle', { r: 5, fill: '#8a8f99', stroke: '#4a4f58', 'stroke-width': 1.5 }, g);
      } else {
        g._tr = svgEl('line', { 'stroke-linecap': 'round', stroke: kind === 'magic' ? 'rgba(190,140,255,.7)' : 'rgba(255,190,90,.75)' }, g);
        if (kind === 'magic') g._glow = svgEl('circle', { fill: 'rgba(155,89,255,.35)' }, g);
        g._b = svgEl('circle', { fill: kind === 'magic' ? '#efe0ff' : '#2b2f38', stroke: kind === 'magic' ? '#9b59ff' : '#ffb347', 'stroke-width': 1.5 }, g);
      }
    }
    g.style.display = '';
    if (g._sh) g._sh.style.display = '';
    g._kind = kind; g._px = null;
    return g;
  }
  function renderProjectiles(s) {
    const alive = new Set();
    for (const p of s.projectiles) {
      alive.add(p.id);
      let g = projNodes.get(p.id);
      if (!g) { g = getProj(p.kind); projNodes.set(p.id, g); g._b.setAttribute('r', p.size); if (g._glow) g._glow.setAttribute('r', p.size * 2); if (g._tr) g._tr.setAttribute('stroke-width', p.size * 1.3); }
      if (p.kind === 'lob') {
        const u = Math.min(1, p.t / p.dur);
        g._sh.setAttribute('cx', (p.sx + (p.tx - p.sx) * u).toFixed(1));
        g._sh.setAttribute('cy', (p.sy + (p.ty - p.sy) * u + 4).toFixed(1));
        g._b.setAttribute('cx', p.x.toFixed(1)); g._b.setAttribute('cy', p.y.toFixed(1));
      } else {
        const px = g._px == null ? p.x : g._px, py = g._py == null ? p.y : g._py;
        // scia: segmento dal punto di 2 frame fa
        const dx = p.x - px, dy = p.y - py, len = Math.hypot(dx, dy) || 1;
        const tl = Math.min(18, len * 3);
        g._tr.setAttribute('x1', (p.x - dx / len * tl).toFixed(1)); g._tr.setAttribute('y1', (p.y - dy / len * tl).toFixed(1));
        g._tr.setAttribute('x2', p.x.toFixed(1)); g._tr.setAttribute('y2', p.y.toFixed(1));
        g._b.setAttribute('cx', p.x.toFixed(1)); g._b.setAttribute('cy', p.y.toFixed(1));
        if (g._glow) { g._glow.setAttribute('cx', p.x.toFixed(1)); g._glow.setAttribute('cy', p.y.toFixed(1)); }
        g._px = p.x; g._py = p.y;
      }
    }
    for (const [id, g] of Array.from(projNodes.entries())) {
      if (alive.has(id)) continue;
      projNodes.delete(id);
      g.style.display = 'none';
      if (g._sh) g._sh.style.display = 'none';
      freeProj[g._kind].push(g);
    }
  }

  /* ---------- particelle e animazioni ---------- */
  function tween(dur, fn, done) { tweens.push({ t: 0, dur, fn, done }); }
  const MAX_PARTS = 160;
  function shard(x, y, color, speed, life) {
    if (parts.length >= MAX_PARTS) return;
    let n = freeShards.pop();
    if (!n) n = svgEl('rect', { width: 4, height: 2.6, x: -2, y: -1.3, rx: 0.8 }, L.fx);
    n.style.display = '';
    n.setAttribute('fill', color);
    const a = Math.random() * Math.PI * 2, v = speed * (0.6 + Math.random() * 0.6);
    parts.push({ n, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life, max: life, rot: Math.random() * 360, vr: (Math.random() - 0.5) * 720, shard: true });
  }
  // fiammella: cerchio che vola lungo il cono, cresce e passa dal giallo al rosso
  const MAX_FLAMES = 120;
  function flamePart(x, y, ang, spread, dist, life) {
    if (flameCount >= MAX_FLAMES) return;
    let n = freeFlames.pop();
    if (!n) n = svgEl('circle', { r: 2 }, L.fx);
    n.style.display = '';
    const a = ang + (Math.random() * 2 - 1) * spread, v = dist / life * (0.75 + Math.random() * 0.35);
    flameCount++;
    parts.push({ n, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, flame: true, r0: 2.6 + Math.random() * 2 });
  }

  function ring(x, y, r0, r1, color, dur, width) {
    const n = svgEl('circle', { cx: x, cy: y, r: r0, fill: 'none', stroke: color, 'stroke-width': width || 3 }, L.fx);
    tween(dur, u => { n.setAttribute('r', (r0 + (r1 - r0) * u).toFixed(1)); n.setAttribute('opacity', (1 - u).toFixed(2)); }, () => n.remove());
  }
  function ghost(x, y, r, color, dur, rise) {
    const n = svgEl('circle', { cx: x, cy: y, r, fill: color, opacity: 0.7 }, L.fx);
    tween(dur, u => { n.setAttribute('r', (r * (rise ? 1 - u * 0.8 : 1 + u * 0.9)).toFixed(1)); n.setAttribute('cy', (y - (rise ? u * 18 : 0)).toFixed(1)); n.setAttribute('opacity', (0.7 * (1 - u)).toFixed(2)); }, () => n.remove());
  }
  // palloncino di festa che vola via in alto (solo effetto, non è un nemico)
  function balloonUp(x, y, color, dur) {
    const g = svgEl('g', {}, L.top);
    svgEl('path', { d: 'M0 7 q2 4 0 8', stroke: 'rgba(255,255,255,.7)', 'stroke-width': 1, fill: 'none' }, g);
    svgEl('ellipse', { rx: 6, ry: 7.5, fill: color, stroke: 'rgba(0,0,0,.3)', 'stroke-width': 1 }, g);
    svgEl('ellipse', { cx: -2, cy: -3, rx: 1.8, ry: 1.2, fill: 'rgba(255,255,255,.6)' }, g);
    const drift = (Math.random() - 0.5) * 40;
    tween(dur, u => g.setAttribute('transform', `translate(${(x + drift * u + Math.sin(u * 9) * 4).toFixed(1)} ${(y - u * (y + 30)).toFixed(1)})`), () => g.remove());
  }
  function floatText(x, y, txt, color, size) {
    const n = svgEl('text', { x, y, 'text-anchor': 'middle', fill: color || '#ffd23f', 'font-size': size || 13 }, L.top);
    n.textContent = txt;
    tween(1.1, u => { n.setAttribute('y', (y - u * 22).toFixed(1)); n.setAttribute('opacity', u < 0.7 ? 1 : ((1 - u) / 0.3).toFixed(2)); }, () => n.remove());
  }
  function bolt(x, y) {
    let d = `M${(x + (Math.random() - 0.5) * 60).toFixed(0)} -10`;
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const px = x + (1 - u) * (Math.random() - 0.5) * 40, py = -10 + (y + 10) * u;
      d += ` L${px.toFixed(0)} ${py.toFixed(0)}`;
    }
    const n = svgEl('path', { d, fill: 'none', stroke: '#fff7b0', 'stroke-width': 3.5, 'stroke-linejoin': 'round' }, L.top);
    const n2 = svgEl('path', { d, fill: 'none', stroke: '#ffd23f', 'stroke-width': 8, opacity: 0.4, 'stroke-linejoin': 'round' }, L.top);
    tween(0.4, u => { n.setAttribute('opacity', (1 - u).toFixed(2)); n2.setAttribute('opacity', (0.4 * (1 - u)).toFixed(2)); }, () => { n.remove(); n2.remove(); });
  }
  // fulmine della Tesla: spezzata frastagliata dalla sfera attraverso tutti i nemici colpiti
  function chainBolt(pts, level) {
    let d = '';
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      if (!i) { d = `M${x.toFixed(1)} ${y.toFixed(1)}`; continue; }
      const [px, py] = pts[i - 1];
      const dx = x - px, dy = y - py, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      const k = Math.max(2, Math.round(len / 14));
      for (let j = 1; j < k; j++) {
        const u = j / k, o = (Math.random() * 2 - 1) * Math.min(7, len / 6);
        d += ` L${(px + dx * u + nx * o).toFixed(1)} ${(py + dy * u + ny * o).toFixed(1)}`;
      }
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    const g = svgEl('g', { class: 'chain' }, L.top);
    svgEl('path', { d, fill: 'none', stroke: '#1f8fff', 'stroke-width': 7 + level, opacity: 0.35, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
    svgEl('path', { d, fill: 'none', stroke: '#6fd0ff', 'stroke-width': 3.5 + level * 0.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
    svgEl('path', { d, fill: 'none', stroke: '#ffffff', 'stroke-width': 1.6 + level * 0.3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, g);
    for (let i = 1; i < pts.length; i++) svgEl('circle', { cx: pts[i][0], cy: pts[i][1], r: 5, fill: 'rgba(190,235,255,.7)' }, g);
    tween(0.15, u => g.setAttribute('opacity', (1 - u * u).toFixed(2)), () => g.remove());
  }

  function rangePulse(spot, type, level) {
    const sp = mp.spots[spot];
    const r = Math.min(C.TOWERS[type].levels[level - 1].range, 150);
    const n = svgEl('circle', { class: 'range', cx: sp.x, cy: sp.y, r }, L.ranges);
    tween(1.3, u => { n.setAttribute('r', (r * (0.55 + 0.45 * Math.min(1, u * 2.2))).toFixed(1)); n.setAttribute('opacity', (u < 0.6 ? 1 : (1 - u) / 0.4).toFixed(2)); }, () => n.remove());
  }
  function bounceTower(spot) {
    const node = towerNodes[spot];
    if (!node || REDUCED) return;
    tween(0.45, u => {
      const k = u < 0.5 ? 0.3 + 1.6 * u * 1.75 : 1 + Math.sin((u - 0.5) * Math.PI * 2) * 0.12 * (1 - u);
      node._in.setAttribute('transform', `scale(${Math.min(1.3, k).toFixed(3)})`);
    }, () => node._in.removeAttribute('transform'));
  }
  function shakeCastle() {
    if (REDUCED) return;
    tween(0.4, u => castleNode.setAttribute('transform', `translate(${(castleNode._x + Math.sin(u * 40) * 3 * (1 - u)).toFixed(1)} ${castleNode._y})`), () => castleNode.setAttribute('transform', `translate(${castleNode._x} ${castleNode._y})`));
  }

  // effetti per gli eventi delle regole
  function fx(ev, s, time) {
    switch (ev.type) {
      case 'spawn': if (ev.kid) kidFrom.set(ev.id, { x: ev.fromX, y: ev.fromY }); break;
      case 'gift': {
        // il pacco si apre: anello d'oro, nastri e il nome del premio
        ring(ev.x, ev.y, 6, 46, '#ffd23f', 0.6, 5);
        floatText(clamp(ev.x, 80, 320), clamp(ev.y - 16, 24, 280), GIFT_TXT[ev.prize] || 'REGALO!', '#fff8b0', 15);
        if (!REDUCED) for (let i = 0; i < 24; i++) shard(ev.x, ev.y, ['#ffd23f', '#ff4d6d', '#fff', '#e0283c'][i % 4], 120, 0.9);
        break;
      }
      case 'megaPhase': {
        // il Re chiama gli Zeppelin: anello d'oro attorno a lui e alla grotta
        ring(ev.x, ev.y, 20, 80, '#ffd23f', 0.7, 5);
        const st = edgePoint(false);
        ring(st.x, st.y, 6, 40, '#b06bff', 0.6, 4);
        floatText(200, 50, 'Il Re chiama gli Zeppelin!', '#ffe98a', 15);
        break;
      }
      case 'strike': strike(ev, time); break;
      case 'unitOut': if (!REDUCED) { const sp = mp.spots[ev.spot]; ring(sp.x, sp.y + C.UNIT_DOOR, 2, 10, '#e8dcc0', 0.3, 2); } break;
      case 'chain': {
        const sp = mp.spots[ev.spot];
        chainBolt([[sp.x, sp.y + Art.TESLA_ORB]].concat(ev.pts), ev.level);
        if (!REDUCED) ghost(sp.x, sp.y + Art.TESLA_ORB, 7 + ev.level, '#bfe8ff', 0.2, false);
        break;
      }
      case 'flame': {
        const node = towerNodes[ev.spot];
        if (node) node._flameUntil = time + 0.3;
        if (REDUCED) break;
        const sp = mp.spots[ev.spot], n = Art.FLAME_NOZZLE(ev.level) + 4;
        const L = C.TOWERS.fiamma.levels[ev.level - 1];
        const x = sp.x + Math.cos(ev.ang) * n, y = sp.y + Math.sin(ev.ang) * n;
        for (let i = 0; i < 5; i++) flamePart(x, y, ev.ang, L.cone * 0.8, ev.range - n + 6, 0.34);
        break;
      }
      case 'pop': {
        if (ev.zep) {
          // grande scoppio: anello, coriandoli e "POP!"
          ring(ev.x, ev.y, 8, 60, '#ffd23f', 0.5, 5);
          ghost(ev.x, ev.y, 22, '#9fb6dd', 0.35, false);
          floatText(ev.x, ev.y - 14, 'POP!', '#fff', 22);
          if (!REDUCED) for (let i = 0; i < 26; i++) shard(ev.x, ev.y, ['#7f9cc9', '#ffd23f', '#ff5a5a', '#fff'][i % 4], 130, 0.9);
          break;
        }
        if (ev.mega) {
          // il Re scoppia in una pioggia di palloncini e coriandoli
          ring(ev.x, ev.y, 14, 140, '#ffd23f', 0.9, 6);
          floatText(200, 120, 'IL RE È SCOPPIATO!', '#fff', 22);
          if (REDUCED) { ghost(ev.x, ev.y, 34, '#b06bff', 0.4, false); break; }
          for (let i = 0; i < 70; i++) shard(ev.x, ev.y, ['#ffd23f', '#ff5fb0', '#3e9bff', '#4cd964', '#b06bff', '#fff'][i % 6], 170, 1.5);
          for (let i = 0; i < 16; i++) balloonUp(ev.x + (Math.random() - 0.5) * 70, ev.y + (Math.random() - 0.5) * 30, TIER_COL[i % TIER_COL.length], 1.4 + Math.random() * 0.8);
          break;
        }
        const col = ev.boss ? '#ff5fb0' : TIER_COL[ev.tier] || '#fff';
        if (REDUCED) { ghost(ev.x, ev.y, ev.boss ? 24 : 9, col, 0.3, false); break; }
        const n = ev.boss ? 40 : 8;
        for (let i = 0; i < n; i++) shard(ev.x, ev.y, i % 3 === 0 ? '#fff' : (ev.boss ? ['#ffd23f', '#3e9bff', '#4cd964', '#ff5fb0'][i % 4] : col), ev.boss ? 140 : 80, ev.boss ? 1.2 : 0.55);
        ghost(ev.x, ev.y, ev.boss ? 26 : 10, col, 0.28, false);
        if (ev.boss) { ring(ev.x, ev.y, 10, 90, '#ffd23f', 0.7, 5); floatText(ev.x, ev.y - 10, 'BOSS SCOPPIATO!', '#fff', 16); }
        else if (Math.random() < 0.18) floatText(ev.x, ev.y - 6, 'POP!', '#fff', 11);
        break;
      }
      case 'layer': {
        if (REDUCED) break;
        const col = TIER_COL[ev.tier] || '#fff';
        for (let i = 0; i < 4; i++) shard(ev.x, ev.y, col, 60, 0.4);
        break;
      }
      case 'hurt': { const g = enemyNodes.get(ev.id); if (g) { if (ev.burn) g._burn = time + 0.25; else g._hit = time + 0.07; } break; }
      case 'fire': {
        if (REDUCED) break;
        const f = svgEl('circle', { cx: ev.x, cy: ev.y, r: 3 + ev.level, fill: ev.tower === 'mago' ? '#d9b8ff' : '#ffe98a' }, L.fx);
        tween(0.12, u => { f.setAttribute('r', ((3 + ev.level) * (1 + u)).toFixed(1)); f.setAttribute('opacity', (1 - u).toFixed(2)); }, () => f.remove());
        const node = towerNodes[ev.spot];
        if (node && node._tur && ev.tower === 'cannone') {
          const deg = Math.round(ev.ang * 180 / Math.PI);
          tween(0.12, u => node._tur.setAttribute('transform', `rotate(${deg}) translate(${(-3 * (1 - u)).toFixed(1)} 0)`));
        }
        break;
      }
      case 'hit': if (!REDUCED) ring(ev.x, ev.y, 2, 9, ev.kind === 'magic' ? '#d9b8ff' : '#fff2b0', 0.18, 2); break;
      case 'splash': ring(ev.x, ev.y, 4, ev.r, '#e0c49a', 0.35, 4); if (!REDUCED) for (let i = 0; i < 5; i++) shard(ev.x, ev.y, '#8a6a4a', 70, 0.4); break;
      case 'leak': {
        const g = enemyNodes.get(ev.id);
        if (ev.gift) {
          // il regalo non entra nel castello: vola via salutando, niente cuori persi
          if (g) releaseEnemy(ev.id);
          if (!REDUCED) balloonUp(castleNode._x, castleNode._y - 10, '#ffd23f', 1.4);
          floatText(castleNode._x, castleNode._y - 30, 'Ciao!', '#fff8b0', 14);
          break;
        }
        ghost(castleNode._x, castleNode._y - 6, ev.boss || ev.zep ? 24 : 10, ev.boss ? '#ff5fb0' : ev.zep ? '#9fb6dd' : '#bbb', 0.8, true);
        floatText(castleNode._x, castleNode._y - 30, '−' + (ev.cost || 1) + ' ♥', '#ff8aa0', 14);
        shakeCastle();
        if (g) releaseEnemy(ev.id);
        break;
      }
      case 'build': case 'upgrade':
        rangePulse(ev.spot, ev.tower, ev.level || 1);
        bounceTower(ev.spot);
        if (!REDUCED) { const sp = mp.spots[ev.spot]; for (let i = 0; i < 10; i++) shard(sp.x, sp.y, ev.type === 'build' ? '#d8c08a' : '#ffd23f', 70, 0.6); }
        if (ev.type === 'upgrade') { const sp = mp.spots[ev.spot]; floatText(sp.x, sp.y - 26, 'Livello ' + ev.level + '!', '#ffd23f', 13); }
        break;
      case 'zap': bolt(ev.x, ev.y); break;
      case 'bomb': case 'super': break;
      case 'bonus': floatText(200, 40, '+' + ev.bolts + ' bullone', '#ffd23f', 14); break;
    }
  }

  function bombAt(x, y) { ring(x, y, 6, 40, '#ff8c1a', 0.5, 6); ghost(x, y, 16, '#ffd23f', 0.4, false); }

  function render(s, dt, time) {
    if (!svg) return;
    updateSpots(s);
    syncTowers(s, time);
    syncUnits(s, time);
    renderEnemies(s, time);
    renderProjectiles(s);
    // particelle
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.flame) {
        if (p.life <= 0) { p.n.style.display = 'none'; freeFlames.push(p.n); flameCount--; parts.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt - 8 * dt;
        const u = 1 - p.life / p.max;
        p.n.setAttribute('cx', p.x.toFixed(1)); p.n.setAttribute('cy', p.y.toFixed(1));
        p.n.setAttribute('r', (p.r0 * (1 + u * 2.4)).toFixed(1));
        p.n.setAttribute('fill', u < 0.25 ? '#fff3a0' : u < 0.55 ? '#ffc23a' : '#ff6a1f');
        p.n.setAttribute('opacity', (0.95 * (1 - u * u * u)).toFixed(2));
        continue;
      }
      if (p.life <= 0) { p.n.style.display = 'none'; freeShards.push(p.n); parts.splice(i, 1); continue; }
      p.vy += 160 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      p.n.setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${p.rot.toFixed(0)})`);
      p.n.setAttribute('opacity', Math.min(1, p.life / p.max * 2).toFixed(2));
    }
    for (let i = tweens.length - 1; i >= 0; i--) {
      const t = tweens[i];
      t.t += dt;
      const u = Math.min(1, t.t / t.dur);
      t.fn(u);
      if (u >= 1) { tweens.splice(i, 1); if (t.done) t.done(); }
    }
  }

  function clearDynamic() {
    for (const id of Array.from(enemyNodes.keys())) releaseEnemy(id);
    for (const [, g] of projNodes) { g.style.display = 'none'; if (g._sh) g._sh.style.display = 'none'; freeProj[g._kind].push(g); }
    projNodes.clear();
    kidFrom.clear();
    lastMarker = '';
  }

  function setSkins(list) { skins = list || []; }
  function cheer(name) { if (friendNode) floatText(friendNode._x, friendNode._y - 22, 'Forza ' + name + '!', '#fff8b0', 11); }
  function liveCounts() { return { enemies: enemyNodes.size, proj: projNodes.size, parts: parts.length, flames: flameCount, chains: L.top ? L.top.querySelectorAll('.chain').length : 0, megaBar: !!megaBar, friend: !!friendNode,
    units: L.units ? L.units.querySelectorAll('.unit').length : 0, strikes: strikeCount }; }

  // anteprima piccola della mappa (schermata mondi)
  function thumb(m) {
    const t = Rules.getMap(m);
    const d = pathD(t.def.path);
    const R = seeded(1234 + m * 99);
    let deco = '';
    for (let i = 0, k = 0; i < 200 && k < 9; i++) {
      const x = 10 + R() * 380, y = 10 + R() * 280;
      if (Rules.distToPath(t.path, x, y) < 34) continue;
      deco += Art.deco(t.def.theme, x, y, 1.3, R()); k++;
    }
    return `<svg class="thumb ${t.def.theme}" viewBox="0 0 400 300"><rect width="400" height="300" style="fill:var(--ground)"/>${deco}` +
      `<path d="${d}" fill="none" style="stroke:var(--path-edge)" stroke-width="56" stroke-linejoin="round"/><path d="${d}" fill="none" style="stroke:var(--path)" stroke-width="46" stroke-linejoin="round"/>` +
      (t.def.theme === 't-nuvole' ? ['#ff6b6b', '#ffa94d', '#ffe066', '#69db7c', '#4dabf7', '#b197fc'].map((c, i) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${40 - i * 6.5}" stroke-linejoin="round"/>`).join('') : '') +
      t.spots.map(s => `<circle cx="${s.x}" cy="${s.y}" r="20" style="fill:var(--stone);stroke:var(--stone-edge)" stroke-width="4"/>`).join('') + '</svg>';
  }

  return { build, render, fx, bombAt, clearDynamic, setSkins, cheer, liveCounts, thumb, castlePos: () => castleNode ? { x: castleNode._x, y: castleNode._y } : null };
})();
