// Small geometry kit. Everything the tracker measures is done in local metres (x east, y north),
// which over a 15 km ski area is as good as anything fancier.

const LAT0 = 45.9, LON0 = 11.2, RAD = Math.PI / 180;
const KY = 111132.95 - 559.85 * Math.cos(2 * LAT0 * RAD);
const KX = 111412.88 * Math.cos(LAT0 * RAD) - 93.5 * Math.cos(3 * LAT0 * RAD);

export const toXY = (lon, lat) => [(lon - LON0) * KX, (lat - LAT0) * KY];
export const toLL = (x, y) => [LON0 + x / KX, LAT0 + y / KY];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function metresBetween(a, b) {           // two [lon, lat] pairs
  return dist(toXY(a[0], a[1]), toXY(b[0], b[1]));
}

/** A polyline in metres that knows its own length and can be walked, cut and measured against. */
export class Path {
  constructor(lonlats) {
    this.p = lonlats.map(([lon, lat]) => toXY(lon, lat));
    this.s = [0];
    for (let i = 1; i < this.p.length; i++) this.s.push(this.s[i - 1] + dist(this.p[i - 1], this.p[i]));
    this.len = this.s[this.s.length - 1];
    const xs = this.p.map(q => q[0]), ys = this.p.map(q => q[1]);
    this.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  at(s) {
    s = clamp(s, 0, this.len);
    let i = 1;
    while (i < this.s.length - 1 && this.s[i] < s) i++;
    const f = (s - this.s[i - 1]) / (this.s[i] - this.s[i - 1] || 1), a = this.p[i - 1], b = this.p[i];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  sample(step) {
    const n = Math.max(2, Math.round(this.len / step) + 1), out = [];
    for (let i = 0; i < n; i++) out.push(this.at(this.len * i / (n - 1)));
    return out;
  }
  /** Nearest spot on the line: d = how far away, s = how far along. */
  nearest(q) {
    let best = { d: Infinity, s: 0, i: 0 };
    for (let i = 1; i < this.p.length; i++) {
      const a = this.p[i - 1], b = this.p[i], vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1;
      const f = clamp(((q[0] - a[0]) * vx + (q[1] - a[1]) * vy) / L2, 0, 1);
      const d = Math.hypot(q[0] - a[0] - f * vx, q[1] - a[1] - f * vy);
      if (d < best.d) best = { d, s: this.s[i - 1] + f * Math.sqrt(L2), i };
    }
    return best;
  }
  heading(i) { const a = this.p[i - 1], b = this.p[i]; return Math.atan2(b[0] - a[0], b[1] - a[1]) / RAD; }
  away(q) {                                       // cheap lower bound on the distance to the line
    const [x0, y0, x1, y1] = this.box;
    return Math.hypot(Math.max(x0 - q[0], 0, q[0] - x1), Math.max(y0 - q[1], 0, q[1] - y1));
  }
}

/** Ground height from the bundled elevation grid (data/dem.bin, uint16 decimetres, north-west corner first). */
export class Dem {
  static meta = { w: 11.13, n: 45.97, dx: 0.0004, dy: 0.0003, nx: 538, ny: 401 };
  constructor(buffer) { this.z = new Uint16Array(buffer); }
  at(lon, lat) {
    const m = Dem.meta, c = (lon - m.w) / m.dx, r = (m.n - lat) / m.dy;
    if (!(c >= 0 && r >= 0 && c < m.nx - 1 && r < m.ny - 1)) return null;
    const i = Math.floor(c), j = Math.floor(r), u = c - i, v = r - j, z = (a, b) => this.z[b * m.nx + a];
    return (z(i, j) * (1 - u) * (1 - v) + z(i + 1, j) * u * (1 - v) + z(i, j + 1) * (1 - u) * v + z(i + 1, j + 1) * u * v) / 10;
  }
}

export const degrees = pct => Math.atan(pct / 100) / RAD;
