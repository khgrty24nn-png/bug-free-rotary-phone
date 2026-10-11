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

  function confetti(card) {
    if (REDUCED) return;
    const box = h('div', 'confetti');
    const cols = ['#ffd23f', '#ff8c1a', '#4cd964', '#3e9bff', '#ff4d6d', '#a55cff'];
    for (let i = 0; i < 46; i++) {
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
    const bonus = (first ? C.BOLTS.winFirst : C.BOLTS.winReplay) + (medal === 3 ? C.BOLTS.gold : 0);
    addBolts(bonus);
    SAVE.medals[mondo] = Math.max(SAVE.medals[mondo] || 0, medal);
    let unlockedNew = false;
    if (mondo < 6 && SAVE.unlocked < mondo + 1) { SAVE.unlocked = mondo + 1; unlockedNew = true; }
    SAVE.run = null;
    persist();
    Snd.victory();
    $('#win-medal').innerHTML = Art.medal(medal);
    $('#win-title').textContent = MEDAL_TXT[medal][0];
    $('#win-text').textContent = 'Mondo ' + mondo + ' completato! ' + MEDAL_TXT[medal][1];
    $('#win-bolts').innerHTML = '+' + (s.boltsRun + bonus) + ' <span class="ico-bolt" style="width:30px;height:30px">' + Art.ICONS.bolt + '</span>';
    const un = $('#win-unlock');
    if (unlockedNew) {
      un.hidden = false;
      un.textContent = 'Nuovo mondo sbloccato: ' + Rules.MAPS[mondo].name + ' — ' + Questions.TOPICS[mondo] + '!';
    } else if (mondo === 6 && first) {
      un.hidden = false;
      un.textContent = 'Hai vinto TUTTI i mondi! Sei il re delle torri!';
    } else un.hidden = true;
    const ov = $('#ov-win');
    ov.hidden = false;
    confetti(ov.querySelector('.card'));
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
