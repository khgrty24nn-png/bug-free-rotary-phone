// The ski area itself: pistes, lifts, places, terrain. Loaded once; corrections made by the skiers go on top.
import { Dem } from './geo.js';

export const DB = { zones: [], pistes: [], byId: new Map(), lifts: [], liftById: new Map(), pois: [], edges: [], links: [], ribbons: {}, dem: null };
export const BONUS = 'lavarone';                    // a separate ski area next door: does not count towards a full album
export const OWN = 'own';                           // the page for pistes the skiers added themselves
export const COLORS = { blue: '#1473E6', red: '#E0242B', black: '#16181D' };

const root = new URL('../', import.meta.url);
const get = p => fetch(new URL(p, root)).then(r => { if (!r.ok) throw new Error(`${p}: ${r.status}`); return r; });

export function setData(json, ribbons = {}, dem = null) {
  Object.assign(DB, json, { ribbons, dem });
  DB.original = json.pistes;
  DB.liftById = new Map(json.lifts.map(l => [l.id, l]));
  applyFixes({});
}

export async function loadData() {
  const [json, ribbons, dem] = await Promise.all([get('data/pistes.json').then(r => r.json()), get('data/ribbons.json').then(r => r.json()), get('data/dem.bin').then(r => r.arrayBuffer())]);
  setData(json, ribbons, new Dem(dem));
}
export const loadBase = () => get('data/base.json').then(r => r.json());

/** fixes: { pisteId: { n, name, c, u } } from people who read the sign, plus whole pistes they added (own: 1). */
export function applyFixes(fixes) {
  const pick = f => Object.fromEntries(['n', 'name', 'c'].filter(k => f[k] != null).map(k => [k, f[k]]));
  DB.pistes = DB.original.map(p => fixes[p.id] ? { ...p, ...pick(fixes[p.id]), fixed: true } : p);
  for (const [id, f] of Object.entries(fixes)) if (f.own && !f.d) DB.pistes.push({ id, n: '', name: '?', c: 'blue', kind: 'piste', ...pick(f), z: OWN, own: true, len: f.len ?? 0, drop: f.drop ?? 0 });
  DB.byId = new Map(DB.pistes.map(p => [p.id, p]));
}

export const piste = id => DB.byId.get(id);
export const pages = () => [...DB.zones, ...(DB.pistes.some(p => p.own) ? [{ id: OWN }] : [])].map(z => ({ ...z, pistes: DB.pistes.filter(p => p.z === z.id) }));
export const goal = () => DB.pistes.filter(p => p.z !== BONUS && !p.own);
export const huts = () => DB.pois.filter(p => p.t === 'hut');
