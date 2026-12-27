// The snowy 3D map. Pistes nobody has skied yet are thin; every piste you ski gets painted in, thick with a sunny edge.
import { DB, COLORS, piste, loadBase } from './data.js';
import { toXY, dist } from './geo.js';
import { SNOW, snowIcon, avatar } from './art.js';
import { draw, h } from './dom.js';

const base = new URL('../', import.meta.url).href, DEMO = [[11.10, 45.835], [11.37, 45.985]];
export let map = null;
let hooks = {}, selected = '', me = null, info = { count: new Map(), snow: new Map(), showSnow: false }, lastUser = null;

const empty = { type: 'FeatureCollection', features: [] };
const fc = features => ({ type: 'FeatureCollection', features });
const line = (coordinates, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates } });
const point = (coordinates, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates } });
const poly = (rings, properties = {}) => ({ type: 'Feature', properties, geometry: { type: 'Polygon', coordinates: rings } });
const z = (...s) => ['interpolate', ['exponential', 1.5], ['zoom'], ...s];
const COLOR = ['match', ['get', 'c'], 'blue', COLORS.blue, 'red', COLORS.red, COLORS.black];
const font = ['Nunito'];

function edges() {
  return fc(DB.edges.map(e => { const own = piste(e.own), done = e.in.some(id => info.count.get(id)); return line(e.line, { own: e.own, ins: '|' + e.in.join('|') + '|', c: own?.c ?? e.c, done }); }));
}
/** Where a piste's number sits: the middle of the part no other piste shares. */
const spots = new Map();
function spot(p) {
  if (!spots.has(p.id)) {
    const [a, b] = [...p.core].sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]))[0] ?? [0, 1], f = (a + b) / 2, L = p.line, seg = [0];
    for (let i = 1; i < L.length; i++) seg.push(seg[i - 1] + dist(toXY(...L[i - 1]), toXY(...L[i])));
    const want = seg[seg.length - 1] * f; let i = 1; while (i < seg.length - 1 && seg[i] < want) i++;
    const k = (want - seg[i - 1]) / (seg[i] - seg[i - 1] || 1); spots.set(p.id, [L[i - 1][0] + (L[i][0] - L[i - 1][0]) * k, L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k]);
  }
  return spots.get(p.id);
}
const discs = () => fc(DB.pistes.filter(p => p.line && p.n).map(p => point(spot(p), { id: p.id, img: `disc|${p.n}|${p.c}|${info.count.get(p.id) ?? 0}`, rank: (info.count.get(p.id) ? -9000 : 0) - p.len })));
const snows = () => fc(info.showSnow ? DB.pistes.filter(p => p.line && info.snow.has(p.id)).map(p => point(spot(p), { id: p.id, img: 'snow|' + info.snow.get(p.id) })) : []);

const PLACE = { hut: 'icon', sight: 'icon' };
const NAMES = { chair: 'lift', gondola: 'lift', drag: 'lift', carpet: 'carpet' };

