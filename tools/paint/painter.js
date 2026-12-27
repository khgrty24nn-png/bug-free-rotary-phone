// Paints little ski-map pictures from the real terrain: one per piste for the sticker album, plus wide views.
// Runs in a browser page (see paint.mjs). Every hill, wood, lift and house is where it really is.
import { toXY, Dem, Path } from '../../js/geo.js';

const EX = 1.35, UP = 4;                      // height exaggeration; refinement of the 30 m elevation grid
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const css = c => `rgb(${c.map(v => Math.round(v)).join(',')})`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash = (i, j, k = 0) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// Blue pistes get a bright morning, red ones the pink evening glow of the Dolomites, black ones the night.
export const MOODS = {
  blue: { sky: ['#4FA8E8', '#A9D9F5', '#EAF7FD'], lit: '#FFFFFF', shade: '#A3BFE0', haze: '#D3E9F7', dark: '#1D5A50', leaf: '#46937C', wall: '#B5794A', glow: null, sun: [-.62, .30, .62] },
  red: { sky: ['#5B4B9A', '#E77F7A', '#FFD3A1'], lit: '#FFEADF', shade: '#8E84C4', haze: '#F5B9A6', dark: '#2B3C5E', leaf: '#6E6F8E', wall: '#8E5A52', glow: null, sun: [-.82, .10, .42] },
  black: { sky: ['#0A1130', '#1B2C63', '#4A69AC'], lit: '#D2DFFA', shade: '#40549A', haze: '#3C5492', dark: '#0C1C38', leaf: '#2C5470', wall: '#3A3550', glow: '#FFD45A', sun: [-.60, .20, .66] },
};
const RIBBON = { blue: '#1473E6', red: '#E0242B', black: '#16181D' };

let G, data, base, forest, sx, sy, cx, cy, NX, NY;
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

export async function load(root = '../../') {
  const get = p => fetch(root + p);
  [data, base] = await Promise.all(['data/pistes.json', 'data/base.json'].map(p => get(p).then(r => r.json())));
  const raw = new Uint16Array(await (await get('data/dem.bin')).arrayBuffer()), m = Dem.meta;
  const { nx, ny } = m, a = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {        // light blur: the source sees tree tops as bumps
    let s = 0, w = 0;
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
      const x = clamp(i + u, 0, nx - 1), y = clamp(j + v, 0, ny - 1), k = (2 - Math.abs(u)) * (2 - Math.abs(v));
      s += raw[y * nx + x] * k; w += k;
    }
    a[j * nx + i] = s / w / 10 * EX;
  }
  NX = (nx - 1) * UP + 1; NY = (ny - 1) * UP + 1;
  const cr = (p0, p1, p2, p3, t) => p1 + .5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
  const mid = new Float32Array(NX * ny); G = new Float32Array(NX * NY);
  for (let j = 0; j < ny; j++) for (let i = 0; i < NX; i++) {
    const c = Math.min(Math.floor(i / UP), nx - 2), t = i / UP - c, at = k => a[j * nx + clamp(k, 0, nx - 1)];
    mid[j * NX + i] = cr(at(c - 1), at(c), at(c + 1), at(c + 2), t);
  }
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
    const r = Math.min(Math.floor(j / UP), ny - 2), t = j / UP - r, at = k => mid[clamp(k, 0, ny - 1) * NX + i];
    G[j * NX + i] = cr(at(r - 1), at(r), at(r + 1), at(r + 2), t);
  }
  const [x0, y0] = toXY(m.w, m.n), [x1, y1] = toXY(m.w + m.dx, m.n - m.dy);
  sx = UP / (x1 - x0); sy = UP / (y1 - y0); cx = -x0 * sx; cy = -y0 * sy;
  forest = mask(ctx => { ctx.beginPath(); for (const f of base.forest) for (const ring of rings(f)) trace(ctx, ring); ctx.fill('evenodd'); });
  return data;
}
const rings = f => typeof f[0][0] === 'number' ? [f] : f;
const trace = (ctx, ring) => ring.forEach(([lon, lat], i) => { const [x, y] = toXY(lon, lat); ctx[i ? 'lineTo' : 'moveTo'](cx + x * sx, cy + y * sy); });
function mask(draw) {
  const c = canvasOf(NX, NY), ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.lineCap = ctx.lineJoin = 'round'; draw(ctx);
  const d = ctx.getImageData(0, 0, NX, NY).data, out = new Uint8Array(NX * NY);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4 + 3];
  return out;
}
function height(x, y) {
  const c = cx + x * sx, r = cy + y * sy;
  if (!(c >= 0 && r >= 0 && c < NX - 1 && r < NY - 1)) return -1e9;
  const i = c | 0, j = r | 0, u = c - i, v = r - j, k = j * NX + i;
  return (G[k] * (1 - u) + G[k + 1] * u) * (1 - v) + (G[k + NX] * (1 - u) + G[k + NX + 1] * u) * v;
}
const cell = (m, x, y) => { const c = Math.round(cx + x * sx), r = Math.round(cy + y * sy); return c < 0 || r < 0 || c >= NX || r >= NY ? 0 : m[r * NX + c]; };

