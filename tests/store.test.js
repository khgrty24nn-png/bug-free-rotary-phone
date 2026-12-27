import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const disk = new Map(); globalThis.localStorage = { getItem: k => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, String(v)) };
const { setData, piste, goal, DB } = await import('../js/data.js');
const S = await import('../js/store.js');
const T = await import('../js/stats.js');
const C = await import('../js/codec.js');
setData(JSON.parse(readFileSync(new URL('../data/pistes.json', import.meta.url))));
const H = 3600_000, at = (day, h) => new Date(2026, 0, 10 + day, 0, 0).getTime() + h * H;
const other = f => { const mine = structuredClone(S.state); S.replaceAll({}); f(); const out = structuredClone(S.shareable()); S.replaceAll(mine); return out; };

test('a day in the diary adds up', () => {
  S.replaceAll({});
  const a = S.savePerson({ name: 'A', animal: 'fox', color: '#FFCE1F' }), b = S.savePerson({ name: 'B', animal: 'bear', color: '#2AA7E0' });
  S.add({ k: 'run', p: '8', t: at(0, 9.2), w: [a.id, b.id], s: 'groomed' });
  S.add({ k: 'run', p: '8', t: at(0, 10), w: [a.id], dur: 100, drop: 290, dist: 940 });
  S.add({ k: 'run', p: '10b', t: at(0, 11), w: [b.id], x: 2 });
  S.add({ k: 'run', p: 'L6', t: at(1, 11), w: [b.id] });
  assert.deepEqual(T.pisteStats('8').by, [[a.id, 2], [b.id, 1]]);
  assert.equal(T.pisteStats('8').times, 2); assert.equal(T.pisteStats('8').dur, 100); assert.equal(T.pisteStats('10b').times, 2);
  const s = T.sum(T.runs({ day: T.dayKey(at(0, 9)) }));
  assert.equal(s.runs, 4); assert.equal(s.drop, piste('8').drop + 290 + 2 * piste('10b').drop);
  assert.deepEqual([T.progress().n, T.progress().of, T.progress().bonus], [2, goal().length, 1]);
  assert.equal(T.board()[1].runs, 4); assert.equal(T.days().length, 2);
  const won = new Set(T.badges().filter(b => b.done).map(b => b.id));
  assert.ok(won.has('first') && won.has('black') && won.has('early') && won.has('all') && !won.has('ten'), [...won].join());
});

test('undo, corrections and own pistes', () => {
  S.replaceAll({});
  const e = S.add({ k: 'run', p: '9', t: at(0, 9), w: [] });
  S.remove(e.id); assert.equal(T.runs().length, 0); S.restore(e.id); assert.equal(T.runs().length, 1);
  S.fix('9', { name: 'Nuova', c: 'black' }); assert.equal(piste('9').name, 'Nuova'); assert.equal(piste('9').c, 'black'); assert.equal(piste('9').len, 2356);
  const id = S.addPiste({ n: '99', name: 'Secret', c: 'red' }); assert.equal(piste(id).own, true);
  assert.equal(goal().length, 52);
  S.load(); assert.equal(piste('9').name, 'Nuova', 'corrections survive a restart');
});

test('two phones end up with the same diary', () => {
  S.replaceAll({}); S.state.dev = 'aaa';
  S.savePerson({ name: 'A', animal: 'fox', color: '#FFCE1F' });
  S.add({ k: 'run', p: '8', t: at(0, 9.0), w: ['pA'] }); S.add({ k: 'run', p: '9', t: at(0, 10), w: ['pA'] });
  const mine = structuredClone(S.state);
  const theirs = other(() => { S.state.dev = 'bbb'; S.savePerson({ name: 'B', animal: 'owl', color: '#2AA7E0' }); S.add({ k: 'run', p: '8', t: at(0, 9.05), w: ['pB'] }); S.add({ k: 'snow', p: '12', t: at(0, 9.05), w: ['pB'], s: 'ice' }); });
  const news = S.merge(structuredClone(theirs)); assert.deepEqual([news.runs, news.people, news.snow, news.twins], [0, 1, 1, 1]);
  assert.equal(T.runs({ p: '8' }).length, 1); assert.deepEqual(T.runs({ p: '8' })[0].w, ['pA', 'pB']);
  const first = structuredClone(S.shareable());
  S.replaceAll({ ...theirs, people: Object.fromEntries(theirs.people.map(p => [p.id, p])), log: Object.fromEntries(theirs.log.map(e => [e.id, e])) });
  S.merge({ v: 1, people: Object.values(mine.people), log: Object.values(mine.log), fixes: {} });
  const norm = s => JSON.stringify([...s.log].sort((a, b) => a.id < b.id ? -1 : 1).map(e => [e.id, e.p, e.w, !!e.d]));
  assert.equal(norm(S.shareable()), norm(first));
  const again = S.merge(structuredClone(first)); assert.deepEqual([again.runs, again.people, again.snow, again.changes], [0, 0, 0, 0]);
  assert.throws(() => S.merge({ hello: 1 }));
});

test('codes survive the trip: QR frames in any order, and pasted text', () => {
  S.replaceAll({}); for (let i = 0; i < 6; i++) S.savePerson({ name: 'Zoë ' + i, animal: 'fox', color: '#FFCE1F' });
  const ids = S.people().map(p => p.id);
  for (let i = 0; i < 90; i++) S.add({ k: 'run', p: DB.pistes[i * 7 % 68].id, t: at(i / 30 | 0, 9 + i % 7), w: ids.slice(i % 4), s: 'groomed', dur: 100 + i, dist: 900 + i, drop: 200 + i });
  const data = S.shareable(), fr = C.frames(data); console.log(`  90 runs: ${fr.length} QR codes, ${C.toText(data).length} characters`);
  assert.ok(fr.length <= 16);
  const c = new C.Collector(); let out = null;
  for (const f of [...fr].reverse()) out = c.add(f) ?? out;
  assert.deepEqual(out, JSON.parse(JSON.stringify(data)));
  assert.equal(c.add(Uint8Array.from([1, 2, 3, 4, 5, 6, 7])), null);
  const code = C.toText(data), msg = `Ciao! ecco\n${code.slice(0, 300)}\n${code.slice(300)}`;
  assert.deepEqual(C.fromText(msg), JSON.parse(JSON.stringify(data))); assert.equal(C.fromText('ciao'), null);
});

test('tracks and GPX', () => {
  const pts = [[11.20031, 45.88721], [11.20101, 45.88701], [11.1999, 45.8851]];
  assert.deepEqual(C.unpackTrack(C.packTrack(pts)), pts);
  const g = C.toGpx([{ t: 1e12, dur: 60, trk: C.packTrack(pts) }], () => 'A & B'); assert.match(g, /A &amp; B/); assert.equal(g.match(/<trkpt/g).length, 3);
});

test('missions are the same on every phone and differ from day to day', () => {
  S.replaceAll({});
  const a = T.missions('2026-01-10').map(m => m.id + (m.x ?? '')), b = T.missions('2026-01-10').map(m => m.id + (m.x ?? ''));
  assert.deepEqual(a, b); assert.equal(new Set(a).size, 3);
  assert.ok(new Set(Array.from({ length: 9 }, (_, i) => T.missions('2026-01-1' + i).map(m => m.id).join())).size > 5);
  for (const l of 'CMSPT') assert.ok(goal().some(p => p.name[0] === l), l);
});
