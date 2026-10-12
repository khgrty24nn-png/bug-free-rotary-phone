/* ============================================================
   90-boot.js — avvio.
   ============================================================ */
function boot() {
  SAVE = loadSave();
  persist();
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
