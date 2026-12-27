import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { setLang, t, words } from '../js/i18n.js';
import { SNOW, animals } from '../js/art.js';
import { setData } from '../js/data.js';
import { BADGES, compare, missions } from '../js/stats.js';

setData(JSON.parse(readFileSync(new URL('../data/pistes.json', import.meta.url))));

const root = path.resolve(import.meta.dirname, '../js');
const files = [...readdirSync(root).filter(f => f.endsWith('.js')).map(f => path.join(root, f)), ...readdirSync(path.join(root, 'ui')).map(f => path.join(root, 'ui', f))];
const code = files.map(f => readFileSync(f, 'utf8')).join('\n');

test('every text the app asks for exists in both languages', () => {
  const used = [...new Set([...code.matchAll(/\b(?:t|around)\('([a-z0-9_]+)'(?=[,)])/gi)].map(m => m[1]))];
  assert.ok(used.length > 120, `only ${used.length} keys found, the search is broken`);
  assert.deepEqual(used.filter(k => !words[k]), []);
});

test('texts built from parts exist too', () => {
  const need = [...Object.keys(SNOW).map(k => 's_' + k), ...[...animals, 'yeti'].map(k => 'a_' + k), ...BADGES.flatMap(b => ['b_' + b.id, 'bx_' + b.id]), ...[60, 200, 700, 1000, 2000, 4000, 5000, 9000].map(m => 't_' + compare(m).id),
    ...['blue', 'red', 'black'].flatMap(c => [`c_${c}`, `c_${c}_x`, `c_${c}_n`]), ...['chair', 'gondola', 'drag', 'carpet'].map(l => 'lift_t_' + l), ...['map', 'album', 'crew', 'quests'].map(x => 'tab_' + x), ...['stickers', 'runs', 'drop'].map(x => 'by_' + x), 'fun_1', 'fun_2', 'fun_3'];
  // every mission that can come up, over a whole winter
  for (let i = 0; i < 130; i++) for (const m of missions(new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10))) need.push('m_' + m.id);
  assert.deepEqual([...new Set(need)].filter(k => !words[k]), []);
});

test('both languages fill in the same blanks', () => {
  const blanks = s => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join();
  assert.deepEqual(Object.entries(words).filter(([, [en, it]]) => !en || !it || blanks(en) !== blanks(it)).map(([k]) => k), []);
});

test('plurals and numbers read naturally', () => {
  setLang('en'); assert.equal(t('runs', { n: 1 }), '1 run'); assert.equal(t('runs', { n: 12 }), '12 runs');
  setLang('it'); assert.equal(t('runs', { n: 1 }), '1 discesa'); assert.equal(t('down_m', { m: 2087 }), '2.087\u00a0m di dislivello');
});
