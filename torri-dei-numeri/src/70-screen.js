/* ============================================================
   70-screen.js — la partita: ciclo principale, domande, HUD,
   reazioni agli eventi delle regole.
   ============================================================ */
const Game = (function () {
  const C = Rules.C;
  let s = null, ev = [], raf = 0, last = 0, time = 0, paused = false, active = false;
  let mondo = 1, speed = 1, credited = 0;
  let q = null, qCount = 0, recent = [], recentTopics = [], review = [], locked = false, waiting = false;
  let timers = [];
  let strikeKind = null, shownHearts = 0, zepSeen = false;
  let onExit = null;
  const seenCount = {};             // eventi visti (solo per i test)

  /* ---------- timer di gioco (si fermano in pausa) ---------- */
  function later(sec, fn) { timers.push({ t: sec, fn }); }
  function tickTimers(dt) {
    if (!timers.length) return;
    const due = [];
    timers = timers.filter(t => { t.t -= dt; if (t.t <= 0) { due.push(t); return false; } return true; });
    due.forEach(t => t.fn());
  }

  function runOpts() {
    return {
      owned: teamFor(SAVE),
      look: SAVE.caserma,
      hasSecret: SAVE.skins.indexOf('cannone-arcobaleno') >= 0,
      bonusHearts: hasPerk('cuori') ? 2 : 0,
      freeTower: hasPerk('torre'),
      superStart: hasPerk('super') ? Math.floor(C.SUPER_MAX / 2) : 0
    };
  }

  /* ---------- avvio ---------- */
  function start(m, resume, exitCb) {
    onExit = exitCb || onExit;
    mondo = m;
    ev = []; timers = []; review = []; recent = []; recentTopics = []; qCount = 0; time = 0; paused = false; locked = false; waiting = false;
    const scr = $('#scr-game');
    scr.className = 'screen game ' + Rules.MAPS[m - 1].theme;
    MapView.setSkins(SAVE.equipped);
    MapView.build($('#map'), m, SAVE.equipped, { friend: SAVE.totals.megas >= 1 && !C.MONDI[m - 1].mega });
    if (resume && SAVE.run && SAVE.run.mondo === m) {
      s = Rules.resumeRun(m, SAVE.run.snap, runOpts());
      onWave({ wave: s.wave, boss: s.waveBoss });
    } else {
      s = Rules.newRun(m, runOpts());
      Rules.beginWave(s, ev);
    }
    credited = s.boltsRun;
    speed = SAVE.settings.fast ? 2 : 1;
    $('.js-speed').classList.toggle('on', speed === 2);
    $$('#scr-game .overlay').forEach(o => { o.hidden = true; });
    showScreen('scr-game');
    shownHearts = s.hearts;
    renderHearts(false);
    renderChips();
    nextQuestion();
    active = true;
    cancelAnimationFrame(raf);
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    active = false;
    cancelAnimationFrame(raf);
    timers = [];
  }

  /* ---------- ciclo ---------- */
  function frame(now) {
    if (!active) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!paused) {
      time += dt;
      Rules.advance(s, dt * speed, ev);
      tickTimers(dt);
    }
    processEvents();
    MapView.render(s, paused ? 0 : dt, time);
    creditBolts();
    updateSuper();
  }

  function creditBolts() {
    const d = s.boltsRun - credited;
    if (d > 0) {
      credited = s.boltsRun;
      addBolts(d);
      const el = $('#run-bolts');
      el.textContent = s.boltsRun;
      const chip = el.parentNode; chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump');
    }
  }

  /* ---------- eventi delle regole ---------- */
  function processEvents() {
    if (!ev.length) return;
    const list = ev; ev = [];
    for (const e of list) {
      seenCount[e.type] = (seenCount[e.type] || 0) + 1;
      if (e.type === 'pop' && e.zep) seenCount.zepPop = (seenCount.zepPop || 0) + 1;
      if (e.type === 'zap') { if (strikeKind === 'bomb') MapView.bombAt(e.x, e.y); else MapView.fx(e, s, time); continue; }
      MapView.fx(e, s, time);
      switch (e.type) {
        case 'wave': onWave(e); break;
        case 'spotOpen': radio('Si è aperta una nuova piazzola!'); break;
        case 'march':
          banner('Arrivano!', 'Le torri sparano da sole. Tu continua a rispondere!', false, 1.4);
          radio('Arrivano i mostriciattoli! Ogni risposta giusta rinforza le torri.');
          renderCharge();
          break;
        case 'build':
          Snd.build(); SAVE.totals.built++;
          radio(e.tower === 'caserma' ? 'Nuova Caserma! Escono ' + (s.look === 'astronauti' ? 'gli astronauti' : 'i cavalieri') + ' e vanno alla bandierina.' : 'Nuova torre: ' + C.TOWERS[e.tower].name + '! Pronti, fuoco!');
          renderChips(); renderCharge();
          break;
        case 'upgrade':
          Snd.upgrade();
          radio(e.tower === 'caserma' ? 'Caserma livello ' + e.level + '! ' + (e.level === 2 ? 'Esce un altro ' + (s.look === 'astronauti' ? 'astronauta' : 'cavaliere') + '!' : 'Soldatini più forti e veloci!')
            : 'Torre potenziata! ' + C.TOWERS[e.tower].name + ' livello ' + e.level + '.');
          renderCharge();
          break;
        case 'charge': Snd.charge(); renderCharge(); radio('Carica ' + e.energy + '/' + e.cost + ': ancora ' + (e.cost - e.energy) + (e.cost - e.energy === 1 ? ' risposta giusta' : ' risposte giuste') + '!'); break;
        case 'bonus':
          Snd.coin(); renderCharge();
          radio(e.n % C.BOMB_EVERY === 0 ? 'BOMBARDAMENTO!' : 'Torri al massimo: +1 bullone! Bombardamento tra ' + (C.BOMB_EVERY - e.n % C.BOMB_EVERY) + '.');
          break;
        case 'bomb':
          strikeKind = 'bomb'; Snd.bomb(); shake(); flash();
          break;
        case 'super':
          strikeKind = 'super'; Snd.zap(); flash();
          radio('SUPER FULMINE!');
          break;
        case 'pop':
          Snd.pop(e.boss);
          SAVE.totals.popped++;
          if (e.mega) { SAVE.totals.bosses++; SAVE.totals.megas++; Snd.victory(); radio('Hai battuto il Re dei Mostriciattoli! +' + e.bolts + ' bulloni!'); shake(); }
          else if (e.boss) { SAVE.totals.bosses++; Snd.fanfare(); radio('Boss scoppiato! +' + e.bolts + ' bulloni!'); shake(); }
          else if (e.zep) radio('Zeppelin scoppiato! Escono i mostriciattoli!');
          break;
        case 'fire': Snd.shot(C.TOWERS[e.tower].kind); break;
        case 'chain': Snd.shot('chain'); break;
        case 'strike': Snd.shot(e.look === 'astronauti' ? 'ray' : 'sword'); break;
        case 'flame': if (e.n) Snd.flame(); break;
        case 'gift':
          SAVE.totals.gifts++;
          Snd.upgrade(); Snd.coin();
          if (e.prize === 'segreto' && SAVE.skins.indexOf('cannone-arcobaleno') < 0) {
            // pezzo segreto: il Cannone arcobaleno, subito addosso ai cannoni in campo
            SAVE.skins.push('cannone-arcobaleno'); SAVE.equipped.push('cannone-arcobaleno');
            MapView.setSkins(SAVE.equipped); box_reset_chips();
          }
          radio({ turbo: 'Palloncino Regalo: TORRI TURBO! Per 10 secondi sparano il doppio!',
            bulloni: 'Palloncino Regalo: +' + e.bolts + ' bulloni!',
            soldato: 'Palloncino Regalo: un soldatino in più esce da ogni Caserma!',
            segreto: 'PEZZO SEGRETO! Il Cannone arcobaleno è tuo: lo trovi nel Garage.' }[e.prize] || 'Palloncino Regalo!');
          persist();
          break;
        case 'megaPhase':
          Snd.trumpet();
          radio('Il Re chiama gli Zeppelin dalla grotta! Le torri sono pronte.');
          break;
        case 'spawn':
          if (e.gift) radio('Arriva un Palloncino Regalo! Scoppialo per aprire il pacco.');
          if (e.mega) radio('Ecco il Re dei Mostriciattoli! È lentissimo: rispondi e rinforza le torri.');
          if (e.zep && !zepSeen && !e.megaKid) { zepSeen = true; radio('Arriva uno Zeppelin! È lento ma robusto: dentro ci sono altri mostriciattoli.'); }
          break;
        case 'splash': Snd.splash(); break;
        case 'leak':
          if (e.gift) { radio('Il Palloncino Regalo è volato via. Ne arriverà un altro!'); break; }
          Snd.leak();
          radio(e.mega ? 'Il Re è entrato nel castello: −' + e.cost + ' cuori. Niente paura, si continua!'
            : e.boss ? 'Il boss è entrato nel castello! −' + e.cost + ' cuori' : e.zep ? 'Uno Zeppelin è entrato nel castello! −' + e.cost + ' cuori' : 'Un mostriciattolo è entrato nel castello!');
          renderHearts(true);
          break;
        case 'cleared':
          SAVE.totals.waves++;
          Snd.coin();
          radio('Ondata ' + e.wave + ' superata! +' + e.bolts + ' bulloni.');
          floatPanel(true);
          if (s.phase === 'cleared') {
            banner('Ondata superata!', '+' + e.bolts + ' bulloni', false, 1.4);
            later(1.6, () => { if (s.phase === 'cleared') { MapView.clearDynamic(); Rules.beginWave(s, ev); } });
          }
          persist();
          break;
        case 'won': floatPanel(true); later(1.2, showWin); break;
        case 'over': floatPanel(true); later(1.1, showOver); break;
      }
    }
    strikeKind = null;
  }

  function onWave(e) {
    zepSeen = false;
    floatPanel(false);
    renderHearts(false);
    const chip = $('#wave-chip');
    chip.textContent = 'Ondata ' + e.wave + '/' + C.WAVES;
    chip.classList.toggle('boss', !!e.boss);
    // anteprima dei nemici in arrivo (pallini colorati)
    const dots = s.queue.slice(0, 40).map(qe => `<i style="background:${qe.gift ? '#ffd23f;box-shadow:0 0 0 2px #e0283c' : qe.mega ? '#b06bff' : qe.boss ? '#ff5fb0' : qe.zep ? '#7f9cc9' : ['#4cd964', '#3e9bff', '#ff4d4d', '#a55cff', '#ffc21a'][Rules.tierOf(qe.hp)]};${qe.boss ? 'width:22px;height:22px' : qe.zep ? 'width:24px;height:12px;border-radius:6px' : ''}"></i>`).join('');
    const extra = s.waveRetries ? ' (+' + C.RETRY_BONUS * s.waveRetries + ' per la Riprova!)' : '';
    if (s.waveMega) {
      // gran finale: banner grande e fanfara
      banner('Arriva il Re dei Mostriciattoli!', 'Prepara le torri: rispondi a ' + s.buildLeft + ' domande' + extra, 'mega', 3.4, dots);
      Snd.fanfare(); Snd.trumpet();
    } else {
      banner(e.boss ? 'Arriva il BOSS!' : 'Ondata ' + e.wave + '!', 'Rispondi a ' + s.buildLeft + ' domande per preparare le torri' + extra, !!e.boss, 2.6, dots);
      if (e.boss) Snd.fanfare(); else Snd.trumpet();
    }
    if (e.wave % 3 === 1) later(0.8, () => MapView.cheer(SAVE.name));
    radio('Preparazione: ' + s.buildLeft + (s.buildLeft === 1 ? ' risposta giusta' : ' risposte giuste') + ', poi si parte!');
    SAVE.run = { mondo, snap: Rules.clone(s.snap) };
    persist();
    renderCharge();
  }

  /* ---------- HUD ---------- */
  function renderHearts(animate) {
    const box = $('#hearts');
    if (box.children.length !== s.maxHearts) {
      box.innerHTML = '';
      for (let i = 0; i < s.maxHearts; i++) { const sp = h('span', 'h', Art.ICONS.heart); box.appendChild(sp); }
    }
    Array.prototype.forEach.call(box.children, (el, i) => {
      const lost = i >= s.hearts;
      if (lost && !el.classList.contains('lost') && animate) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
      el.classList.toggle('lost', lost);
    });
    box.setAttribute('aria-label', s.hearts + ' cuori');
    shownHearts = s.hearts;
  }

  // i chip vanno ridisegnati quando cambia uno stile (pezzo segreto trovato in partita)
  function box_reset_chips() { const box = $('#type-chips'); box._k = ''; renderChips(); }
  function renderChips() {
    const box = $('#type-chips');
    const want = s.owned.join() + s.look + SAVE.equipped.join();
    if (box._k !== want) {
      box._k = want;
      box.innerHTML = '';
      $('.next-tower').classList.toggle('many', s.owned.length >= 4);
      s.owned.forEach(t => {
        const b = h('button', 'type-chip', Art.towerIcon(t, SAVE.equipped, 1, s.look));
        b.setAttribute('aria-label', C.TOWERS[t].name);
        b.dataset.type = t;
        b.addEventListener('click', () => { s.nextType = t; Snd.click(); renderChips(); radio('Prossima torre: ' + C.TOWERS[t].name + '.'); });
        box.appendChild(b);
      });
    }
    Array.prototype.forEach.call(box.children, b => b.classList.toggle('on', b.dataset.type === s.nextType));
    $('.next-tower').style.opacity = Rules.nextAction(s).kind === 'build' ? '1' : '.45';
  }

  function renderCharge() {
    const act = Rules.nextAction(s);
    const box = $('#charge');
    let label;
    if (act.kind === 'build') label = 'Nuova torre';
    else if (act.kind === 'upgrade') label = C.TOWERS[Rules.towerAt(s, act.spot).type].name + ' → liv. ' + act.level;
    else label = 'Tutto al massimo!<br>+1 bullone';
    const pips = act.kind === 'surplus' ? '' : '<div class="pips">' + Array.from({ length: act.cost }, (_, i) => `<i class="${i < s.energy ? 'on' : ''}"></i>`).join('') + '</div>';
    box.innerHTML = pips + '<div>' + label + '</div>';
    renderChips();
  }

  function updateSuper() {
    const pct = Math.round(100 * s.superMeter / C.SUPER_MAX);
    const fill = $('#super-fill');
    if (fill._p !== pct) { fill.style.width = pct + '%'; fill._p = pct; }
    const btn = $('#super-btn');
    const ready = Rules.superReady(s);
    if (btn.disabled === ready) btn.disabled = !ready;
  }

  let bannerTimer = 0;
  function banner(t1, t2, boss, sec, dots) {
    const b = $('#banner');
    b.innerHTML = `<div class="b1">${esc(t1)}</div>` + (t2 ? `<div class="b2">${esc(t2)}</div>` : '') + (dots ? `<div class="dots">${dots}</div>` : '');
    b.className = 'banner' + (boss ? ' boss' : '') + (boss === 'mega' ? ' mega' : '');
    b.hidden = false;
    void b.offsetWidth; b.classList.add('in');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => { b.hidden = true; }, (sec || 2) * 1000);
  }
  function radio(msg) {
    const r = $('#radio');
    $('#radio-text').textContent = msg;
    r.classList.remove('new'); void r.offsetWidth; r.classList.add('new');
  }
  function shake() { if (REDUCED) return; const m = $('#map-wrap'); m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake'); }
  function flash() { if (REDUCED) return; const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
  function floatPanel(wait) { waiting = wait; $('#panel').classList.toggle('locked', wait || locked); }

  /* ---------- domande ---------- */
  function weakFact() {
    const tables = SAVE.settings.tables;
    const list = [];
    for (const k in SAVE.facts) {
      const f = SAVE.facts[k], m = /^(\d+)x(\d+)$/.exec(k);
      if (!m || f.ko === 0 || f.ok / (f.ok + f.ko) >= 0.8) continue;
      const a = +m[1], b = +m[2];
      if (tables.indexOf(a) >= 0) list.push([a, b]); else if (tables.indexOf(b) >= 0 && b <= 10) list.push([b, a]);
    }
    return list.length ? list[Math.floor(RAND() * list.length)] : null;
  }

  function nextQuestion() {
    qCount++;
    let isReview = false;
    if (review.length && review[0].due <= qCount) {
      q = Questions.reshuffle(review.shift().q, RAND);
      isReview = true;
    } else {
      const ctx = { tables: SAVE.settings.tables, name: SAVE.name, recent, topics: recentTopics };
      if ((mondo === 1 || mondo === 7) && RAND() < 0.25) { const f = weakFact(); if (f && f[1] >= 1 && f[1] <= 10) ctx.force = f; }
      q = Questions.make(mondo, RAND, ctx);
    }
    recent.push(q.key); if (recent.length > 8) recent.shift();
    recentTopics.push(q.topic); if (recentTopics.length > 8) recentTopics.shift();
    renderQuestion(isReview);
  }

  function renderQuestion(isReview) {
    const txt = $('#q-text');
    txt.textContent = q.text;
    txt.className = 'q-text' + (q.long ? ' long' : q.text.length > 24 ? ' mid' : '');
    const vis = $('#q-visual');
    vis.innerHTML = q.visual ? (q.visual.pic ? Art.pic(q.visual.pic) : Art.frac(q.visual.frac[0], q.visual.frac[1])) : '';
    $('#q-hint').hidden = true;
    const box = $('#q-box');
    box.classList.remove('ok');
    box.dataset.review = isReview ? '1' : '';
    let rv = box.querySelector('.rv');
    if (isReview && !rv) { rv = h('span', 'rv', '↻ ripasso'); box.appendChild(rv); }
    if (!isReview && rv) rv.remove();
    const ans = $('#answers');
    const cols = q.cols === 3 ? 'c3' : q.cols === 1 ? 'c1' : '';
    ans.className = 'answers ' + cols + (q.pics ? ' pics' : '');
    ans.innerHTML = '';
    q.options.forEach((o, i) => {
      const b = h('button', 'ans', o.pic ? Art.pic(o.pic) : o.frac ? Art.frac(o.frac[0], o.frac[1]) : esc(o.label));
      b.setAttribute('aria-label', o.label);
      b.addEventListener('click', () => answer(i, b));
      ans.appendChild(b);
    });
  }

  function recordStat(correct) {
    const st = SAVE.stats[q.topic] || (SAVE.stats[q.topic] = { ok: 0, ko: 0 });
    st[correct ? 'ok' : 'ko']++;
    SAVE.totals.answers++;
    if (correct) SAVE.totals.right++;
    if (q.topic === 'tabelline') {
      const m = /^t:(\d+)x(\d+)$/.exec(q.key);
      if (m) {
        const a = +m[1], b = +m[2], k = Math.min(a, b) + 'x' + Math.max(a, b);
        const f = SAVE.facts[k] || (SAVE.facts[k] = { ok: 0, ko: 0 });
        f[correct ? 'ok' : 'ko']++;
      }
    }
  }

  function answer(i, btn) {
    if (locked || waiting || paused || !s || (s.phase !== 'build' && s.phase !== 'march')) return;
    Snd.init(); Snd.resume();
    const correct = i === q.answer;
    recordStat(correct);
    const btns = $$('#answers .ans');
    btns.forEach(b => { b.disabled = true; });
    locked = true;
    $('#panel').classList.add('locked');
    if (correct) {
      btn.classList.add('right');
      $('#q-box').classList.add('ok');
      Snd.right();
      Rules.answer(s, true, ev);
      later(0.45, unlockNext);
    } else {
      btn.classList.add('wrong');
      btns[q.answer].classList.add('right');
      btns.forEach((b, k) => { if (k !== i && k !== q.answer) b.classList.add('dim'); });
      const hint = $('#q-hint');
      hint.innerHTML = '<div><small>Quasi! La risposta giusta è:</small>' + esc(q.hint) + '</div>';
      hint.hidden = false;
      Snd.wrong();
      Rules.answer(s, false, ev);
      review.push({ q, due: qCount + 3 });
      const bar = $('#lockbar');
      bar.classList.remove('run'); void bar.offsetWidth; bar.classList.add('run');
      later(LOCK_SEC + 0.6, unlockNext);
    }
    persist();
  }
  const LOCK_SEC = 1.5;

  function unlockNext() {
    locked = false;
    $('#lockbar').classList.remove('run');
    $('#panel').classList.toggle('locked', waiting);
    nextQuestion();
  }

  /* ---------- comandi ---------- */
  function useSuper() {
    Snd.init();
    if (Rules.useSuper(s, ev)) updateSuper();
  }
  function toggleSpeed() {
    speed = speed === 2 ? 1 : 2;
    SAVE.settings.fast = speed === 2; persist();
    $('.js-speed').classList.toggle('on', speed === 2);
    radio(speed === 2 ? 'Velocità doppia!' : 'Velocità normale.');
  }
  function pause(on) {
    if (!active) return;
    paused = on;
    $('#ov-pause').hidden = !on;
    if (on) Results.syncSoundBtn();
  }
  function retry() {
    $('#ov-over').hidden = true;
    MapView.clearDynamic();
    Rules.retryWave(s, ev);
    floatPanel(false);
    renderHearts(false);
  }
  function quit() {
    stop();
    persist();
    if (onExit) onExit();
  }

  function showWin() {
    stop();
    Results.win(s, mondo);
  }
  function showOver() {
    paused = false;
    Results.over(s);
  }

  /* ---------- aggancio dei pulsanti ---------- */
  function wire() {
    $('#super-btn').addEventListener('click', useSuper);
    $('.js-speed').addEventListener('click', toggleSpeed);
    $('.js-pause').addEventListener('click', () => pause(true));
    $('.js-resume').addEventListener('click', () => pause(false));
    $$('#scr-game .js-quit').forEach(b => b.addEventListener('click', quit));
    $('.js-retry').addEventListener('click', retry);
    $('.js-restart').addEventListener('click', () => { SAVE.run = null; persist(); start(mondo, false); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && active && s && (s.phase === 'march' || s.phase === 'build')) pause(true); });
  }

  // aiuti per i test automatici (solo se il test li chiede)
  function testApi() {
    return {
      state: () => s,
      question: () => q,
      answerRight: () => { const b = $$('#answers .ans')[q.answer]; if (b) b.click(); },
      answerWrong: () => { const b = $$('#answers .ans')[(q.answer + 1) % q.options.length]; if (b) b.click(); },
      run: (sec) => { for (let t = 0; t < sec && (s.phase === 'march'); t += 0.1) Rules.advance(s, 0.1, ev); processEvents(); },
      lose: () => { s.hearts = 1; s.phase = 'march'; s.enemies.forEach(e => { e.d = Rules.getMap(mondo).path.total - 1; }); if (!s.enemies.length) s.queue = [{ at: 0, hp: 999, boss: false }]; },
      win: () => { s.wave = C.WAVES; s.queue = []; s.enemies = []; s.phase = 'march'; },
      skipWave: () => { s.queue = []; s.enemies = []; },
      // salta all'inizio dell'ondata w (con le torri attuali)
      jumpWave: (w) => { MapView.clearDynamic(); s.enemies = []; s.queue = []; s.wave = w - 1; s.phase = 'cleared'; Rules.beginWave(s, ev); processEvents(); },
      live: () => MapView.liveCounts(),
      // mette un nemico in testa alla coda (es. { zep: true, hp: 30, kids: 5, kidHp: 2 })
      addEnemy: (q) => { s.queue.unshift(Object.assign({ at: 0, hp: 5, boss: false }, q)); },
      seen: () => seenCount,
      timers: () => timers.length
    };
  }

  return { start, stop, wire, pause, testApi, isActive: () => active };
})();
