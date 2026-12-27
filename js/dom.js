// A very small UI kit: build elements, open bottom sheets, show toasts.
import { icon } from './art.js';
import { t } from './i18n.js';

export const $ = (q, el = document) => el.querySelector(q);

/** h('button.btn.main', { onclick }, icon, 'Text'). Strings become text, never HTML. */
export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (name === 'button') el.type = 'button';
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className += ' ' + v;
    else if (k === 'style' && typeof v === 'object') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && !k.startsWith('aria') && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? 'true' : v);
  }
  add(el, kids); return el;
}
function add(el, kids) { for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k.nodeType ? k : String(k)); }
export function fill(el, ...kids) { el.replaceChildren(); add(el, kids); return el; }

/** Turn one of our own drawing strings into an element. Only for strings made in art.js. */
export function draw(html) { const tpl = document.createElement('template'); tpl.innerHTML = html; return tpl.content.firstElementChild; }
export const ico = (name, cls) => draw(icon(name, cls));

export const press = on => on ? 'true' : 'false';

// ---------------------------------------------------------------- sheets
const stack = [];
export const topSheet = () => stack[stack.length - 1];

/** A panel that slides up from the bottom. Drag it down, tap outside or press the cross to close. */
export function sheet({ title = '', tall = false, onclose = null, foot = null, label = title } = {}, ...body) {
  const root = document.getElementById('sheets'), back = document.activeElement;
  const veil = h('div.veil', { onclick: () => close() }), content = h('div.body', {}, ...body), grip = h('div.grip');
  const cross = () => h('button.close', { 'aria-label': t('close'), onclick: () => close() }, ico('x'));
  const el = h('section.sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-label': label, class: tall ? 'tall' : '', tabIndex: -1 },
    grip, title && h('div.bar', {}, h('h2', {}, title), cross()), content, foot && h('div.foot', {}, foot));
  root.append(veil, el);
  for (const s of stack) s.el.inert = true;
  document.getElementById('app').inert = true;
  let y0 = null, dy = 0, open = true;
  grip.onpointerdown = e => { y0 = e.clientY; grip.setPointerCapture(e.pointerId); el.style.transition = 'none'; };
  grip.onpointermove = e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); el.style.transform = `translateY(${dy}px)`; };
  grip.onpointerup = grip.onpointercancel = () => { if (y0 == null) return; y0 = null; el.style.transition = el.style.transform = ''; if (dy > 90) close(); dy = 0; };
  requestAnimationFrame(() => requestAnimationFrame(() => { veil.classList.add('in'); el.classList.add('in'); }));
  el.focus({ preventScroll: true });
  function close(quiet) {
    if (!open) return; open = false;
    stack.splice(stack.indexOf(api), 1); veil.classList.remove('in'); el.classList.remove('in');
    const under = topSheet(); if (under) under.el.inert = false; else document.getElementById('app').inert = false;
    setTimeout(() => { veil.remove(); el.remove(); }, 320);
    if (back?.isConnected) back.focus?.({ preventScroll: true });
    if (!quiet) onclose?.();
  }
  const api = { el, body: content, close, cross, title: v => { const q = $('.bar h2', el); if (q) q.textContent = v; el.setAttribute('aria-label', v); } };
  stack.push(api); return api;
}
export const closeAll = () => { for (const s of [...stack].reverse()) s.close(true); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') topSheet()?.close(); });

/** Yes or no. Resolves to true only for the first button. */
export const confirm = (title, text, yes, { danger = false } = {}) => new Promise(done => {
  const s = sheet({ title, onclose: () => done(false) }, h('div.stack', {}, text && h('p.soft', {}, text),
    h('button.btn.wide', { class: danger ? 'danger' : 'main', onclick: () => { s.close(true); done(true); } }, yes), h('button.btn.wide', { onclick: () => s.close() }, t('cancel'))));
});

// ---------------------------------------------------------------- toasts
/** A short note at the top. Notes with a button stay longer and are not pushed away by ones without. */
export function toast(text, { action = null, run = null, art = null, ms = action ? 8000 : 4200 } = {}) {
  const box = document.getElementById('toasts'), el = h('div.toast', {}, art, h('div.grow', {}, text), action && h('button', { onclick: () => { gone(); run(); } }, action));
  while (box.children.length > 1) ([...box.children].find(x => !x.querySelector('button')) ?? box.firstChild).remove();
  box.append(el);
  const timer = setTimeout(gone, ms); function gone() { clearTimeout(timer); el.remove(); }
  return gone;
}
