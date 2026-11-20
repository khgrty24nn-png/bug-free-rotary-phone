/* ============================================================
   85-ui.js — menu: home, mondi, preparazione, garage, trofei, papà.
   ============================================================ */
const UI = (function () {
  const C = Rules.C;
  const TOPIC_DESC = [
    'Le tabelline dal 2 al 10. Scegli tu quali allenare!',
    'Moltiplicazioni per 10 e per 100, il doppio, e numeri più grandi.',
    'Numeri fino a 9.999: ordinare, confrontare, migliaia e centinaia.',
    'Metà, terzi, quarti: numeratore, denominatore, frazione di un numero.',
    'Pizze, barrette e cioccolata: che frazione vedi?',
    'Problemi con figurine, biglie, caramelle… e ragni!',
    'Il gran finale: un po\' di tutto, dalle tabelline ai problemi. E alla fine arriva il Re dei Mostriciattoli!'
  ];
  const SHOP = [
    { id: 'catapulta', kind: 'tower', name: 'Catapulta', price: 60, desc: 'Lancia sassi che colpiscono tanti mostri insieme.' },
    { id: 'mago', kind: 'tower', name: 'Mago', price: 100, desc: 'Arriva su tutta la mappa, ma fa poco male.' },
    { id: 'fiamma', kind: 'tower', name: 'Lanciafiamme', price: 160, desc: 'Da vicino brucia tutti i mostri davanti a sé. Fortissimo nelle curve!' },
    { id: 'tesla', kind: 'tower', name: 'Torre Tesla', price: 220, desc: 'Un fulmine che salta da un mostro all\'altro: ne colpisce 5 insieme!' },
    { id: 'caserma', kind: 'tower', name: 'Caserma', price: 180, desc: 'Manda soldatini sul percorso: cavalieri o astronauti, scegli tu!' },
    { id: 'torre', kind: 'perk', name: 'Torre in regalo', price: 50, desc: 'Un Cannone già pronto all\'inizio di ogni mondo.' },
    { id: 'super', kind: 'perk', name: 'Super carico', price: 70, desc: 'Il Super Fulmine parte già mezzo carico.' },
    { id: 'cuori', kind: 'perk', name: 'Cuori extra', price: 90, desc: 'Inizi ogni mondo con 2 cuori in più.' },
    { id: 'cannone-oro', kind: 'skin', name: 'Cannone d\'oro', price: 40, desc: 'Brilla come un tesoro.', tower: 'cannone' },
    { id: 'catapulta-oro', kind: 'skin', name: 'Catapulta rosa', price: 40, desc: 'La più bella del regno.', tower: 'catapulta' },
    { id: 'mago-oro', kind: 'skin', name: 'Mago della notte', price: 40, desc: 'Cappello blu notte.', tower: 'mago' },
    { id: 'occhiali', kind: 'skin', name: 'Mostri con occhiali', price: 30, desc: 'I mostriciattoli si mettono gli occhiali da sole.' },
    { id: 'cappellino', kind: 'skin', name: 'Mostri in festa', price: 30, desc: 'Cappellini da festa per tutti!' },
    // pezzo segreto: non si compra, si trova in un Palloncino Regalo (nel Garage compare solo quando è tuo)
    { id: 'cannone-arcobaleno', kind: 'skin', secret: true, name: 'Cannone arcobaleno', price: 0, desc: 'Pezzo segreto trovato in un Palloncino Regalo!', tower: 'cannone' }
  ];
  const MONDI = Array.from({ length: MONDI_N }, (_, i) => i + 1);
  const BADGES = [
    { id: 'b1', name: 'Primo boss', desc: 'Scoppia un boss', ok: () => SAVE.totals.bosses >= 1 },
    { id: 'b2', name: 'Cento pop', desc: 'Scoppia 100 mostri', ok: () => SAVE.totals.popped >= 100 },
    { id: 'b3', name: 'Mille pop', desc: 'Scoppia 1.000 mostri', ok: () => SAVE.totals.popped >= 1000 },
    { id: 'b4', name: 'Architetto', desc: 'Costruisci 50 torri', ok: () => SAVE.totals.built >= 50 },
    { id: 'b5', name: 'Cervellone', desc: '500 risposte giuste', ok: () => SAVE.totals.right >= 500 },
    { id: 'b6', name: 'Re delle tabelline', desc: 'Oro nel Mondo 1', ok: () => SAVE.medals[1] === 3 },
    { id: 'b7', name: 'Giramondo', desc: 'Vinci tutti i 7 mondi', ok: () => MONDI.every(m => SAVE.medals[m]) },
    { id: 'b8', name: 'Tutto oro', desc: 'Oro in tutti i mondi', ok: () => MONDI.every(m => SAVE.medals[m] === 3) },
    { id: 'b9', name: 'Re dei Mostriciattoli', desc: 'Batti il Re dei Mostriciattoli', ok: () => SAVE.totals.megas >= 1 },
    { id: 'b10', name: 'Cacciatore di regali', desc: 'Apri 5 Palloncini Regalo', ok: () => SAVE.totals.gifts >= 5 }
  ];

  let setupMondo = 1;

  function refreshBolts() { $$('.js-bolts').forEach(b => { b.textContent = SAVE.bolts; }); }

  /* ---------- home ---------- */
  function home() {
    Game.stop();
    refreshBolts();
    $$('.js-name').forEach(n => { n.textContent = SAVE.name; });
    // il castello della home cresce con l'avventura (bandierine dei mondi vinti, Re amico dopo averlo battuto)
    $('#logo').innerHTML = Art.logo({ medals: SAVE.medals, friend: SAVE.totals.megas >= 1, name: SAVE.name });
    const cont = $('.js-continue');
    if (SAVE.run && SAVE.run.snap) {
      cont.hidden = false;
      cont.textContent = 'Continua: Mondo ' + SAVE.run.mondo + ', ondata ' + (SAVE.run.snap.wave + 1);
    } else cont.hidden = true;
    $('.js-popped').textContent = SAVE.totals.popped ? 'Mostriciattoli scoppiati: ' + Questions.fmt(SAVE.totals.popped) : '';
    Results.syncSoundBtn();
    showScreen('scr-home');
  }

  /* ---------- mondi ---------- */
  function mondi() {
    refreshBolts();
    const grid = $('#mondi-grid');
    grid.innerHTML = '';
    // il prossimo mondo da giocare: il primo aperto senza medaglia; in una nuova avventura, l'ultimo aperto
    let nextM = 0;
    for (let m = 1; m <= SAVE.unlocked && !nextM; m++) if (!SAVE.medals[m]) nextM = m;
    if (!nextM && SAVE.totals.adventures > 0 && SAVE.unlocked < MONDI_N) nextM = SAVE.unlocked;
    for (let m = 1; m <= MONDI_N; m++) {
      const locked = m > SAVE.unlocked;
      const finale = m === MONDI_N;
      const b = h('button', 'mondo-card' + (finale ? ' finale' : '') + (locked ? ' locked' : ''));
      if (m === nextM) b.classList.add('next');
      b.innerHTML = MapView.thumb(m) +
        `<div class="info">${finale ? '<div class="fin">Gran finale</div>' : ''}<div class="n">Mondo ${m}</div><div class="t">${esc(Questions.TOPICS[m - 1])} · ${esc(Rules.MAPS[m - 1].name)}</div></div>` +
        (SAVE.medals[m] ? `<div class="medal">${Art.medal(SAVE.medals[m])}</div>` : '') +
        (locked ? `<div class="lock">${Art.ICONS.lock}<span>Vinci il mondo ${m - 1}</span></div>` : '');
      b.setAttribute('aria-label', 'Mondo ' + m + (locked ? ' (bloccato)' : ''));
      if (!locked) b.addEventListener('click', () => { Snd.click(); setup(m); });
      else b.addEventListener('click', () => toast('Prima vinci il Mondo ' + (m - 1) + '!'));
      grid.appendChild(b);
    }
    renderRestart();
    showScreen('scr-mondi');
  }

  // "Nuova avventura": si riparte dal Mondo 1 (mondi da sbloccare di nuovo). Restano torri, stili, aiuti,
  // bulloni, medaglie, trofei e statistiche. Due tocchi per confermare, come "Cancella i progressi".
  let restartArmed = false;
  function renderRestart() {
    let box = $('#mondi-restart');
    if (!box) { box = h('div', 'restart'); box.id = 'mondi-restart'; $('#mondi-grid').after(box); }
    restartArmed = false;
    box.hidden = SAVE.unlocked <= 1;
    box.innerHTML = '<button class="btn ghost js-restart-adv">Nuova avventura</button>' +
      '<p>Ricomincia dal Mondo 1. Torri, stili, bulloni, medaglie e trofei restano tuoi.</p>';
    $('.js-restart-adv', box).addEventListener('click', e => {
      const b = e.currentTarget;
      if (!restartArmed) { restartArmed = true; b.textContent = 'Sicuro? Tocca ancora'; b.classList.add('armed'); Snd.click(); return; }
      SAVE.unlocked = 1; SAVE.run = null; SAVE.totals.adventures++;
      persist(); Snd.init(); Snd.trumpet();
      toast('Nuova avventura! Si riparte dal Mondo 1.');
      mondi();
    });
  }

  /* ---------- preparazione ---------- */
  function setup(m) {
    setupMondo = m;
    $('#setup-title').textContent = 'Mondo ' + m;
    $('#setup-card').innerHTML = MapView.thumb(m) + `<div><b>${esc(Questions.TOPICS[m - 1])}</b><p>${esc(TOPIC_DESC[m - 1])}</p></div>`;
    let how = $('#setup-how');
    if (!how) { how = h('div', 'how'); how.id = 'setup-how'; $('#setup-card').after(how); }
    how.hidden = SAVE.totals.waves >= 3;
    how.innerHTML = '<h3>Come si gioca</h3><ol><li><b>Rispondi</b> alle domande: niente fretta!</li><li>Ogni risposta giusta <b>costruisce o potenzia</b> una torre.</li><li>Le torri <b>sparano da sole</b> ai mostriciattoli.</li><li>Con 12 risposte giuste si carica il <b>SUPER</b>: toccalo!</li></ol>';
    // tabelline scelte da papà: nel Mondo 1 e nel finale (che ha anche le tabelline)
    $('#setup-tables').hidden = m !== 1 && m !== MONDI_N;
    if (!$('#setup-tables').hidden) renderTables();
    SAVE.team = teamFor(SAVE);
    renderTeam();
    showScreen('scr-setup');
  }

  // "La tua squadra": fino a TEAM_MAX torri possedute, tocca per togliere/aggiungere
  const TEAM_LABEL = { fiamma: 'Lancia&shy;fiamme' };
  function renderTeam() {
    const box = $('#setup-team');
    box.innerHTML = '';
    const team = SAVE.team;
    $('#team-count').textContent = team.length + '/' + C.TEAM_MAX;
    C.TOWER_ORDER.forEach(t => {
      const own = SAVE.owned.indexOf(t) >= 0, on = team.indexOf(t) >= 0;
      const b = h('button', 'team-item' + (own ? '' : ' off') + (on ? ' on' : ''),
        Art.towerIcon(t, SAVE.equipped, 1, SAVE.caserma) + '<span>' + (TEAM_LABEL[t] || esc(C.TOWERS[t].name)) + '</span>' +
        (own ? (t === 'caserma' ? '<small>' + SAVE.caserma + '</small>' : '') : '<small>nel garage</small>'));
      b.dataset.type = t;
      b.setAttribute('aria-pressed', on);
      b.addEventListener('click', () => {
        if (!own) { toast('La trovi nel Garage!'); return; }
        if (on) {
          if (team.length === 1) { toast('Almeno una torre!'); return; }
          team.splice(team.indexOf(t), 1);
        } else {
          if (team.length >= C.TEAM_MAX) { toast('Al massimo ' + C.TEAM_MAX + ' torri: togline una!'); return; }
          team.push(t);
        }
        SAVE.team = cleanTeam(team, SAVE.owned);
        Snd.click(); persist(); renderTeam();
      });
      box.appendChild(b);
    });
  }
  function renderTables() {
    const g = $('#tables-grid');
    g.innerHTML = '';
    ALL_TABLES.forEach(n => {
      const on = SAVE.settings.tables.indexOf(n) >= 0;
      const b = h('button', 'tbl' + (on ? ' on' : ''), '×' + n);
      b.setAttribute('aria-pressed', on);
      b.addEventListener('click', () => {
        const t = SAVE.settings.tables;
        const i = t.indexOf(n);
        if (i >= 0) { if (t.length === 1) { toast('Almeno una tabellina!'); return; } t.splice(i, 1); } else t.push(n);
        t.sort((a, b2) => a - b2);
        Snd.click(); persist(); renderTables();
      });
      g.appendChild(b);
    });
  }

  /* ---------- garage ---------- */
  function owns(it) {
    if (it.kind === 'tower') return SAVE.owned.indexOf(it.id) >= 0;
    if (it.kind === 'perk') return SAVE.perks.indexOf(it.id) >= 0;
    return SAVE.skins.indexOf(it.id) >= 0;
  }
  function itemPreview(it) {
    if (it.kind === 'tower') return Art.towerIcon(it.id, SAVE.equipped, 2, SAVE.caserma).replace('<svg', '<svg class="prev"');
    if (it.kind === 'skin' && it.tower) return Art.towerIcon(it.tower, [it.id], 2).replace('<svg', '<svg class="prev"');
    if (it.kind === 'skin') return `<svg class="prev" viewBox="-16 -24 32 40"><g class="tier-1">${Art.enemyInner(false, [it.id])}</g></svg>`;
    if (it.id === 'cuori') return `<svg class="prev" viewBox="0 0 24 22">${Art.ICONS.heart.replace(/<\/?svg[^>]*>/g, '')}</svg>`;
    if (it.id === 'super') return Art.ICONS.zap.replace('<svg', '<svg class="prev"');
    return Art.towerIcon('cannone', SAVE.equipped, 1).replace('<svg', '<svg class="prev"');
  }
  function garage() {
    refreshBolts();
    const box = $('#garage');
    box.innerHTML = '';
    const groups = [['tower', 'Torri nuove'], ['perk', 'Aiuti di partenza'], ['skin', 'Stili']];
    for (const [kind, title] of groups) {
      box.appendChild(h('h3', '', title));
      const grid = h('div', 'shop-grid');
      SHOP.filter(it => it.kind === kind && (!it.secret || owns(it))).forEach(it => {
        const have = owns(it);
        const card = h('div', 'item' + (have ? ' owned' : ''));
        card.dataset.id = it.id;
        card.innerHTML = itemPreview(it) + `<div class="nm">${esc(it.name)}</div><div class="ds">${esc(it.desc)}</div>`;
        if (have && it.kind === 'skin') {
          const on = skinOn(it.id);
          const b = h('button', 'btn ' + (on ? 'green' : ''), on ? 'Attivo ✓' : 'Usa');
          b.addEventListener('click', () => {
            const i = SAVE.equipped.indexOf(it.id);
            if (i >= 0) SAVE.equipped.splice(i, 1); else SAVE.equipped.push(it.id);
            Snd.click(); persist(); garage();
          });
          card.appendChild(b);
        } else if (have) {
          card.appendChild(h('div', 'tag', 'Già tuo ✓'));
        } else {
          const needTower = it.kind === 'skin' && it.tower && SAVE.owned.indexOf(it.tower) < 0;
          const b = h('button', 'btn orange', `${it.price} <span class="ico-bolt">${Art.ICONS.bolt}</span>`);
          b.disabled = SAVE.bolts < it.price || needTower;
          b.addEventListener('click', () => buy(it));
          card.appendChild(b);
          if (needTower) card.appendChild(h('div', 'need', 'Prima compra la torre'));
          else if (SAVE.bolts < it.price) card.appendChild(h('div', 'need', 'Ti mancano ' + (it.price - SAVE.bolts) + ' bulloni'));
        }
        grid.appendChild(card);
      });
      box.appendChild(grid);
      if (kind === 'tower') box.appendChild(looksBox());
    }
    showScreen('scr-garage');
  }

  // Soldati della Caserma: due tasti grandi con i due aspetti (cambia anche come combattono)
  const LOOK_INFO = {
    cavalieri: { name: 'Cavalieri', line: 'Spada e scudo: colpiscono forte, da vicino.' },
    astronauti: { name: 'Astronauti', line: 'Pistola a raggi: sparano da lontano.' }
  };
  function looksBox() {
    const own = SAVE.owned.indexOf('caserma') >= 0;
    const box = h('div', 'looks-box' + (own ? '' : ' off'));
    box.id = 'caserma-looks';
    box.innerHTML = '<h3>Soldati della Caserma</h3><p>I cavalieri colpiscono forte da vicino, gli astronauti sparano da lontano.' +
      (own ? ' Tocca chi vuoi mandare in battaglia!' : ' Compra la Caserma per sceglierli.') + '</p>';
    const row = h('div', 'looks');
    Object.keys(LOOK_INFO).forEach(k => {
      const on = SAVE.caserma === k;
      const b = h('button', 'look-btn' + (on ? ' on' : ''), Art.unitIcon(k) + `<b>${LOOK_INFO[k].name}</b><small>${LOOK_INFO[k].line}</small>`);
      b.dataset.look = k;
      b.setAttribute('aria-pressed', on);
      b.disabled = !own;
      b.addEventListener('click', () => {
        if (SAVE.caserma === k) return;
        SAVE.caserma = k; persist(); Snd.click();
        toast(k === 'astronauti' ? 'Astronauti pronti al lancio!' : 'Cavalieri pronti alla battaglia!');
        garage();
      });
      row.appendChild(b);
    });
    box.appendChild(row);
    return box;
  }
  function buy(it) {
    if (SAVE.bolts < it.price || owns(it)) return;
    SAVE.bolts -= it.price;
    if (it.kind === 'tower') {
      SAVE.owned = C.TOWER_ORDER.filter(t => t === it.id || SAVE.owned.indexOf(t) >= 0);
      // la torre nuova entra subito in squadra se c'è posto
      const team = teamFor(SAVE);
      if (team.length < C.TEAM_MAX) SAVE.team = cleanTeam(team.concat(it.id), SAVE.owned);
    }
    else if (it.kind === 'perk') SAVE.perks.push(it.id);
    else { SAVE.skins.push(it.id); SAVE.equipped.push(it.id); }
    persist();
    Snd.init(); Snd.upgrade();
    toast(it.id === 'caserma' ? 'Caserma comprata! Scegli cavalieri o astronauti qui sotto.'
      : it.kind === 'tower' ? (SAVE.team.indexOf(it.id) >= 0 ? it.name + ' è nella tua squadra!' : it.name + ' è tua! Mettila in squadra prima di giocare.') : 'Comprato: ' + it.name + '!');
    garage();
  }

  /* ---------- trofei ---------- */
  function trofei() {
    const box = $('#trofei');
    const T = SAVE.totals;
    const stat = (n, l) => `<div class="big-stat"><b>${Questions.fmt(n)}</b><span>${l}</span></div>`;
    let html = '<h3>Medaglie</h3><div class="trofei-grid">';
    for (let m = 1; m <= MONDI_N; m++) html += `<div class="trofeo">${SAVE.medals[m] ? Art.medal(SAVE.medals[m]) : '<svg viewBox="0 0 40 48"><circle cx="20" cy="30" r="15" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="2.5" stroke-dasharray="4 4"/></svg>'}<div class="nm">Mondo ${m}</div><div class="ds">${esc(Questions.TOPICS[m - 1])}</div></div>`;
    html += '</div><h3>Trofei speciali</h3><div class="trofei-grid">';
    BADGES.forEach(b => {
      const ok = b.ok();
      html += `<div class="trofeo" style="${ok ? '' : 'opacity:.4'}">${ok ? Art.ICONS.cup.replace('<svg', '<svg style="width:56px;height:56px"') : Art.ICONS.lock.replace('<svg', '<svg style="width:44px;height:44px;opacity:.6"')}<div class="nm">${esc(b.name)}</div><div class="ds">${esc(b.desc)}</div></div>`;
    });
    html += '</div><h3>I tuoi numeri</h3><div class="big-stats">' +
      stat(T.popped, 'mostri scoppiati') + stat(T.bosses, 'boss scoppiati') + (T.megas ? stat(T.megas, 'Re battuti') : '') + stat(T.waves, 'ondate superate') +
      stat(T.right, 'risposte giuste') + stat(T.built, 'torri costruite') + '</div>';
    box.innerHTML = html;
    showScreen('scr-trofei');
  }

  /* ---------- per papà ---------- */
  let resetArmed = false;
  function papa() {
    resetArmed = false;
    const box = $('#papa');
    const pctRow = (label, ok, ko) => {
      const n = ok + ko, p = n ? Math.round(100 * ok / n) : 0;
      return `<div class="statrow"><span>${esc(label)}</span><div class="statbar"><i style="width:${p}%"></i></div><span>${n ? p + '%' : '—'} <small style="color:var(--muted)">${n ? '(' + n + ')' : ''}</small></span></div>`;
    };
    const TOPIC_KEYS = ['tabelline', 'moltiplicazioni', 'numeri', 'frazioni', 'visive', 'problemi'];
    let html = '<div class="box"><h3>Nome del giocatore</h3><p>Compare nella home e nei problemi.</p><div class="row"><input type="text" id="papa-name" maxlength="16" value="' + esc(SAVE.name) + '"><button class="btn orange" id="papa-save">Salva nome</button></div></div>';
    html += '<div class="box"><h3>Precisione per argomento</h3><p>Percentuale di risposte giuste (tra parentesi quante risposte).</p>';
    TOPIC_KEYS.forEach((k, i) => { const st = SAVE.stats[k] || { ok: 0, ko: 0 }; html += pctRow(Questions.TOPICS[i], st.ok, st.ko); });
    html += '</div><div class="box"><h3>Tabelline</h3>';
    ALL_TABLES.forEach(t => {
      let ok = 0, ko = 0;
      for (const k in SAVE.facts) { const m = /^(\d+)x(\d+)$/.exec(k); if (m && (+m[1] === t || +m[2] === t)) { ok += SAVE.facts[k].ok; ko += SAVE.facts[k].ko; } }
      html += pctRow('Tabellina del ' + t, ok, ko);
    });
    const hard = Object.keys(SAVE.facts).map(k => ({ k, f: SAVE.facts[k] })).filter(x => x.f.ko > 0)
      .sort((a, b) => (a.f.ok / (a.f.ok + a.f.ko)) - (b.f.ok / (b.f.ok + b.f.ko)) || b.f.ko - a.f.ko).slice(0, 12);
    html += '<h3 style="margin-top:12px">Da ripassare</h3><p>Le tabelline sbagliate più spesso. Il gioco le ripropone da solo.</p><div class="facts">' +
      (hard.length ? hard.map(x => `<span>${x.k.replace('x', ' × ')} <small>(${x.f.ko} err.)</small></span>`).join('') : '<small style="color:var(--muted)">Nessuna, per ora!</small>') + '</div></div>';
    const where = Cloud.state() === 'on' ? '<p style="color:#9ff0b8">✓ I progressi sono salvati nel tuo account claude.ai: si ritrovano anche su un altro dispositivo.</p>'
      : storageOK ? '<p>I progressi sono salvati in questo browser. Aprendo il gioco da claude.ai con il tuo account si salvano anche nell\'account.</p>'
      : '<p style="color:#ffb0b0">Il salvataggio non è disponibile in questo browser: i progressi durano finché la pagina resta aperta.</p>';
    html += '<div class="box"><h3>Impostazioni</h3>' + where +
      '<div class="row"><button class="btn blue js-sound-toggle"></button><button class="btn danger" id="papa-reset">Cancella i progressi</button></div>' +
      '<p style="margin-top:10px">Domande senza timer, errori senza punizioni: dopo un errore il gioco mostra la risposta giusta e la ripropone poco dopo.</p></div>';
    box.innerHTML = html;
    Results.syncSoundBtn();
    $('#papa-save').addEventListener('click', () => {
      const v = $('#papa-name').value.trim().slice(0, 16);
      if (v) { SAVE.name = v; persist(); toast('Ciao ' + v + '!'); }
    });
    $('#papa-reset').addEventListener('click', e => {
      const b = e.currentTarget;
      if (!resetArmed) { resetArmed = true; b.textContent = 'Sicuro? Tocca ancora'; return; }
      const name = SAVE.name;
      SAVE = migrate(null); SAVE.name = name; persist();
      toast('Progressi cancellati.');
      papa();
    });
    $$('#papa .js-sound-toggle').forEach(b => b.addEventListener('click', toggleSound));
    showScreen('scr-papa');
  }

  function toggleSound() {
    SAVE.settings.sound = !SAVE.settings.sound; persist();
    Snd.init(); Snd.click();
    Results.syncSoundBtn();
  }

  function wire() {
    $('.js-play').addEventListener('click', () => { Snd.init(); Snd.click(); mondi(); });
    $('.js-continue').addEventListener('click', () => { Snd.init(); Snd.click(); if (SAVE.run) Game.start(SAVE.run.mondo, true, home); });
    $$('.js-garage').forEach(b => b.addEventListener('click', () => { Snd.init(); Snd.click(); $('#ov-win').hidden = true; $('#ov-champ').hidden = true; garage(); }));
    $('.js-trofei').addEventListener('click', () => { Snd.init(); Snd.click(); trofei(); });
    $('.js-papa').addEventListener('click', () => { Snd.init(); papa(); });
    $$('.js-sound').forEach(b => b.addEventListener('click', toggleSound));
    $$('#scr-game .js-sound-toggle').forEach(b => b.addEventListener('click', toggleSound));
    $$('#scr-mondi .js-back, #scr-garage .js-back, #scr-trofei .js-back, #scr-papa .js-back').forEach(b => b.addEventListener('click', () => { Snd.click(); home(); }));
    $('#scr-setup .js-back').addEventListener('click', () => { Snd.click(); mondi(); });
    $('.js-all').addEventListener('click', () => { SAVE.settings.tables = ALL_TABLES.slice(); persist(); renderTables(); });
    $('.js-hard').addEventListener('click', () => { SAVE.settings.tables = [6, 7, 8, 9]; persist(); renderTables(); });
    $('.js-go').addEventListener('click', () => { Snd.init(); Snd.click(); SAVE.team = teamFor(SAVE); SAVE.run = null; persist(); Game.start(setupMondo, false, home); });
    $$('.js-next').forEach(b => b.addEventListener('click', () => { $('#ov-win').hidden = true; $('#ov-champ').hidden = true; mondi(); }));
  }

  return { home, mondi, setup, garage, trofei, papa, wire, SHOP };
})();
