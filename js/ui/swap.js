// Swapping albums between two phones, side by side on the chairlift: QR codes, or a message.
import { h, sheet, ico, fill, toast } from '../dom.js';
import { shareable, merge } from '../store.js';
import { frames, Collector, toText, fromText } from '../codec.js';
import { trophies, unlocked } from '../stats.js';
import { t } from '../i18n.js';
import { play, confetti } from '../fx.js';
import { party } from './party.js';

export function swap() {
  const s = sheet({ title: t('swap') }, h('div.stack', {}, h('p.soft', {}, t('swap_x')),
    h('button.btn.main.wide', { onclick: show }, ico('qr'), t('swap_show')), h('button.btn.main.wide', { onclick: scan }, ico('camera'), t('swap_scan')),
    h('div.row', {}, h('button.btn.grow', { onclick: send }, ico('share'), t('swap_text')), h('button.btn.grow', { onclick: paste }, ico('copy'), t('swap_paste')))));
  return s;
}

async function show() {
  const { default: qrcode } = await import('../../vendor/qrcode.mjs'), parts = frames(shareable()), cv = document.createElement('canvas'), dots = h('div.blocks', {}, parts.length > 1 && parts.map(() => h('i')));
  const draws = parts.map(bytes => { const q = qrcode(0, 'L'); q.addData(Array.from(bytes, b => String.fromCharCode(b)).join(''), 'Byte'); q.make(); return q; });
  let i = -1;
  const next = () => {
    i = (i + 1) % draws.length; const q = draws[i], n = q.getModuleCount(), k = 6, pad = 3, x = (cv.width = cv.height = (n + pad * 2) * k, cv.getContext('2d'));
    x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.width); x.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect((c + pad) * k, (r + pad) * k, k, k);
    [...dots.children].forEach((d, j) => { d.className = j === i ? 'ok' : ''; });
  };
  const timer = setInterval(next, 420); next();
  sheet({ title: t('swap_show'), onclose: () => clearInterval(timer) }, h('div.stack', {}, h('div.qr', {}, cv), dots, h('p.center.soft', {}, t('swap_hold')), h('button.btn.wide', { onclick: scan }, ico('camera'), t('swap_scan'))));
}

function done(data) {
  try {
    const before = trophies(), n = merge(data), nothing = !n.runs && !n.people && !n.snow && !n.changes && !n.twins; play('badge'); if (!nothing) confetti(110);
    toast(nothing ? t('swap_same') : `${t('swap_done')} ${t('swap_news', { r: t('runs', { n: n.runs }), p: t('people_n', { n: n.people }) })}`, { art: ico('check'), ms: 7000 });
    const won = unlocked(before); party({ stickers: won.stickers.length > 3 ? [] : won.stickers, badges: won.badges.slice(0, 2), missions: [] }); return true;
  } catch (e) { console.warn(e); toast(t('swap_bad')); return false; }
}

async function scan() {
  const video = h('video', { playsInline: true, muted: true, autoplay: true }), info = h('p.center', {}, t('swap_aim')), blocks = h('div.blocks'), got = new Collector();
  let stream = null, open = true, timer = null;
  const s = sheet({ title: t('swap_scan'), onclose: () => { open = false; clearTimeout(timer); stream?.getTracks().forEach(x => x.stop()); } }, h('div.stack', {}, h('div.cam', {}, video), blocks, info, h('button.btn.wide', { onclick: () => { s.close(); show(); } }, ico('qr'), t('swap_now_me'))));
  try {
    if (!globalThis.jsQR) await new Promise((ok, bad) => { const e = document.createElement('script'); e.src = new URL('../../vendor/jsqr.js', import.meta.url).href; e.onload = ok; e.onerror = bad; document.head.append(e); });
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } } });
    if (!open) return stream.getTracks().forEach(x => x.stop());
    video.srcObject = stream; await video.play().catch(() => {});
  } catch (e) { console.warn('camera', e); s.close(); return toast(t('cam_none')); }
  const cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
  (function look() {
    if (!open) return;
    const w = video.videoWidth, hh = video.videoHeight, side = Math.min(w, hh);
    if (side) {
      cv.width = cv.height = 560; x.drawImage(video, (w - side) / 2, (hh - side) / 2, side, side, 0, 0, 560, 560);
      const code = globalThis.jsQR(x.getImageData(0, 0, 560, 560).data, 560, 560, { inversionAttempts: 'dontInvert' });
      if (code) { const n = got.got.length, data = got.add(code.binaryData); if (got.got.length > n) play('tap'); if (got.n > 1) { fill(blocks, Array.from({ length: got.n }, (_, i) => h('i', { class: got.parts.has(i) ? 'ok' : '' }))); info.textContent = t('swap_got', { a: got.got.length, b: got.n }); } if (data) { s.close(); done(data); return; } }
    }
    timer = setTimeout(look, 60);
  })();
}

async function send() {
  const text = `${t('swap_msg')}\n\n${toText(shareable())}`;
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast(t('copied'), { art: ico('check') }); } catch { const s = sheet({ title: t('swap_text') }, h('textarea.field', { rows: 7, value: text, readOnly: true, onfocus: e => e.target.select() }), h('button.btn.wide', { onclick: () => s.close() }, t('ok'))); }
}
function paste() {
  const box = h('textarea.field', { rows: 5, placeholder: t('swap_ph'), 'aria-label': t('swap_ph') });
  const read = () => { let data = null; try { data = fromText(box.value); } catch (e) { console.warn(e); } if (!data) return toast(t('swap_bad')); if (done(data)) s.close(); };
  const s = sheet({ title: t('swap_paste') }, h('div.stack', {}, box, h('button.btn.main.wide', { onclick: async () => { if (!box.value.trim()) { try { box.value = await navigator.clipboard.readText(); } catch { return box.focus(); } } read(); } }, t('swap_read'))));
}
