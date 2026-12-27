// A picture of the day to send to the grandparents.
import { piste, COLORS, DB } from '../data.js';
import { people } from '../store.js';
import { runs, sum, dayNumber, compare } from '../stats.js';
import { avatar } from '../art.js';
import { t, fmt, dateName } from '../i18n.js';
import { shareFile } from '../fx.js';
import { toast } from '../dom.js';

const load = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const fromSvg = (s, w, h) => load('data:image/svg+xml;utf8,' + encodeURIComponent(s.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `)));

export async function shareDay(day) {
  const W = 1080, H = 1350, cv = document.createElement('canvas'), x = cv.getContext('2d'), list = runs({ day }), s = sum(list), like = compare(s.drop); cv.width = W; cv.height = H;
  const head = (px, text, X, Y, { fill = '#15202B', align = 'left' } = {}) => { x.font = `${px}px 'Lilita One', sans-serif`; x.textAlign = align; x.fillStyle = fill; x.fillText(text, X, Y); };
  const count = new Map(); for (const e of list) count.set(e.p, (count.get(e.p) ?? 0) + (e.x ?? 1));
  const top = [...count].sort((a, b) => b[1] - a[1] || 'black red blue'.indexOf(piste(a[0])?.c) - 'black red blue'.indexOf(piste(b[0])?.c)).slice(0, 6);
  const hello = await load('art/hello.webp'); x.fillStyle = '#4FA8E8'; x.fillRect(0, 0, W, H); if (hello) { const k = W / hello.width; x.drawImage(hello, 0, 0, W, hello.height * k); } x.fillStyle = 'rgba(233,241,247,.93)'; x.beginPath(); x.roundRect?.(36, 250, W - 72, H - 286, 46); x.fill();
  await document.fonts.load("40px 'Lilita One'");
  // The logo is drawn by hand: an SVG picture cannot see the page's fonts.
  x.save(); x.translate(W / 2, 175); x.rotate(-.06); x.lineJoin = 'round'; x.font = "150px 'Lilita One'"; x.textAlign = 'center'; x.strokeStyle = x.fillStyle = '#15202B'; x.lineWidth = 34; x.strokeText('Pista!', 5, 12); x.strokeStyle = '#fff'; x.lineWidth = 26; x.strokeText('Pista!', 0, 0); x.fillStyle = '#FFCE1F'; x.fillText('Pista!', 0, 0); x.restore();
  head(64, `${t('day', { n: dayNumber(day) })} · Folgaria`, 80, 345); x.font = "700 32px 'Nunito'"; x.fillStyle = '#4A5A69'; x.fillText(dateName(day), 82, 392);
  const w = 290, hh = 218, gapX = 24;
  for (const [i, [id, n]] of top.entries()) {
    const p = piste(id), X = 81 + (i % 3) * (w + gapX), Y = 432 + Math.floor(i / 3) * 312, r = DB.ribbons[id], img = r && await load(`art/p/${id}.webp`);
    x.save(); x.translate(X + w / 2, Y + 145); x.rotate((i % 2 ? 1 : -1) * .018); x.translate(-w / 2, -145); x.shadowColor = 'rgba(21,32,43,.35)'; x.shadowBlur = 22; x.shadowOffsetY = 7; x.fillStyle = '#fff'; x.beginPath(); x.roundRect ? x.roundRect(0, 0, w, 290, 22) : x.rect(0, 0, w, 290); x.fill(); x.shadowColor = 'transparent';
    if (img) { x.drawImage(img, 9, 9, w - 18, hh - 14); x.save(); x.translate(9, 9); x.scale((w - 18) / 560, (hh - 14) / 420); const path = new Path2D(r.d); x.lineJoin = 'round'; x.lineWidth = 8; x.strokeStyle = '#fff'; x.stroke(path); x.fillStyle = COLORS[p.c]; x.fill(path); x.restore(); } else { x.fillStyle = COLORS[p.c]; x.fillRect(9, 9, w - 18, hh - 14); }
    x.fillStyle = '#fff'; x.beginPath(); x.arc(26, 26, 33, 0, 7); x.fill(); x.fillStyle = COLORS[p.c]; x.beginPath(); x.arc(26, 26, 27, 0, 7); x.fill(); head(p.n.length > 2 ? 22 : 29, String(p.n || '•'), 26, 36, { fill: '#fff', align: 'center' });
    if (n > 1) { x.font = "28px 'Lilita One'"; const tw = x.measureText('×' + n).width + 24; x.fillStyle = '#FFCE1F'; x.beginPath(); x.roundRect ? x.roundRect(w - tw + 6, -8, tw, 44, 20) : x.rect(w - tw, -8, tw, 44); x.fill(); head(28, '×' + n, w - tw / 2 + 6, 24, { align: 'center' }); }
    let size = 27, name = p.name; x.font = `${size}px 'Lilita One'`; while (x.measureText(name).width > w - 28 && size > 17) x.font = `${--size}px 'Lilita One'`; head(size, name, 15, 258); x.restore();
  }
  const two = top.length > 3, y = two ? 1102 : 850, cells = [[t('by_runs'), fmt(s.runs)], [t('drop'), `${fmt(s.drop)} m`], [t('length'), `${fmt(s.dist / 1000, 1)} km`]];
  cells.forEach(([k, v], i) => { head(62, v, 81 + i * 314, y); x.font = "800 28px 'Nunito'"; x.fillStyle = '#4A5A69'; x.fillText(k, 83 + i * 314, y + 38); });
  if (like) { x.font = "800 29px 'Nunito'"; x.fillStyle = '#15202B'; x.fillText(t('like', { n: fmt(like.n, 1), x: t('t_' + like.id) }), 83, y + (two ? 80 : 98)); }
  const crew = people().filter(p => list.some(e => e.w.includes(p.id))).slice(0, 9); for (const [i, p] of crew.entries()) { const a = await fromSvg(avatar(p), 200, 204); if (a) x.drawImage(a, 78 + i * 104, H - 144, 94, 96); }
  const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .9)); if (!blob) return toast('…');
  await shareFile(blob, `pista-${day}.jpg`, 'Pista!');
}