function style() {
  const dem = { type: 'raster-dem', tiles: [base + 'data/dem/{z}/{x}/{y}.webp'], tileSize: 256, encoding: 'terrarium', minzoom: 8, maxzoom: 13, attribution: '© OpenStreetMap · Overture Maps · Copernicus DEM' };
  return {
    version: 8, sources: {
      dem, shade: { ...dem, attribution: '' },
      ...Object.fromEntries(['forest', 'water', 'streams', 'roads', 'houses', 'track'].map(k => [k, { type: 'geojson', data: empty }])),
      links: { type: 'geojson', data: fc(DB.links.map(l => line(l.line))) },
      lifts: { type: 'geojson', data: fc(DB.lifts.map(l => line(l.line, { id: l.id, name: l.name, t: l.t }))) },
      ends: { type: 'geojson', data: fc(DB.lifts.filter(l => l.t !== 'carpet').flatMap(l => [point(l.line[0]), point(l.line[l.line.length - 1])])) },
      edges: { type: 'geojson', data: edges(), tolerance: .2 }, discs: { type: 'geojson', data: discs() }, snows: { type: 'geojson', data: empty },
      places: { type: 'geojson', data: fc(DB.pois.map(p => point(p.at, { t: p.t, name: p.name, big: !!p.big, ele: p.ele ?? 0, img: PLACE[p.t] ? 'place|' + p.t : p.t === 'peak' ? 'place|peak' : '' }))) },
    },
    sky: { 'sky-color': '#69B8EC', 'horizon-color': '#E6F4FC', 'fog-color': '#E6F1F8', 'fog-ground-blend': .85, 'horizon-fog-blend': .6, 'sky-horizon-blend': .8, 'atmosphere-blend': 0 },
    terrain: { source: 'dem', exaggeration: 1.3 },
    light: { anchor: 'map', position: [1.3, 300, 40], color: '#fff', intensity: .35 },
    layers: [
      { id: 'snowfield', type: 'background', paint: { 'background-color': '#F7FAFD' } },
      { id: 'forest', type: 'fill', source: 'forest', paint: { 'fill-color': '#4E8E80', 'fill-opacity': .62, 'fill-antialias': false } },
      { id: 'trees', type: 'fill', source: 'forest', minzoom: 12.5, paint: { 'fill-pattern': 'trees', 'fill-opacity': z(12.5, 0, 14, .75) } },
      { id: 'water', type: 'fill', source: 'water', paint: { 'fill-color': '#B9DDF3' } },
      { id: 'streams', type: 'line', source: 'streams', minzoom: 13, paint: { 'line-color': '#A9D2EC', 'line-width': 1.5 } },
      { id: 'hills', type: 'hillshade', source: 'shade', paint: { 'hillshade-shadow-color': '#5E7FA6', 'hillshade-highlight-color': '#FFFFFF', 'hillshade-accent-color': '#8AA6C4', 'hillshade-exaggeration': .42, 'hillshade-illumination-direction': 315 } },
      { id: 'roads', type: 'line', source: 'roads', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['case', ['get', 'major'], '#A9B8C6', '#C6D2DC'], 'line-width': z(11, ['case', ['get', 'major'], 1, .3], 16, ['case', ['get', 'major'], 7, 3.5]) } },
      { id: 'links', type: 'line', source: 'links', minzoom: 13, layout: { 'line-cap': 'round' }, paint: { 'line-color': '#7FA3C7', 'line-width': 1.6, 'line-dasharray': [1, 2] } },
      { id: 'edge-case', type: 'line', source: 'edges', layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['case', ['get', 'done'], 1, 0] }, paint: { 'line-color': ['case', ['get', 'done'], '#FFCE1F', '#FFFFFF'], 'line-width': z(10.5, ['case', ['get', 'done'], 6, 3], 13, ['case', ['get', 'done'], 13, 6.5], 16, ['case', ['get', 'done'], 30, 15]) } },
      { id: 'edge-sel', type: 'line', source: 'edges', filter: ['in', '|?|', ['get', 'ins']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#15202B', 'line-width': z(10.5, 8, 13, 16, 16, 34) } },
      { id: 'edge', type: 'line', source: 'edges', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': COLOR, 'line-opacity': ['case', ['get', 'done'], 1, .72], 'line-width': z(10.5, ['case', ['get', 'done'], 3.4, 1.7], 13, ['case', ['get', 'done'], 7, 3.4], 16, ['case', ['get', 'done'], 19, 9]) } },
      { id: 'arrows', type: 'symbol', source: 'edges', minzoom: 13.4, layout: { 'symbol-placement': 'line', 'symbol-spacing': 90, 'icon-image': 'arrow', 'icon-allow-overlap': true, 'icon-ignore-placement': true, 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map', 'icon-size': z(13.4, .38, 16, 1) } },
      { id: 'lifts', type: 'line', source: 'lifts', paint: { 'line-color': '#33424F', 'line-width': z(11, 1, 14, 2, 16, 3.4), 'line-opacity': .85 } },
      { id: 'lift-ties', type: 'line', source: 'lifts', minzoom: 12.5, paint: { 'line-color': '#33424F', 'line-width': z(12.5, 4, 16, 13), 'line-dasharray': [.22, 2.6], 'line-opacity': .85 } },
      { id: 'houses', type: 'fill-extrusion', source: 'houses', minzoom: 13, paint: { 'fill-extrusion-color': '#E2B88C', 'fill-extrusion-height': ['*', 1.5, ['get', 'h']], 'fill-extrusion-opacity': .95 } },
      { id: 'track', type: 'line', source: 'track', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#15202B', 'line-width': 3, 'line-dasharray': [.2, 1.8] } },
      { id: 'lift-ends', type: 'circle', source: 'ends', minzoom: 12.3, paint: { 'circle-color': '#fff', 'circle-stroke-color': '#33424F', 'circle-stroke-width': 2, 'circle-radius': z(12.3, 2, 16, 5) } },
      { id: 'towns', type: 'symbol', source: 'places', filter: ['==', ['get', 't'], 'town'], layout: { 'text-field': ['get', 'name'], 'text-font': font, 'text-size': ['case', ['get', 'big'], 17, 14], 'symbol-sort-key': ['case', ['get', 'big'], 0, 5] }, paint: { 'text-color': '#15202B', 'text-halo-color': '#fff', 'text-halo-width': 2 } },
      { id: 'lift-names', type: 'symbol', source: 'lifts', minzoom: 14, filter: ['!=', ['get', 'name'], ''], layout: { 'symbol-placement': 'line-center', 'text-field': ['get', 'name'], 'text-font': font, 'text-size': 13, 'text-offset': [0, -1], 'text-max-angle': 60 }, paint: { 'text-color': '#33424F', 'text-halo-color': '#fff', 'text-halo-width': 2 } },
      { id: 'places', type: 'symbol', source: 'places', minzoom: 12.6, filter: ['!=', ['get', 't'], 'town'], layout: { 'icon-image': ['get', 'img'], 'icon-size': z(12.6, .7, 15, 1), 'text-field': ['step', ['zoom'], '', 13.6, ['get', 'name']], 'text-font': font, 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, .95], 'text-optional': true, 'text-max-width': 8 }, paint: { 'text-color': '#5A3A1E', 'text-halo-color': '#fff', 'text-halo-width': 2 } },
      { id: 'discs', type: 'symbol', source: 'discs', layout: { 'icon-image': ['get', 'img'], 'symbol-sort-key': ['get', 'rank'], 'icon-padding': 1, 'icon-size': z(10.5, .62, 13, .86, 15, 1.1), 'icon-allow-overlap': ['step', ['zoom'], false, 14.6, true] } },
      { id: 'snows', type: 'symbol', source: 'snows', layout: { 'icon-image': ['get', 'img'], 'icon-offset': [26, -22], 'icon-allow-overlap': true, 'icon-size': z(11, .6, 15, 1) } },
    ],
  };
}

// ---------------------------------------------------------------- little pictures for the map, drawn when first needed
const R = 3;
function canvas(w, hh) { const c = document.createElement('canvas'); c.width = w * R; c.height = hh * R; const x = c.getContext('2d'); x.scale(R, R); return [c, x]; }
const put = (id, [c, x], opt = {}) => { if (!map.hasImage(id)) map.addImage(id, x.getImageData(0, 0, c.width, c.height), { pixelRatio: R, ...opt }); };
const fallback = new Uint8Array(4);
async function picture(id) {
  const [kind, a, b, n] = id.split('|');
  if (kind === 'disc') {
    const pic = canvas(44, 44), x = pic[1], done = +n > 0, r = 13;
    x.shadowColor = 'rgba(21,32,43,.45)'; x.shadowBlur = 4 * R; x.shadowOffsetY = 1.5 * R; x.fillStyle = done ? '#FFCE1F' : '#fff'; x.beginPath(); x.arc(22, 22, r + (done ? 4.5 : 3), 0, 7); x.fill();
    x.shadowColor = 'transparent'; x.fillStyle = COLORS[b] ?? COLORS.blue; x.beginPath(); x.arc(22, 22, r, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${a.length > 2 ? 12.5 : 16}px 'Lilita One', sans-serif`; x.fillText(a, 22, 22.8);
    if (+n > 1) { x.font = `11px 'Lilita One', sans-serif`; const t = '×' + n, w = x.measureText(t).width + 8; x.fillStyle = '#15202B'; x.beginPath(); x.roundRect ? x.roundRect(43.5 - w, 2, w, 14, 7) : x.rect(43.5 - w, 2, w, 14); x.fill(); x.fillStyle = '#FFCE1F'; x.fillText(t, 43.5 - w / 2, 9.6); }
    return put(id, pic);
  }
  if (kind === 'arrow') { const pic = canvas(16, 16), x = pic[1]; x.strokeStyle = '#fff'; x.lineWidth = 2.6; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(6, 4); x.lineTo(10.5, 8); x.lineTo(6, 12); x.stroke(); return put(id, pic); }
  if (kind === 'trees') {
    const s = 34, pic = canvas(s, s), x = pic[1];
    for (const [cx, cy, k] of [[7, 13, 1], [22, 9, .8], [15, 27, .9], [30, 25, 1.05]]) { x.fillStyle = '#2F6E61'; x.beginPath(); x.moveTo(cx - 4 * k, cy + 4 * k); x.lineTo(cx, cy - 7 * k); x.lineTo(cx + 4 * k, cy + 4 * k); x.fill(); x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.moveTo(cx - 1.5 * k, cy - 3 * k); x.lineTo(cx, cy - 7 * k); x.lineTo(cx + 1.5 * k, cy - 3 * k); x.fill(); }
    return put(id, pic);
  }
  if (kind === 'place') {
    const pic = canvas(28, 28), x = pic[1]; x.lineJoin = x.lineCap = 'round';
    if (a === 'peak') { x.fillStyle = '#5A4632'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(14, 7); x.lineTo(21, 20); x.lineTo(7, 20); x.closePath(); x.stroke(); x.fill(); return put(id, pic); }
    x.fillStyle = a === 'hut' ? '#8A4B1F' : '#5A3F8C'; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(14, 14, 10, 0, 7); x.stroke(); x.fill(); x.lineWidth = 2; x.strokeStyle = x.fillStyle = '#fff';
    if (a === 'hut') { x.beginPath(); x.moveTo(9, 11.5); x.lineTo(16, 11.5); x.lineTo(16, 15); x.quadraticCurveTo(16, 18.5, 12.5, 18.5); x.quadraticCurveTo(9, 18.5, 9, 15); x.closePath(); x.fill(); x.beginPath(); x.arc(17, 14, 2, -1.5, 1.6); x.stroke(); x.lineWidth = 1.4; x.beginPath(); x.moveTo(11, 9.3); x.lineTo(11, 7.5); x.moveTo(14, 9.3); x.lineTo(14, 7.5); x.stroke(); }
    else { x.fillRect(9.5, 12.5, 9, 6); for (const q of [9.5, 13, 16.5]) x.fillRect(q, 9.5, 2, 3.5); }
    return put(id, pic);
  }
  if (kind === 'snow') {
    const src = snowIcon(a).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" '), img = new Image();
    img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(src); await img.decode().catch(() => {});
    const pic = canvas(36, 36), x = pic[1]; x.fillStyle = '#fff'; x.beginPath(); x.arc(18, 18, 17, 0, 7); x.fill(); try { x.drawImage(img, 3, 3, 30, 30); } catch { /* leave it blank */ }
    return put(id, pic);
  }
  if (!map.hasImage(id)) map.addImage(id, { width: 1, height: 1, data: fallback });
}

// ---------------------------------------------------------------- setup
export async function initMap(el, on) {
  hooks = on;
  if (!globalThis.maplibregl) await new Promise((ok, bad) => { const s = document.createElement('script'); s.src = base + 'vendor/maplibre-gl.js'; s.onload = ok; s.onerror = bad; document.head.append(s); });
  const ml = globalThis.maplibregl;
  await Promise.all(['16px "Lilita One"', '700 16px Nunito'].map(f => document.fonts.load(f).catch(() => {})));
  map = new ml.Map({ container: el, style: style(), center: [11.196, 45.885], zoom: 12.4, pitch: 56, bearing: 168, minZoom: 10.3, maxZoom: 17.4, maxPitch: 74, maxBounds: DEMO, attributionControl: false, dragRotate: true, touchPitch: true, fadeDuration: 120, localIdeographFontFamily: false, canvasContextAttributes: { antialias: true } });
  map.addControl(new ml.AttributionControl({ compact: true }), 'bottom-left');
  map.on('styleimagemissing', e => { picture(e.id); });
  for (const id of ['arrow', 'trees', 'place|hut', 'place|sight', 'place|peak']) picture(id);
  map.on('error', e => { if (!/dem|tile/i.test(String(e?.error?.url ?? e?.error?.message ?? ''))) console.warn('map:', e?.error?.message ?? e); });
  map.on('click', e => {
    const box = r => [[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]];
    const d = map.queryRenderedFeatures(box(10), { layers: ['discs', 'snows'] })[0]; if (d) return hooks.piste?.(d.properties.id);
    const near = map.queryRenderedFeatures(box(12), { layers: ['edge'] }); if (near.length) { const ins = near[0].properties.ins.split('|').filter(Boolean); return hooks.piste?.(ins.includes(selected) ? selected : near[0].properties.own); }
    const p = map.queryRenderedFeatures(box(12), { layers: ['places'] })[0]; if (p) return hooks.place?.(p.properties);
    const l = map.queryRenderedFeatures(box(10), { layers: ['lifts'] })[0]; if (l) return hooks.lift?.(l.properties.id);
    hooks.empty?.();
  });
  map.on('dragstart', () => hooks.moved?.());
  await new Promise(ok => map.once('load', ok));
  document.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
  loadBase().then(b => {
    const rings = f => typeof f[0][0] === 'number' ? [f] : f;
    map.getSource('forest').setData(fc(b.forest.map(f => poly(rings(f))))); map.getSource('water').setData(fc(b.water.map(f => poly(rings(f))))); map.getSource('streams').setData(fc(b.streams.map(l => line(l))));
    map.getSource('roads').setData(fc([...b.roads.minor.map(l => line(l, { major: false })), ...b.roads.major.map(l => line(l, { major: true }))])); map.getSource('houses').setData(fc(b.houses.map(([hh, ring]) => poly([ring], { h: hh }))));
  }).catch(e => console.warn('no background map', e));
  if (lastUser) setUser(...lastUser);
  refresh();
  return map;
}
const ready = () => map?.getSource('edges');

/** count: piste -> times skied; snow: piste -> latest report. */
export function setInfo(next) { info = { ...info, ...next }; refresh(); }
export function refresh() { if (!ready()) return; map.getSource('edges').setData(edges()); map.getSource('discs').setData(discs()); map.getSource('snows').setData(snows()); }
export function select(id) { selected = id ?? ''; if (ready()) map.setFilter('edge-sel', ['in', `|${id ?? '?'}|`, ['get', 'ins']]); }

const boundsOf = pts => { const x = pts.map(p => p[0]), y = pts.map(p => p[1]); return [[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]]; };
/** Look uphill, the way you see a piste from the valley. */
function uphill(lines) { let x = 0, y = 0; for (const l of lines) { const a = toXY(...l[l.length - 1]), b = toXY(...l[0]); x += b[0] - a[0]; y += b[1] - a[1]; } return Math.hypot(x, y) < 60 ? map.getBearing() : Math.atan2(x, y) * 180 / Math.PI; }
export let flat = false;
export function focus(ids, { low = .1, max = 15.4 } = {}) {
  if (!ready()) return;
  const lines = ids.map(id => piste(id)?.line).filter(Boolean); if (!lines.length) return;
  const H = map.getContainer().clientHeight;
  map.fitBounds(boundsOf(lines.flat()), { padding: { top: H * .2, left: 46, right: 62, bottom: H * low + 100 }, maxZoom: max, pitch: flat ? 0 : 58, bearing: flat ? 0 : uphill(lines), duration: 1300 });
}
export function setFlat(on) { flat = on; if (!ready()) return; map.setTerrain(on ? null : { source: 'dem', exaggeration: 1.3 }); map.easeTo({ pitch: on ? 0 : 56, bearing: on ? 0 : map.getBearing() || 168, duration: 700 }); }
export function setTrack(points) { if (ready()) map.getSource('track').setData(points.length > 1 ? line(points) : empty); }

/** The skier's own animal, standing where the phone is. */
export function setUser(lon, lat, who) {
  lastUser = [lon, lat, who]; if (!map) return;
  const key = `${who?.animal}${who?.color}`;
  if (!me || me.key !== key) { me?.marker.remove(); me = { key, marker: new globalThis.maplibregl.Marker({ element: h('div.me', {}, draw(avatar(who))), anchor: 'center' }).setLngLat([lon, lat]).addTo(map) }; }
  me.marker.setLngLat([lon, lat]);
}
export function flyTo(lon, lat, zoom = 15) { map?.easeTo({ center: [lon, lat], zoom: Math.max(map.getZoom(), zoom), duration: 1100 }); }
export const inside = (lon, lat) => lon > DEMO[0][0] && lon < DEMO[1][0] && lat > DEMO[0][1] && lat < DEMO[1][1];
export const heading = () => map?.getBearing() ?? 0;
export { SNOW, NAMES };
