import test from 'node:test';
import assert from 'node:assert/strict';
import { analyse, prepare, Recorder, pistesNear } from '../js/track.js';
import { data, dem, simulate, sleep, liftsFor } from './sim.js';

const ctx = prepare(data.pistes, data.lifts);
const planFor = id => { const { up, down } = liftsFor(id); return [...(up ? [{ lift: up }] : []), { piste: id }, ...(down ? [{ lift: down }] : [])]; };
const runs = ev => ev.filter(e => e.type === 'run');

test('every piste is recognised from a noisy recording', () => {
  const misses = []; let ok = 0, all = 0;
  for (const p of data.pistes) for (let seed = 1; seed <= 6; seed++) {
    const { points } = simulate(planFor(p.id), { seed: seed * 97 + p.len, noise: 5 });
    const got = runs(analyse(points, ctx, dem).events).flatMap(e => e.piste ?? `?${e.ask}`);
    all++;
    if (got.length === 1 && got[0] === p.id) ok++; else misses.push(`${p.id}#${seed}: ${got.join(' + ') || 'nothing'}`);
  }
  console.log(`  exact: ${ok}/${all}`); if (misses.length) console.log('  misses:\n   ' + misses.join('\n   '));
  assert.ok(ok / all >= .93, `${ok}/${all}`);
});

test('worse reception still finds the piste, or asks with the right one among the answers', () => {
  let ok = 0, all = 0; const misses = [];
  for (const p of data.pistes) for (let seed = 1; seed <= 3; seed++) {
    const { points } = simulate(planFor(p.id), { seed: seed * 31 + p.len, noise: 9 });
    const e = runs(analyse(points, ctx, dem).events); all++;
    if (e.some(x => x.piste === p.id || x.ask?.includes(p.id))) ok++; else misses.push(p.id + ': ' + e.map(x => x.piste ?? '?' + x.ask).join(' + '));
  }
  console.log(`  found or offered: ${ok}/${all}`, misses.join(' | '));
  assert.ok(ok / all >= .95, `${ok}/${all}`);
});

test('phone asleep during the run: the right piste is among the suggestions', () => {
  let ok = 0, first = 0, all = 0; const misses = [];
  for (const p of data.pistes.filter(p => p.len > 350)) for (let seed = 1; seed <= 3; seed++) {
    const plan = planFor(p.id), sim = simulate(plan, { seed: seed * 13 + p.len });
    const { points } = sleep(sim, plan.findIndex(l => l.piste), .02, .97);
    const e = runs(analyse(points, ctx, dem).events), offered = e.flatMap(x => x.piste ? [x.piste] : x.ask); all++;
    if (offered.includes(p.id)) ok++; else misses.push(`${p.id}: ${offered.join(',') || 'nothing'}`);
    if (offered[0] === p.id) first++;
  }
  console.log(`  offered: ${ok}/${all}, first: ${first}`, [...new Set(misses)].join(' | '));
  assert.ok(ok / all >= .9, `${ok}/${all}`);
});

test('lifts are recognised', () => {
  let ok = 0, all = 0; const misses = [];
  for (const l of data.lifts.filter(l => l.len > 90)) for (let seed = 1; seed <= 3; seed++) {
    const { points } = simulate([{ lift: l.id }], { seed: seed * 7 + l.len });
    const got = analyse(points, ctx, dem).events.filter(e => e.type === 'lift').map(e => e.lift); all++;
    if (got.length === 1 && got[0] === l.id) ok++; else misses.push(`${l.id} ${l.name || l.t} ${l.len}m: ${got}`);
  }
  console.log(`  ${ok}/${all}`, [...new Set(misses)].join(' | '));
  assert.ok(ok / all >= .93, `${ok}/${all}`);
});

