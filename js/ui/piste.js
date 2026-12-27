// Everything about one piste: picture, numbers, how steep it really is, the snow, who has done it and how often.
import { h, sheet, draw, ico, fill, closeAll } from '../dom.js';
import { piste, COLORS } from '../data.js';
import { person, subscribe, fix, state } from '../store.js';
import { pisteStats, snowReports, snowNow } from '../stats.js';
import { scene, disc, avatar, snowIcon } from '../art.js';
import { degrees } from '../geo.js';
import { t, fmt, clock, ago } from '../i18n.js';
import { logRun, logSnow, zoneName, colorPick } from './log.js';
import { nav } from '../nav.js';

const STALE = 4 * 3600_000;                          // snow changes: after four hours a report counts as old

export function openPiste(id) {
  const p0 = piste(id); if (!p0) return;
  const s = sheet({ label: p0.name, tall: true, onclose: () => stop(), foot: h('div.row', {}, h('button.btn.main', { style: { flex: '1.6' }, onclick: () => logRun(id) }, ico('check'), t('skied_it')), h('button.btn.grow', { style: { 'min-height': '56px' }, onclick: () => logSnow(id) }, ico('flake'), t('snow'))) });
  const paint = () => { const p = piste(id); if (p) fill(s.body, page(p, s)); };
  const stop = subscribe(paint); paint();
}

function page(p, s) {
  const st = pisteStats(p.id), snow = snowReports(p.id).slice(0, 4), now = snowNow(p.id), steep = p.avg == null ? null : p.max < 10 ? 0 : p.max < 18 ? 1 : p.max < 28 ? 2 : p.max < 38 ? 3 : 4;
  const by = e => { const n = e.w.map(person).filter(Boolean)[0]; return [n && t('by', { x: n.name }), ago(e.t)].filter(Boolean).join(', '); };
  return [
    h('div.hero', { class: p.c === 'black' && st.times ? 'foil' : '' }, draw(scene(p)), s.cross(), draw(disc(p, 'big')), h('div.won', {}, st.times ? t('got_n', { n: st.times }) : t('win_it'))),
    h('div', { style: { padding: '30px 0 4px' } }, h('h1', {}, p.name), h('p.soft', { style: { 'margin-top': '4px' } }, `${t('c_' + p.c)} (${t(`c_${p.c}_x`)}) · ${zoneName(p.z)}`), p.aka && h('p.soft.small', {}, t('also', { x: p.aka }))),
    p.len > 0 && h('div.facts', { style: { 'margin-top': '12px' } }, fact('length', t('length'), `${fmt(p.len)} m`), p.drop > 0 && fact('down', t('drop'), `${fmt(p.drop)} m`), st.dur ? fact('clock', t('our_time'), t('min', { x: clock(st.dur) }), t('our_time_avg', { n: st.timed })) : null),
    p.avg != null && h('div.sec', {}, h('h2', {}, t('steep_' + steep)), wedges(p), profile(p), h('p.soft.small', {}, t('measured'))),
    h('div.sec', {}, h('h2', {}, t('snow_now')), now ? h('div.row', { style: { opacity: Date.now() - now.t > STALE ? '.6' : '1' } }, draw(snowIcon(now.s)), h('div', {}, h('b', {}, t('s_' + now.s)), h('div.soft.small', {}, by(now) + (Date.now() - now.t > STALE ? ` · ${t('snow_old')}` : '')))) : h('p.soft', {}, t('snow_unknown')),
      snow.filter(e => e !== now).map(e => h('div.row.small.soft', {}, draw(snowIcon(e.s, 'i')), h('span', {}, `${t('s_' + e.s)} · ${by(e)}`)))),
    h('div.sec', {}, h('h2', {}, t('who_did')), st.by.length ? h('div.list', {}, st.by.filter(([w]) => person(w)).map(([w, n]) => h('div.item', {}, draw(avatar(person(w))), h('b.grow', {}, person(w).name), h('span.times', {}, t('times_n', { n }))))) : h('p.soft', {}, st.times ? t('times_n', { n: st.times }) : t('nobody'))),
    h('div', { style: { 'padding-top': '14px', display: 'grid', 'justify-items': 'start' } }, p.line && h('button.link', { onclick: () => { closeAll(); nav.showOnMap(p.id); } }, ico('map'), t('see_map')), h('button.link', { onclick: () => fixSign(p) }, ico('edit'), t('wrong_sign')), p.fixed && h('p.soft.small', {}, t('fixed'))),
  ];
}
const fact = (i, label, value, more) => h('div.fact', {}, h('div.row', {}, ico(i), label), h('b.nums', {}, value), more && h('small', {}, more));

const NS = 'http://www.w3.org/2000/svg';
const g = (tag, attrs = {}, text = null) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text != null) e.textContent = text; return e; };