// ---------------------------------------------------------------- camera
class Camera {
  constructor(W, H, target, yaw, pitch, D, fov = 34) {
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    this.f = [Math.cos(yaw) * cp, Math.sin(yaw) * cp, -sp];
    this.r = [Math.sin(yaw), -Math.cos(yaw), 0];
    const { r, f } = this;
    this.u = [r[1] * f[2], -r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    this.p = target.map((v, i) => v - f[i] * D);
    Object.assign(this, { W, H, D, target, yaw, pitch, F: H / 2 / Math.tan(fov * Math.PI / 360) });
  }
  to(q) {
    const v = [q[0] - this.p[0], q[1] - this.p[1], q[2] - this.p[2]], dot = a => v[0] * a[0] + v[1] * a[1] + v[2] * a[2], z = dot(this.f);
    return [this.W / 2 + dot(this.r) / z * this.F, this.H / 2 - dot(this.u) / z * this.F, z];
  }
}

function blocked(cam, q, slack) {                      // is there a hill between the camera and this spot?
  const d = [q[0] - cam.p[0], q[1] - cam.p[1], q[2] - cam.p[2]], L = Math.hypot(...d);
  for (let t = 40; t < L - slack; t += 25) if (cam.p[2] + d[2] * t / L < height(cam.p[0] + d[0] * t / L, cam.p[1] + d[1] * t / L) - 2) return true;
  return false;
}

/** Stand below the piste, look up along it, and step back until it fits the frame. */
function frame(pts, W, H, { box = [.14, .86, .35, .88], pitch = .33, fov = 34, yaw = null, near = 700 } = {}) {
  const n = pts.length, c = [0, 1, 2].map(i => pts.reduce((s, p) => s + p[i], 0) / n);
  if (yaw == null) {
    let gx = 0, gy = 0;
    for (const p of pts) { gx += (p[0] - c[0]) * (p[2] - c[2]); gy += (p[1] - c[1]) * (p[2] - c[2]); }
    yaw = Math.atan2(gy, gx);
  }
  let cam;
  for (; pitch < 1.15; pitch += .07) {
    let target = [...c], D = 1500;
    for (let k = 0; k < 24; k++) {
      cam = new Camera(W, H, target, yaw, pitch, D, fov);
      const q = pts.map(p => cam.to(p)), xs = q.map(p => p[0]), ys = q.map(p => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const mx = (x0 + x1) / 2 - W * (box[0] + box[1]) / 2, my = (y0 + y1) / 2 - H * (box[2] + box[3]) / 2, s = D / cam.F;
      target = target.map((v, i) => v + (cam.r[i] * mx - cam.u[i] * my) * s);
      const need = Math.max((x1 - x0) / (W * (box[1] - box[0])), (y1 - y0) / (H * (box[3] - box[2])), .02);
      D = Math.max(D * (1 + (need - 1) * .7), near);
    }
    cam = new Camera(W, H, target, yaw, pitch, D, fov);
    const low = cam.p[2] - height(cam.p[0], cam.p[1]) < 30 && height(cam.p[0], cam.p[1]) > 0;
    if (!low && pts.filter(p => blocked(cam, [p[0], p[1], p[2] + 6], 60)).length / n < .06) break;
  }
  return cam;
}

// ---------------------------------------------------------------- the picture
function paint(cam, mood, { SS = 2, seed = 1, keepClear = [], tree = null, ribbons = [] } = {}) {
  const { W, H, F, D } = cam, w = W * SS, h = H * SS, M = MOODS[mood];
  const cv = canvasOf(w, h), ctx = cv.getContext('2d'), img = ctx.createImageData(w, h), px = img.data, zb = new Float32Array(w * h).fill(1e9);
  const lit = hex(M.lit), shade = hex(M.shade), haze = hex(M.haze), dark = hex(M.dark), leaf = hex(M.leaf), sky = M.sky.map(hex);
  const span = W / F * D, treeW = tree ?? clamp(span / 62, 7, 30);        // metres across the picture; size of a tree
  const flat = Math.hypot(cam.f[0], cam.f[1]), fh = [cam.f[0] / flat, cam.f[1] / flat], s = M.sun;
  let L = [cam.r[0] * s[0] - fh[0] * s[1], cam.r[1] * s[0] - fh[1] * s[1], s[2]]; const ll = Math.hypot(...L); L = L.map(v => v / ll);
  const clear = mask(c => {
    c.lineWidth = 2 * Math.max(17, treeW * 1.05) * sx;
    for (const p of data.pistes) { c.beginPath(); trace(c, p.line); c.stroke(); }
    c.lineWidth = 2 * Math.max(8, treeW * .5) * sx;
    for (const l of data.lifts) { c.beginPath(); trace(c, l.line); c.stroke(); }
    for (const r of [...base.roads.major, ...base.roads.minor]) { c.beginPath(); trace(c, r); c.stroke(); }
  });
  const roads = mask(c => { c.lineWidth = Math.max(8, treeW * .4) * sx; for (const r of [...base.roads.major, ...base.roads.minor]) { c.beginPath(); trace(c, r); c.stroke(); } });
  const water = mask(c => { c.beginPath(); for (const f of base.water) for (const ring of rings(f)) trace(c, ring); c.fill('evenodd'); });
  const far = D + span * 1.5;
  const skyAt = v => v < .55 ? mix(sky[0], sky[1], v / .55) : mix(sky[1], sky[2], (v - .55) / .45);

  for (let i = 0; i < w; i++) {
    let start = 20;
    for (let j = h - 1; j >= 0; j--) {
      const a = ((i + .5) / SS - W / 2) / F, b = (H / 2 - (j + .5) / SS) / F;
      const d = [cam.f[0] + cam.r[0] * a + cam.u[0] * b, cam.f[1] + cam.r[1] * a + cam.u[1] * b, cam.f[2] + cam.u[2] * b];
      let t = start, tp = t, hit = false, first = true;
      for (let n = 0; n < 900 && t < 26000; n++) {
        const z = cam.p[2] + d[2] * t, g = height(cam.p[0] + d[0] * t, cam.p[1] + d[1] * t);
        if (g < -1e8) { if (t > D) break; tp = t; t += 60; continue; }
        const c = z - g;
        if (c <= 0) { if (first && t > 20) { t = tp = 20; first = false; continue; } hit = true; break; }
        first = false; tp = t; t += Math.max(1.5 + t * .0012, c * .5);
      }
      const o = (j * w + i) * 4;
      if (!hit) {
        const c = skyAt(clamp(j / SS / (H * .42), 0, 1)); px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
        continue;
      }
      for (let k = 0; k < 7; k++) { const m = (tp + t) / 2, z = cam.p[2] + d[2] * m; if (z <= height(cam.p[0] + d[0] * m, cam.p[1] + d[1] * m)) t = m; else tp = m; }
      start = Math.max(20, t * .82); zb[j * w + i] = t;
      const x = cam.p[0] + d[0] * t, y = cam.p[1] + d[1] * t, z = cam.p[2] + d[2] * t, e = 5 + t * .003;
      const nx = height(x - e, y) - height(x + e, y), ny = height(x, y - e) - height(x, y + e), nl = Math.hypot(nx, ny, 2 * e);
      let k = clamp((nx * L[0] + ny * L[1] + 2 * e * L[2]) / nl, 0, 1);
      let sh = 1;                                        // hills throw shadows
      for (let q = 30, n = 0; q < 2600 && n < 40; n++) {
        const gap = z + L[2] * q - height(x + L[0] * q, y + L[1] * q);
        if (gap < 0) { sh = 0; break; }
        sh = Math.min(sh, gap / q * 9); q += Math.max(18, gap * .7);
      }
      k = smooth(.25, .92, k) * (.35 + .65 * clamp(sh, 0, 1));
      let c = mix(shade, lit, k);
      const wood = cell(forest, x, y) > 128, open = cell(clear, x, y) > 128;
      if (wood && !open) { const n = hash(Math.round(x / 14), Math.round(y / 14)); c = mix(c, mix(dark, leaf, k * .7 + n * .3), t > far ? .86 : .42); }
      if (open && !wood) c = mix(c, lit, .18);
      if (cell(water, x, y) > 128) c = mix(c, mix(sky[1], lit, .35), .7);
      if (cell(roads, x, y) > 128) c = mix(c, mix(shade, dark, .32), .55);
      c = mix(c, haze, .9 * (1 - Math.exp(-Math.max(0, t - D * .9) / 6500)));
      px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  if (mood === 'black') {                                 // stars and a moon, only where there is sky
    for (let n = 0; n < 170; n++) {
      const x = hash(n, seed, 1) * w, y = hash(n, seed, 2) * h * .5, r = (hash(n, seed, 3) ** 3 * 1.5 + .5) * SS;
      if (zb[(y | 0) * w + (x | 0)] < 1e8 || zb[Math.min(h - 1, (y | 0) + 6 * SS) * w + (x | 0)] < 1e8) continue;
      ctx.fillStyle = `rgba(255,255,255,${.5 + hash(n, seed, 4) * .5})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    }
  }

  // Trees, houses and lifts, painted from far to near.
  const seen = (q, slack) => { const x = Math.round(q[0] * SS), y = Math.round(q[1] * SS); return q[2] > 20 && x >= 0 && y >= 0 && x < w && y < h && q[2] <= zb[y * w + x] + slack; };
  const things = [], reach = span * 1.55, mx = cam.target[0] + fh[0] * span * .45, my = cam.target[1] + fh[1] * span * .45, step = treeW * .86;
  for (let gi = Math.floor((mx - reach) / step); gi < (mx + reach) / step; gi++) for (let gj = Math.floor((my - reach) / step); gj < (my + reach) / step; gj++) {
    const x = (gi + .15 + hash(gi, gj, 5) * .7) * step, y = (gj + .15 + hash(gi, gj, 6) * .7) * step;
    if (cell(forest, x, y) < 128 || cell(clear, x, y) > 100) continue;
    const z = height(x, y), q = cam.to([x, y, z]);
    if (q[2] < 30 || q[0] < -20 || q[0] > W + 20 || q[1] < -20 || q[1] > H + 40) continue;
    const size = treeW * (.75 + hash(gi, gj, 7) * .55), up = cam.to([x, y, z + size * 1.25]);
    if (!seen(up, treeW * 2.5 + q[2] * .012) && !seen(cam.to([x, y, z + size * .5]), treeW * 2.5 + q[2] * .012)) continue;
    things.push({ z: q[2], q, w: size / q[2] * F, h: (q[1] - up[1]) * 1.25 + size * .45 / q[2] * F, v: hash(gi, gj, 8), k: 'tree' });
  }
  for (const [hgt, ring] of base.houses) {
    const p = ring.map(([lon, lat]) => toXY(lon, lat)), z = Math.min(...p.map(a => height(a[0], a[1])));
    const q0 = p.map(a => cam.to([a[0], a[1], z])), top = p.map(a => cam.to([a[0], a[1], z + hgt * EX * 1.25]));
    if (q0.some(q => q[2] < 30) || !top.some(q => seen(q, 60)) || Math.min(...q0.map(q => q[2])) > far * 1.3) continue;
    things.push({ z: Math.max(...q0.map(q => q[2])) - 4, q0, top, k: 'house', v: hash(ring.length, Math.round(hgt * 7), Math.round(p[0][0])) });
  }
  things.sort((a, b) => b.z - a.z);
  ctx.save(); ctx.scale(SS, SS); ctx.lineJoin = ctx.lineCap = 'round';
  const poly = (pts, fill) => { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1])); ctx.closePath(); ctx.fill(); };
  for (const o of things) {
    const fog = .85 * (1 - Math.exp(-Math.max(0, o.z - D * .9) / 6500)), tone = c => css(mix(c, haze, fog));
    if (o.k === 'tree') {
      const [x, y] = o.q, { w: a, h: b, v } = o, body = mix(dark, leaf, v * .45);
      if (a > 3.4) { ctx.fillStyle = css(mix(mix(shade, dark, .25), haze, fog)); ctx.globalAlpha = .35; ctx.beginPath(); ctx.ellipse(x + a * .35, y + .5, a * .62, a * .17, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      for (const [lo, hi, r] of a > 5 ? [[0, .62, .5], [.3, .84, .39], [.58, 1.04, .27]] : [[0, 1, .5]]) {
        poly([[x - a * r, y - b * lo], [x, y - b * hi], [x + a * r, y - b * lo]], tone(body));
        poly([[x - a * r, y - b * lo], [x, y - b * hi], [x - a * r * .1, y - b * lo]], tone(mix(body, leaf, .8)));
        if (v > .22) poly([[x - a * r * .62, y - b * (lo + (hi - lo) * .40)], [x, y - b * hi], [x + a * r * .22, y - b * (lo + (hi - lo) * .72)], [x - a * r * .12, y - b * (lo + (hi - lo) * .52)]], tone(lit));
      }
    } else {
      const n = o.q0.length;
      for (let i = 0; i < n - 1; i++) {
        const lightSide = o.q0[i + 1][0] < o.q0[i][0];
        poly([o.q0[i], o.q0[i + 1], o.top[i + 1], o.top[i]], tone(mix(hex(M.wall), dark, lightSide ? .12 : .42)));
      }
      poly(o.top, tone(lit));
      if (M.glow) { const a = o.q0.reduce((p, q) => q[1] > p[1] ? q : p), b = o.top[o.q0.indexOf(a)]; ctx.fillStyle = M.glow; const r = Math.max(.7, Math.abs(a[1] - b[1]) * .22); ctx.beginPath(); ctx.arc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r, 0, 7); ctx.fill(); }
    }
  }
  for (const l of data.lifts) {
    if (l.t === 'carpet') continue;
    const P = new Path(l.line), n = Math.max(2, Math.round(P.len / 85)), tall = Math.min(12 + treeW * .35, 22) * EX;
    const ink = mix(hex(mood === 'black' ? '#B9C8F0' : '#22303E'), haze, .15);
    let last = null;
    for (let i = 0; i <= n; i++) {
      const [x, y] = P.at(P.len * i / n), z = height(x, y), a = cam.to([x, y, z]), b = cam.to([x, y, z + tall]);
      const ok = seen(a, 30 + a[2] * .02) || seen(b, 30 + b[2] * .02), px1 = clamp(1.5 * D / a[2], .5, 2.4);
      ctx.strokeStyle = css(ink); ctx.globalAlpha = .85;
      if (ok) { ctx.lineWidth = px1; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.moveTo(b[0] - 2.2 * px1, b[1]); ctx.lineTo(b[0] + 2.2 * px1, b[1]); ctx.stroke(); }
      if (ok && last?.ok) {
        ctx.lineWidth = px1 * .55; ctx.beginPath(); ctx.moveTo(last.b[0], last.b[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        for (const f of [.3, .7]) {                       // chairs or cabins
          const x1 = last.b[0] + (b[0] - last.b[0]) * f, y1 = last.b[1] + (b[1] - last.b[1]) * f, k = px1 * 1.5;
          ctx.fillStyle = css(l.t === 'gondola' ? hex('#E0242B') : ink);
          ctx.fillRect(x1 - k * .8, y1 + k * .5, k * 1.6, k * 1.5);
        }
      }
      last = { b, ok }; ctx.globalAlpha = 1;
    }
  }
  for (const r of ribbons) drawRibbon(ctx, r.d, RIBBON[r.c], r.w ?? 3);
  ctx.restore();
  const out = canvasOf(W, H), oc = out.getContext('2d'); oc.imageSmoothingQuality = 'high'; oc.drawImage(cv, 0, 0, W, H);
  return out;
}

function drawRibbon(ctx, d, color, casing) {
  const p = new Path2D(d); ctx.lineJoin = 'round'; ctx.lineWidth = casing * 2; ctx.strokeStyle = '#fff'; ctx.stroke(p); ctx.fillStyle = color; ctx.fill(p); ctx.lineWidth = .8; ctx.strokeStyle = color; ctx.stroke(p);
}

const line3 = (line, step) => new Path(line).sample(step).map(([x, y]) => [x, y, height(x, y)]);

/** The piste as a tapering ribbon in picture coordinates: wide where it is close, thin where it is far. */
function ribbon(cam, line, px) {
  const P = new Path(line), n = clamp(Math.round(P.len / 14), 14, 160), half = px / 2 / cam.F * cam.D, L = [], R = [], mid = [];
  const raw = Array.from({ length: n + 1 }, (_, i) => P.at(P.len * i / n));
  const pts = raw.map((p, i) => { let x = 0, y = 0, k = 0; for (let j = Math.max(0, i - 2); j <= Math.min(n, i + 2); j++) { x += raw[j][0]; y += raw[j][1]; k++; } return i === 0 || i === n ? p : [x / k, y / k]; });
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l * half, ny = (b[0] - a[0]) / l * half, z = height(p[0], p[1]) + 1.5;
    L.push(cam.to([p[0] + nx, p[1] + ny, z])); R.push(cam.to([p[0] - nx, p[1] - ny, z])); mid.push(cam.to([p[0], p[1], z]));
  });
  const f = v => Math.round(v * 10) / 10, str = (a, close) => 'M' + simplify(a, .35).map(p => f(p[0]) + ' ' + f(p[1])).join('L') + (close ? 'Z' : '');
  return { d: str([...L, ...R.reverse()], true), line: str(mid), top: mid[0].slice(0, 2).map(f), end: mid[n].slice(0, 2).map(f) };
}
function simplify(p, tol) {
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const go = (a, b) => {
    let m = 0, k = -1; const [x0, y0] = p[a], dx = p[b][0] - x0, dy = p[b][1] - y0, l = Math.hypot(dx, dy) || 1;
    for (let i = a + 1; i < b; i++) { const e = l > .01 ? Math.abs((p[i][0] - x0) * dy - (p[i][1] - y0) * dx) / l : Math.hypot(p[i][0] - x0, p[i][1] - y0); if (e > m) { m = e; k = i; } }
    if (m > tol) { keep[k] = 1; go(a, k); go(k, b); }
  };
  const half = p.length >> 1; keep[half] = 1; go(0, half); go(half, p.length - 1);
  return p.filter((_, i) => keep[i]);
}

export function sticker(id, W = 560, H = 420) {
  const p = data.pistes.find(x => x.id === id), cam = frame(line3(p.line, 20), W, H);
  const cv = paint(cam, p.c, { seed: p.len });
  return { cv, rib: ribbon(cam, p.line, 12), c: p.c, look: { yaw: cam.yaw, pitch: cam.pitch, D: cam.D } };
}

/** A wide view with many pistes painted in. */
export function panorama({ W, H, ids, yaw, pitch, mood = 'blue', box, fov, px = 5, tree, casing = 1.4, SS = 2 }) {
  const list = data.pistes.filter(p => ids.includes(p.id)), cam = frame(list.flatMap(p => line3(p.line, 40)), W, H, { yaw, pitch, box, fov });
  return paint(cam, mood, { SS, tree, ribbons: list.sort((a, b) => 'blue red black'.indexOf(a.c) - 'blue red black'.indexOf(b.c)).map(p => ({ ...ribbon(cam, p.line, px), c: p.c, w: casing })) });
}
export { drawRibbon, RIBBON };