test('a live recording reports each run once, in order, with sane numbers', () => {
  const lift = (a, b) => data.lifts.find(l => l.name === `${a} - ${b}`).id;
  const FG = lift('Fondo Grande', 'Sommo Alto'), MA = lift('Fondo Grande', 'Dosso Martinella'), CR = lift('Fondo Piccolo', 'Cengio Rosso');
  const day = [{ lift: FG }, { piste: '8' }, { lift: FG }, { piste: '8' }, { lift: MA }, { piste: '10' }, { lift: MA }, { piste: '14a' },
    { lift: CR }, { wait: 900 }, { piste: '18', to: .57 }, { lift: CR }, { piste: '19' }, { lift: lift('Fondo Piccolo', 'Plaut') }, { piste: '21' }];
  const { points } = simulate(day, { seed: 5 }), got = [];
  const rec = new Recorder(ctx, dem, e => got.push(e));
  points.forEach(p => rec.push(p)); rec.stop();
  assert.deepEqual(runs(got).map(e => e.piste), day.filter(d => d.piste).map(d => d.piste));
  for (const e of runs(got)) {
    const p = data.pistes.find(x => x.id === e.piste);
    if (p.id !== '18') {                              // that one was left half way, at the mid-slope chairlift
      assert.ok(Math.abs(e.dist - p.len) < p.len * .15 + 40, `${e.piste} distance ${e.dist} vs ${p.len}`);
      assert.ok(Math.abs(e.drop - p.drop) < p.drop * .15 + 12, `${e.piste} drop ${e.drop} vs ${p.drop}`);
    }
    assert.ok(e.vmax > 10 && e.vmax < 80, `vmax ${e.vmax}`);
    assert.ok(e.dur > 20 && e.dur < 900, `${e.piste} took ${e.dur}s`);
  }
  const lifts = got.filter(e => e.type === 'lift').map(e => e.lift);
  assert.deepEqual(lifts, day.filter(d => d.lift).map(d => d.lift));
});

test('breaks never count a run twice', () => {
  const FG = 'l24', plans = {
    'pause at 40%': [{ lift: FG }, { piste: '8', to: .4 }, { wait: 420 }, { piste: '8', from: .4 }, { lift: FG }, { piste: '9' }],
    'pause at 80%': [{ lift: FG }, { piste: '8', to: .8 }, { wait: 420 }, { piste: '8', from: .8 }, { lift: FG }, { piste: '9' }],
    'lunch at the bottom': [{ lift: FG }, { piste: '8' }, { wait: 3000 }, { lift: FG }, { piste: '8' }, { wait: 900 }],
    'lunch indoors, poor reception': [{ lift: FG }, { piste: '8' }, { wait: 2700, blur: 25 }, { lift: FG }, { piste: '8' }],
    'lunch half way, indoors': [{ lift: FG }, { piste: '9b', to: .5 }, { wait: 2700, blur: 25 }, { piste: '9b', from: .5 }, { lift: 'l3' }],
    'two pauses': [{ lift: FG }, { piste: '9b', to: .55 }, { wait: 300 }, { piste: '9b', from: .55, to: .8 }, { wait: 300 }, { piste: '9b', from: .8 }, { lift: 'l3' }],
    'two pistes with a pause between': [{ lift: 'l3' }, { piste: '15' }, { wait: 400 }, { piste: '14b' }, { wait: 300 }, { lift: FG }],
    'hot chocolate at the nursery slope': [{ lift: 'l20' }, { piste: '7' }, { wait: 1500, blur: 25 }, { lift: 'l20' }, { piste: '7' }, { wait: 400 }],
  };
  for (const [name, plan] of Object.entries(plans)) for (const seed of [1, 2, 3]) {
    const want = plan.filter((l, i) => l.piste && !l.from).map(l => l.piste), { points } = simulate(plan, { seed }), got = [];
    let rec = new Recorder(ctx, dem, e => got.push(e));
    points.forEach((p, i) => {
      rec.push(p);
      if (i % 700 === 699) { const old = JSON.parse(JSON.stringify({ points: rec.points.slice(rec.base), done: rec.done, told: rec.told })); rec = Object.assign(new Recorder(ctx, dem, e => got.push(e)), old); }   // the app was closed and opened again
    });
    rec.stop();
    assert.deepEqual(runs(got).map(e => e.piste ?? e.ask[0]), want, `${name}, seed ${seed}`);          // one run or one question, never two
    for (const e of runs(got)) assert.ok(e.dur < 1300, `${name}: ${e.piste} took ${e.dur}s, the break was counted`);
  }
});

test('standing in the valley or driving home logs nothing', () => {
  const still = Array.from({ length: 1500 }, (_, i) => ({ t: 1e12 + i * 1000, lon: 11.1908 + Math.sin(i) * 2e-5, lat: 45.8928, acc: 8, alt: 1340, spd: 0 }));
  assert.equal(analyse(still, ctx, dem).events.length, 0);
  const road = Array.from({ length: 900 }, (_, i) => ({ t: 1e12 + i * 1000, lon: 11.1735 + i * 1e-5, lat: 45.9150 - i * 6e-6, acc: 6, spd: 12 }));
  assert.equal(runs(analyse(road, ctx, dem).events).filter(e => e.piste).length, 0);
});

test('pistes near a spot', () => {
  const near = pistesNear(11.2003, 45.8872, ctx).map(n => n.id);
  assert.ok(near.includes('8') && near.includes('9'), near.join());
});