/** Two hills drawn at their true angle, each with a skier on it. */
function wedges(p) {
  const el = g('svg', { viewBox: '0 0 340 132', class: 'plot', role: 'img', 'aria-label': `${t('average')} ${p.avg}%, ${t('steepest')} ${p.max}%` }), base = 92;
  [[p.avg, t('average'), 4], [p.max, t('steepest'), 180]].forEach(([pct, label, x], i) => {
    const a = degrees(pct), run = 152, hh = run * pct / 100, k = .36, sx = x + run * k, sy = base - hh * (1 - k);
    el.append(g('path', { d: `M${x} ${base}V${base - hh}L${x + run} ${base}Z`, fill: i ? COLORS[p.c] : '#CFDDE8', stroke: i ? COLORS[p.c] : '#CFDDE8', 'stroke-width': 4, 'stroke-linejoin': 'round' }));
    const sk = g('g', { transform: `translate(${sx} ${sy - 3}) rotate(${a})`, stroke: '#15202B', 'stroke-width': 2.8, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    sk.append(g('path', { d: 'M-14 0H12Q15 0 16-3' }), g('path', { d: 'M-3-1 3-7-3-13 4-20M4-20-5-15-12-9' }), g('circle', { cx: 8, cy: -25, r: 3.6, fill: '#15202B' })); el.append(sk);
    el.append(g('text', { x: x + 2, y: 111 }, label)); const big = g('text', { x: x + 2, y: 129, style: "font:400 17px 'Lilita One',sans-serif;fill:#15202B" }, `${fmt(p[i ? 'max' : 'avg'])}%  =  ${fmt(a)}°`); el.append(big);
  });
  return el;
}

/** The hill from the side. Slide a finger along it to read height and steepness. */
function profile(p) {
  const z = p.prof, n = z.length; if (!n || n < 4) return null;
  const W = 340, H = 128, top = 26, bottom = 104, hi = Math.max(...z), lo = Math.min(...z), X = i => 4 + i / (n - 1) * (W - 8), Y = v => bottom - (v - lo) / Math.max(12, hi - lo) * (bottom - top), step = p.len / (n - 1);
  const w = Math.max(1, Math.round(100 / step)), pct = i => { const a = Math.max(0, Math.min(n - 1 - w, i - (w >> 1))); return Math.round((z[a] - z[a + w]) / (w * step) * 100); };
  let s0 = 0, best = -1; for (let i = 0; i + w < n; i++) { const v = z[i] - z[i + w]; if (v > best) { best = v; s0 = i; } }
  const d = (a, b) => 'M' + Array.from({ length: b - a + 1 }, (_, i) => `${X(a + i).toFixed(1)} ${Y(z[a + i]).toFixed(1)}`).join('L');
  const el = g('svg', { viewBox: `0 0 ${W} ${H}`, class: 'plot', role: 'img', 'aria-label': `${fmt(z[0])} m – ${fmt(z[n - 1])} m` });
  el.append(g('path', { d: `${d(0, n - 1)}V${bottom + 4}H4Z`, fill: '#E6EEF5' }), g('path', { d: d(0, n - 1), fill: 'none', stroke: '#15202B', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }), g('path', { d: d(s0, s0 + w), fill: 'none', stroke: COLORS[p.c], 'stroke-width': 6, 'stroke-linecap': 'round' }));
  const a = g('text', { x: 4, y: 14 }, `${fmt(z[0])} m`), b = g('text', { x: W - 4, y: 124, 'text-anchor': 'end' }, `${fmt(z[n - 1])} m`), tip = g('text', { x: W / 2, y: 14, 'text-anchor': 'middle', style: 'fill:#15202B' }), hint = g('text', { x: 4, y: 124 }, t('profile'));
  const rule = g('line', { y1: 20, y2: bottom + 4, stroke: '#15202B', 'stroke-width': 1.5, 'stroke-dasharray': '2 4', visibility: 'hidden' }), dot = g('circle', { r: 6, fill: '#FFCE1F', stroke: '#15202B', 'stroke-width': 2.5, visibility: 'hidden' });
  el.append(a, b, tip, hint, rule, dot);
  const read = e => {
    const r = el.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width * W - 4) / (W - 8) * (n - 1)))), x = X(i);
    for (const q of [rule, dot]) q.setAttribute('visibility', 'visible'); rule.setAttribute('x1', x); rule.setAttribute('x2', x); dot.setAttribute('cx', x); dot.setAttribute('cy', Y(z[i])); a.textContent = ''; tip.textContent = t('here', { z: z[i], p: Math.abs(pct(i)) });
  };
  const off = () => { for (const q of [rule, dot]) q.setAttribute('visibility', 'hidden'); tip.textContent = ''; a.textContent = `${fmt(z[0])} m`; };
  el.addEventListener('pointerdown', read); el.addEventListener('pointermove', read); el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off);
  return el;
}

function fixSign(p) {
  let c = p.c; const num = h('input.field', { value: p.n, maxLength: 4, 'aria-label': t('number') }), name = h('input.field', { value: p.name, maxLength: 40, 'aria-label': t('name') });
  const s = sheet({ title: t('fix_title') }, h('div.stack', {}, h('label.stack', { style: { gap: '4px' } }, t('number'), num), h('label.stack', { style: { gap: '4px' } }, t('name'), name), colorPick(() => c, v => { c = v; }),
    h('button.btn.main.wide', { onclick: () => { fix(p.id, { n: num.value.trim(), name: name.value.trim() || p.name, c }); s.close(); } }, t('save')),
    state.fixes[p.id] && !p.own && h('button.btn.wide', { onclick: () => { fix(p.id, { n: undefined, name: undefined, c: undefined }); s.close(); } }, t('fix_reset'))));
}
