// Carries the diary from phone to phone without any server: as a series of QR codes, or as one long code to paste.
import { deflateSync, inflateSync, strToU8, strFromU8 } from '../vendor/fflate.js';

export const PREFIX = 'PISTA1.';
const CHUNK = 330;                                  // bytes per QR code: small enough to scan with cold hands

export const pack = data => deflateSync(strToU8(JSON.stringify(data)), { level: 9 });
export const unpack = bytes => JSON.parse(strFromU8(inflateSync(bytes)));

export function toText(data) {
  let s = ''; for (const b of pack(data)) s += String.fromCharCode(b);
  return PREFIX + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** Finds the code anywhere in a pasted message, even if the messenger broke it into lines. */
export function fromText(text) {
  const at = text.indexOf(PREFIX); if (at < 0) return null;
  const m = text.slice(at + PREFIX.length).replace(/\s+/g, '').match(/^[\w-]+/); if (!m) return null;
  const b = atob(m[0].replace(/-/g, '+').replace(/_/g, '/'));
  return unpack(Uint8Array.from(b, c => c.charCodeAt(0)));
}

/** Split into numbered frames: 'P', set id, index, count, then data. */
export function frames(data) {
  const bytes = pack(data), n = Math.max(1, Math.ceil(bytes.length / CHUNK));
  if (n > 255) throw new Error('too much for QR codes');
  let sum = 7; for (const b of bytes) sum = (sum * 31 + b) & 0xffff;
  return Array.from({ length: n }, (_, i) => Uint8Array.from([80, sum >> 8, sum & 255, i, n, ...bytes.subarray(i * CHUNK, (i + 1) * CHUNK)]));
}

/** Collects frames in any order until the set is complete. */
export class Collector {
  constructor() { this.parts = new Map(); this.set = null; this.n = 0; }
  /** Returns the data once complete, otherwise null. */
  add(bytes) {
    if (!bytes || bytes.length < 6 || bytes[0] !== 80 || bytes[3] >= bytes[4]) return null;
    const set = bytes[1] << 8 | bytes[2];
    if (set !== this.set || bytes[4] !== this.n) { this.parts.clear(); this.set = set; this.n = bytes[4]; }
    this.parts.set(bytes[3], Uint8Array.from(bytes.slice(5)));
    if (this.parts.size < this.n) return null;
    const all = []; for (let i = 0; i < this.n; i++) all.push(...this.parts.get(i));
    try { return unpack(Uint8Array.from(all)); } catch { this.parts.clear(); return null; }
  }
  get got() { return [...this.parts.keys()]; }
}

/** GPS tracks in the diary: a compact text of [lon, lat] steps, about 5 characters a point. */
export function packTrack(points) {
  let out = '', a = 0, b = 0;
  const put = v => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { out += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } out += String.fromCharCode(v + 63); };
  for (const [lon, lat] of points) { const x = Math.round(lon * 1e5), y = Math.round(lat * 1e5); put(y - b); put(x - a); a = x; b = y; }
  return out;
}
export function unpackTrack(s) {
  const out = []; let i = 0, a = 0, b = 0;
  const take = () => { let v = 0, k = 0, c; do { c = s.charCodeAt(i++) - 63; v |= (c & 31) << k; k += 5; } while (c >= 32); return v & 1 ? ~(v >> 1) : v >> 1; };
  while (i < s.length) { b += take(); a += take(); out.push([a / 1e5, b / 1e5]); }
  return out;
}

export function toGpx(list, nameOf) {
  const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const trk = list.filter(e => e.trk).map(e => {
    const pts = unpackTrack(e.trk), t1 = e.t, t0 = t1 - (e.dur ?? 120) * 1000;
    return `<trk><name>${esc(nameOf(e))}</name><trkseg>${pts.map(([lon, lat], i) => `<trkpt lat="${lat}" lon="${lon}"><time>${new Date(t0 + (t1 - t0) * i / Math.max(1, pts.length - 1)).toISOString()}</time></trkpt>`).join('')}</trkseg></trk>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Pista!" xmlns="http://www.topografix.com/GPX/1/1">${trk.join('')}</gpx>\n`;
}
