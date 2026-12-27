// npm run e2e [-- story]     uses the app the way a family does, in an iPhone-sized browser.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { chromium, serve, watch, phone } from './lib.js';
import { simulate, sleep } from '../sim.js';

const only = process.argv[2], site = await serve(), browser = await chromium.launch(); let with3d = null;
const wait = ms => new Promise(r => setTimeout(r, ms));
const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('pista.v1')));
const runs = async p => Object.values((await saved(p)).log).filter(e => e.k === 'run' && !e.d);
const button = (p, name) => p.getByRole('button', { name, exact: true });
const person = (id, name, animal) => ({ [id]: { id, name, animal, color: '#2AA7E0', u: 1 } });
const diary = (dev, people, log = {}) => ({ v: 1, dev, people, log, fixes: {}, asks: [], prefs: { who: Object.keys(people) } });

/** A phone. `map: false` leaves the 3D map out, which is slow without a graphics card. */
async function open({ state = null, map = false, sw = false, scripts = [] } = {}) {
  const b = map ? with3d ??= await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }) : browser, context = await b.newContext(phone), p = await context.newPage(); p.setDefaultTimeout(15_000); p.bad = watch(p);
  if (!map) await p.route('**/maplibre-gl.js', r => r.abort());
  for (const s of scripts) await p.addInitScript(typeof s === 'string' ? { content: s } : s);
  if (state) await p.addInitScript(s => { if (!localStorage.getItem('pista.v1')) localStorage.setItem('pista.v1', s); }, JSON.stringify(state));
  await p.goto(site.url + (sw ? '' : '?nosw')); await p.waitForSelector('.tabs .tab');
  p.tab = n => p.locator('.tabs .tab').nth(n).click();
  /** Take whatever prizes are on the table, and return their names. */
  p.prizes = async () => { const got = []; await wait(350); while (await p.locator('.party button').count()) { got.push(await p.locator('.party').evaluate(e => `${e.querySelector('h1').innerText}: ${e.querySelector('.name')?.innerText ?? ''}`)); await p.locator('.party button').click(); await wait(120); } return got; };
  p.clean = () => assert.deepEqual([...new Set(p.bad)].filter(x => !/ERR_FAILED|map Event|404/.test(x)), []);
  return p;
}

