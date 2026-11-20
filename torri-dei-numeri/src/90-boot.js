/* ============================================================
   90-boot.js — avvio.
   ============================================================ */
function boot() {
  SAVE = loadSave();
  lastContent = saveContent(SAVE);
  persist();
  // copia nell'account: se è più recente (giocata su un altro dispositivo) si riprende quella
  Cloud.init(remote => {
    SAVE = upgradeLoaded(remote, migrate(remote));
    lastContent = saveContent(SAVE);
    writeStore(JSON.stringify(SAVE));
    if (Game.isActive()) Game.stop();
    $$('#tdn .overlay').forEach(o => { o.hidden = true; });
    UI.home();
    toast('Ho ritrovato i progressi di ' + SAVE.name + '!');
  });
  // icone statiche
  const fill = (sel, svg) => $$(sel).forEach(n => { n.innerHTML = svg; });
  fill('.ico-bolt', Art.ICONS.bolt);
  fill('.ico-wrench', Art.ICONS.wrench);
  fill('.ico-cup', Art.ICONS.cup);
  fill('.ico-pause', Art.ICONS.pause);
  fill('.ico-ff', Art.ICONS.ff);
  fill('.ico-radio', Art.ICONS.radio);
  fill('.super-ico', Art.ICONS.zap);
  $('#logo').innerHTML = Art.logo();
  // l'audio parte solo dopo il primo tocco
  const unlock = () => { Snd.init(); Snd.resume(); };
  document.addEventListener('pointerdown', unlock, { passive: true });
  document.addEventListener('keydown', unlock);
  Game.wire();
  UI.wire();
  UI.home();
  if (window.__TDN_TEST__ === true) {
    window.__tdn = Object.assign(Game.testApi(), { save: () => SAVE, ui: UI, rules: Rules, questions: Questions, art: Art, storageOK: () => storageOK });
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
