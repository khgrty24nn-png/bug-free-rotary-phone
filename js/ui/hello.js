// First start: put it on the Home Screen, choose your animals, go.
import { h, draw, ico, fill, sheet } from '../dom.js';
import { avatar, logo } from '../art.js';
import { people, subscribe, setPref, state } from '../store.js';
import { t, around, lang, setLang } from '../i18n.js';
import { editPerson } from './person.js';

export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const steps = () => h('ol.how', {}, [['inst_1', 'share'], ['inst_2', 'home'], ['inst_3']].map(([k, i]) => { const [a, b] = around(k); return h('li', {}, h('span', {}, a, i && ico(i), b)); }));
export function howToInstall() { const s = sheet({ title: t('install') }, h('div.stack', {}, h('p.soft', {}, t('inst_x')), steps(), h('button.btn.main.wide', { onclick: () => s.close() }, t('ok')))); }

export function hello() {
  return new Promise(done => {
    const panel = h('div.panel'), el = h('div.hello', {}, h('div.view'), draw(logo()), panel); let stop = null;
    const first = () => {
      const pick = h('div.seg', {}, [['en', 'English'], ['it', 'Italiano']].map(([l, n]) => h('button', { 'aria-pressed': String(lang() === l), onclick: () => { setLang(l); state.prefs.lang = l; first(); } }, n)));
      fill(panel, h('h1.center', { style: { 'font-size': '27px' } }, t('hello')), pick, h('button.btn.main.wide', { onclick: () => iphone() && !installed() ? install() : crew() }, t('start')));
    };
    const install = () => fill(panel, h('h2', {}, t('inst_title')), h('p.soft.small', {}, t('inst_x')), steps(), h('button.link', { style: { 'justify-self': 'center' }, onclick: crew }, t('inst_skip')));
    const crew = () => {
      const paint = () => { const all = people(); fill(panel, h('h2', {}, t('hello_crew')), h('p.soft', {}, t('hello_crew_x')), h('div.pick', {}, all.map(p => h('button', { onclick: () => editPerson(p) }, draw(avatar(p)), h('span.cut', { style: { 'max-width': '84px' } }, p.name)))), h('button.btn.wide', { onclick: () => editPerson() }, ico('plus'), t('add_skier')), h('button.btn.main.wide', { disabled: !all.length, onclick: () => { stop(); setPref({ met: 1 }); el.remove(); done(); } }, t('ready'))); };
      stop = subscribe(paint); paint();
    };
    first(); document.body.append(el);
  });
}