const stories = {
  async 'first use'() {
    const p = await open(); stories['first use'].pages = [p];
    await p.getByText("Let's go!").click(); await p.getByText('Just look around here').click();
    for (const [name, animal] of [['Ada', 'Fox'], ['Bo', 'Owl']]) { await button(p, 'Add a skier').click(); await p.getByLabel('Name', { exact: true }).fill(name); await button(p, animal).click(); await button(p, 'Save').click(); await wait(350); }
    await button(p, 'Ready!').click();
    const log = async (find, then) => { await p.locator('.tabs .go button').click(); await p.getByLabel('Number or name').fill(find); await p.locator('.prow').first().click(); await then?.(); await button(p, 'Done!').click(); return p.prizes(); };
    const won = await log('8', () => button(p, 'Groomed').click()); assert.equal(won[0], 'New sticker!: Salizzona'); assert.ok(won.some(x => x.startsWith('First tracks')));
    // again, three times, only one of them: then take it back
    await log('salizz', async () => { await button(p, '+1').click(); await button(p, '+1').click(); await p.locator('.pick.who button', { hasText: 'Bo' }).click(); });
    let l = await runs(p); assert.equal(l.length, 2); assert.equal(l[1].x, 3); assert.equal(l[1].w.length, 1);
    await button(p, 'Undo').last().click(); assert.equal((await runs(p)).length, 1);
    // a piste the app does not know
    await p.locator('.tabs .go button').click(); await p.getByText('It is not in the list').click(); await p.getByLabel('Number', { exact: true }).fill('99'); await p.getByLabel('Name', { exact: true }).fill('<b>Secret</b> run'); await p.locator('.sheet').last().getByRole('button', { name: 'Black' }).click(); await p.locator('.sheet').last().getByRole('button', { name: 'Add', exact: true }).click(); await wait(450); await button(p, 'Done!').click();
    assert.equal((await p.prizes())[0], 'New sticker!: <b>Secret</b> run');
    // the diary: change the first run into another piste, then delete it
    await p.tab(2); assert.match(await p.locator('.score, .race').first().innerText(), /Ada/); await p.locator('.card .item', { hasText: 'Salizzona' }).click(); await p.locator('.sheet').getByRole('button', { name: /Which piste was that/ }).click(); await p.getByLabel('Number or name').fill('15b'); await p.locator('.prow').first().click(); await wait(500);
    assert.deepEqual((await runs(p)).map(e => e.p).filter(id => !id.startsWith('own')).slice(0, 1), ['15b']); await p.getByLabel('Delete').last().click(); await wait(400); assert.equal((await runs(p)).length, 1); await button(p, 'Undo').last().click(); assert.equal((await runs(p)).length, 2);
    // snow and hut
    await p.locator('.tabs .go button').click(); await button(p, 'Snow report').click(); await wait(500); await p.locator('.prow').first().click(); await wait(400); await button(p, 'Icy').click(); await wait(700); await p.prizes();
    await p.locator('.tabs .go button').click(); await button(p, 'Hut break').click(); await wait(500); await p.locator('.sheet.in .item').first().click(); await wait(500); await p.locator('.sheet.in .btn.main').click(); await wait(400); await p.prizes();
    const kinds = Object.values((await saved(p)).log).map(e => e.k); assert.ok(kinds.includes('snow') && kinds.includes('stop'));
    // Italian, and everything still there after closing the app
    await p.tab(0); await p.getByLabel('Settings').click(); await button(p, 'Italiano').click(); await wait(400); await p.locator('.sheet.in .close').click(); await wait(400); assert.match(await p.locator('.tabs').innerText(), /Squadra/);
    await p.reload(); await p.waitForSelector('.tabs .tab'); assert.match(await p.locator('.tabs').innerText(), /Squadra/); assert.equal((await runs(p)).length, 2); assert.equal(await p.locator('.hello').count(), 0);
    p.clean();
  },

  async 'a day with GPS'() {
    const p = await open({ state: diary('gps', { ...person('g1', 'Ada', 'fox'), ...person('g2', 'Bo', 'owl') }), scripts: [readFileSync(new URL('fake-gps.js', import.meta.url), 'utf8')] });
    const plan = [['l24', '8'], ['l24', '9b'], ['l3', '15'], ['l8', '16'], ['l1', '19']], day = simulate(plan.flatMap(([lift, piste]) => [{ lift }, { piste }]), { seed: 5 }), pts = day.points; let at = 0;
    const ski = async to => { const part = pts.slice(at, to); at = to; await p.evaluate(l => window.gps(l), part); await wait(500); };
    await p.evaluate(x => window.gpsAt(x), pts[0]); await p.locator('.rec').click(); await p.locator('.sheet').getByRole('button', { name: 'Start' }).click(); await wait(300);
    await ski(Math.round((day.legs[1].start + day.legs[1].end) / 2)); assert.match(await p.locator('.rec').innerText(), /Salizzona/);
    await ski(day.legs[2].start + 190); assert.equal((await p.prizes())[0], 'New sticker!: Salizzona');
    // the snow question stays put while positions keep coming in
    await p.evaluate(() => { window.row = document.querySelector('.opts'); window.row.scrollLeft = 120; }); await ski(day.legs[2].start + 230); assert.equal(await p.evaluate(() => window.row === document.querySelector('.opts') && window.row.scrollLeft), 120); await p.locator('.opt', { hasText: 'Groomed' }).click();
    // the app is closed in the middle of the day and opened again
    await p.reload(); await p.waitForSelector('.rec.on'); await ski(pts.length); await p.evaluate(l => window.gps(l), Array.from({ length: 270 }, (_, i) => ({ ...pts.at(-1), t: pts.at(-1).t + (i + 1) * 1000 }))); await wait(600); await p.prizes(); await wait(300); await p.prizes();
    const l = (await runs(p)).sort((a, b) => a.t - b.t); assert.deepEqual(l.map(e => e.p), plan.map(([, id]) => id)); assert.ok(l.every(e => e.src === 'gps' && e.dur > 30 && e.dist > 300 && e.w.length === 2 && e.trk)); assert.equal(l[0].s, 'groomed');
    await button(p, 'Pocket mode').click(); const k = await p.locator('.pocket .slide i').boundingBox(); await p.mouse.click(200, 300); assert.equal(await p.locator('.pocket').count(), 1); await p.mouse.move(k.x + 20, k.y + 20); await p.mouse.down(); await p.mouse.move(k.x + 380, k.y + 20, { steps: 6 }); await p.mouse.up(); assert.equal(await p.locator('.pocket').count(), 0);
    await button(p, 'Stop tracking').click(); await wait(350); await p.locator('.sheet.in').getByRole('button', { name: 'Stop tracking' }).click(); await wait(300); assert.equal(await p.locator('.rec.on').count(), 0); p.clean();
  },

  async 'the phone was asleep'() {
    const p = await open({ state: diary('zzz', person('z1', 'Ada', 'fox')), scripts: [readFileSync(new URL('fake-gps.js', import.meta.url), 'utf8')] });
    const plan = [{ lift: 'l24' }, { piste: '8' }, { lift: 'l24' }, { piste: '9' }, { lift: 'l24' }], { points } = sleep(simulate(plan, { seed: 2 }), 1, .02, .97);
    await p.evaluate(x => window.gpsAt(x), points[0]); await p.locator('.rec').click(); await p.locator('.sheet').getByRole('button', { name: 'Start' }).click(); await wait(300); await p.evaluate(l => window.gps(l), points); await wait(500); await p.prizes();
    assert.match(await p.locator('.ask').innerText(), /Which piste was that/); await p.locator('.opt', { hasText: 'Salizzona' }).click(); assert.equal((await p.prizes())[0], 'New sticker!: Salizzona');
    const l = (await runs(p)).sort((a, b) => a.t - b.t); assert.deepEqual(l.map(e => e.p), ['8', '9']); assert.equal(l[0].dur, undefined); assert.ok(l[0].dist > 800 && l[0].dist < 1100 && l[1].dur > 60); assert.doesNotMatch(await p.locator('.ask').innerText(), /Which piste/); p.clean();
  },

  async 'two phones swap'() {
    const day = Date.now() - 5 * 3600_000, run = (id, p, w, i) => ({ [id]: { id, k: 'run', p, t: day + i * 600_000, w, u: 5 + i, s: 'groomed', dur: 200 + i } }), logA = {}, camera = () => {
      const cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = 960; cv.height = 1280;
      window.see = async url => { const i = new Image(); i.src = url; await i.decode(); x.fillStyle = '#8a8f94'; x.fillRect(0, 0, 960, 1280); x.save(); x.translate(480, 640); x.rotate(.06); x.filter = 'blur(.8px) brightness(.85)'; x.drawImage(i, -350, -350, 700, 700); x.restore(); };
      navigator.mediaDevices.getUserMedia = async () => cv.captureStream(15);
    };
    for (let i = 0; i < 40; i++) Object.assign(logA, run('aa' + i, ['8', '9', '15', '16', '17'][i % 5], ['a1', 'a2'], i / 8));
    const [a, b] = await Promise.all([open({ state: diary('aaa', { ...person('a1', 'Ada', 'fox'), ...person('a2', 'Bo', 'owl') }, logA), scripts: [camera] }), open({ state: diary('bbb', person('b1', 'Cy', 'hare'), run('bb1', '10b', ['b1'], 9)), scripts: [camera] })]);
    const give = async (from, to) => {
      for (const [p, name] of [[from, 'Show my codes'], [to, 'Scan their codes']]) { await p.tab(2); await button(p, 'Swap with another phone').click(); await wait(350); await button(p, name).click(); await wait(400); }
      for (let i = 0; i < 80 && await to.locator('.cam').count(); i++) { await to.evaluate(u => window.see(u), await from.evaluate(() => document.querySelector('.qr canvas').toDataURL())); await wait(90); }
      assert.equal(await to.locator('.cam').count(), 0, 'codes were not read'); await to.prizes();
      for (const p of [from, to]) for (let i = 0; i < 3 && await p.locator('.sheet.in .close').count(); i++) { await p.locator('.sheet.in .close').last().click(); await wait(400); }
    };
    await give(a, b); await give(b, a);
    const [x, y] = await Promise.all([saved(a), saved(b)]); assert.deepEqual(Object.keys(x.log).sort(), Object.keys(y.log).sort()); assert.equal(Object.keys(x.log).length, 41); assert.equal(Object.keys(y.people).length, 3); a.clean(); b.clean();
  },

  async 'without signal'() {
    const p = await open({ sw: true, state: diary('off', person('o1', 'Ada', 'fox')) });
    await p.evaluate(async () => { for (let i = 0; i < 60; i++) { if (JSON.parse(localStorage.getItem('pista.v1')).prefs.saved) return; await new Promise(r => setTimeout(r, 250)); } throw new Error('never said that it is saved'); });
    await p.context().setOffline(true); await p.reload(); await p.waitForSelector('.tabs .tab'); await p.tab(1); await wait(300);
    assert.deepEqual(await p.evaluate(() => Promise.all(['data/base.json', 'data/dem/13/4351/2917.webp', 'art/p/8.webp', 'vendor/maplibre-gl.js', 'vendor/jsqr.js', 'fonts/nunito.woff2'].map(f => fetch(f).then(r => r.status)))), Array(6).fill(200)); p.clean();
  },

  async 'the map'() {
    const p = await open({ map: true, state: diary('map', person('m1', 'Ada', 'fox')) }); await p.evaluate(async () => { const M = await import('./js/map.js'); while (!M.map?.loaded()) await new Promise(r => setTimeout(r, 300)); });
    // tap piste 8 where the map draws it
    const at = await p.evaluate(async () => { const M = await import('./js/map.js'), { piste } = await import('./js/data.js'); M.setFlat(true); M.map.jumpTo({ center: piste('8').line[Math.floor(piste('8').line.length / 2)], zoom: 15, pitch: 0 }); await new Promise(r => M.map.once('idle', r)); const q = M.map.project(piste('8').line[Math.floor(piste('8').line.length / 2)]), box = document.querySelector('#map').getBoundingClientRect(); return { x: q.x + box.x, y: q.y + box.y }; });
    await p.mouse.click(at.x, at.y); await wait(700); assert.equal(await p.locator('.sheet h1').innerText(), 'Salizzona'); p.clean();
  },
};

let failed = 0; const list = Object.entries(stories).filter(([n]) => !only || n.includes(only));
const guard = setTimeout(() => { console.log('✖ took too long'); process.exit(1); }, +(process.env.LIMIT ?? 90) * 1000);
// The 3D map takes all the computer has where there is no graphics card, so it gets a turn of its own at the end.
const turn = part => Promise.all(part.map(async ([name, f]) => { const t0 = Date.now(); try { await f(); console.log(`✔ ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`); } catch (e) { failed++; if (process.env.SHOTS) for (const [i, p] of (f.pages ?? []).entries()) await p.screenshot({ path: `${process.env.SHOTS}/fail-${i}.png` }); console.log(`✖ ${name}\n${e.stack}`); } }));
await turn(list.filter(([n]) => n !== 'the map')); await turn(list.filter(([n]) => n === 'the map'));
clearTimeout(guard); await browser.close(); await with3d?.close(); site.close(); process.exitCode = failed ? 1 : 0;
