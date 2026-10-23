/* ============================================================
   80-result.js — schermate di fine: vittoria e "Riprova".
   ============================================================ */
const Results = (function () {
  const C = Rules.C;
  const MEDAL_TXT = {
    3: ['Medaglia d\'oro!', 'Perfetto! Il castello è praticamente intatto.'],
    2: ['Medaglia d\'argento!', 'Bravissimo! Hai difeso il castello alla grande.'],
    1: ['Medaglia di bronzo!', 'Ce l\'hai fatta! Il castello è salvo.']
  };

  function confetti(card, n) {
    if (REDUCED) return;
    const box = h('div', 'confetti');
    const cols = ['#ffd23f', '#ff8c1a', '#4cd964', '#3e9bff', '#ff4d6d', '#a55cff'];
    for (let i = 0; i < (n || 46); i++) {
      const c = h('i');
      c.style.left = (Math.random() * 100).toFixed(1) + '%';
      c.style.background = cols[i % cols.length];
      c.style.animationDelay = (Math.random() * 0.9).toFixed(2) + 's';
      c.style.animationDuration = (1.8 + Math.random() * 1.4).toFixed(2) + 's';
      c.style.transform = 'rotate(' + Math.round(Math.random() * 360) + 'deg)';
      box.appendChild(c);
    }
    card.parentNode.appendChild(box);
    setTimeout(() => box.remove(), 4000);
  }

  function win(s, mondo) {
    const medal = Rules.medalFor(s);
    const first = !SAVE.medals[mondo];
    const finale = mondo === MONDI_N;
    const bonus = (first ? (finale ? C.BOLTS.winFirstFinal : C.BOLTS.winFirst) : C.BOLTS.winReplay) + (medal === 3 ? C.BOLTS.gold : 0);
    addBolts(bonus);
    SAVE.medals[mondo] = Math.max(SAVE.medals[mondo] || 0, medal);
    let unlockedNew = false;
    if (mondo < MONDI_N && SAVE.unlocked < mondo + 1) { SAVE.unlocked = mondo + 1; unlockedNew = true; }
    SAVE.run = null;
    persist();
    Snd.victory();
    if (finale) { champion(s, bonus, first); return; }
    $('#win-medal').innerHTML = Art.medal(medal);
    $('#win-title').textContent = MEDAL_TXT[medal][0];
    $('#win-text').textContent = 'Mondo ' + mondo + ' completato! ' + MEDAL_TXT[medal][1];
    $('#win-bolts').innerHTML = '+' + (s.boltsRun + bonus) + ' <span class="ico-bolt" style="width:30px;height:30px">' + Art.ICONS.bolt + '</span>';
    const un = $('#win-unlock');
    if (unlockedNew) {
      un.hidden = false;
      un.textContent = mondo + 1 === MONDI_N ? 'Si apre il gran finale: ' + Rules.MAPS[mondo].name + '!'
        : 'Nuovo mondo sbloccato: ' + Rules.MAPS[mondo].name + ' — ' + Questions.TOPICS[mondo] + '!';
    } else un.hidden = true;
    const ov = $('#ov-win');
    ov.hidden = false;
    confetti(ov.querySelector('.card'));
  }

  // Mondo 7 vinto: la festa del Campione delle Torri, con le medaglie di tutti i mondi (solo a schermo)
  function champion(s, bonus, first) {
    Snd.fanfare();
    $('#champ-cup').innerHTML = Art.ICONS.cup;
    $('#champ-text').textContent = SAVE.name + (s.megaBeaten ? ', hai battuto il Re dei Mostriciattoli e difeso tutti i castelli!' : ', hai difeso il castello d\'oro dal Re dei Mostriciattoli!') +
      (first ? ' Sei il Campione delle Torri!' : ' Ancora una volta!');
    let html = '';
    for (let m = 1; m <= MONDI_N; m++) html += `<div>${SAVE.medals[m] ? Art.medal(SAVE.medals[m]) : '<svg viewBox="0 0 40 48"><circle cx="20" cy="30" r="15" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="2.5" stroke-dasharray="4 4"/></svg>'}<span>${m}</span></div>`;
    $('#champ-medals').innerHTML = html;
    $('#champ-bolts').innerHTML = '+' + (s.boltsRun + bonus) + ' <span class="ico-bolt" style="width:30px;height:30px">' + Art.ICONS.bolt + '</span>';
    const ov = $('#ov-champ');
    ov.hidden = false;
    const card = ov.querySelector('.card');
    confetti(card, 90);
    if (!REDUCED) setTimeout(() => { if (!ov.hidden) confetti(card, 90); }, 1800);
  }

  function over(s) {
    $('#over-art').innerHTML = Art.sadMonsters();
    $('#over-bolts').textContent = s.boltsRun > 0 ? 'I ' + s.boltsRun + ' bulloni di questa partita sono già al sicuro nel garage!' : '';
    $('#ov-over').hidden = false;
  }

  function syncSoundBtn() {
    $$('.js-sound-toggle').forEach(b => { b.innerHTML = '<span class="ico-radio" style="width:22px;height:22px">' + (SAVE.settings.sound ? Art.ICONS.sound : Art.ICONS.mute) + '</span>' + (SAVE.settings.sound ? 'Suono: sì' : 'Suono: no'); });
    $$('.js-sound').forEach(b => { b.innerHTML = SAVE.settings.sound ? Art.ICONS.sound : Art.ICONS.mute; b.style.padding = '10px'; });
  }

  return { win, over, syncSoundBtn };
})();
