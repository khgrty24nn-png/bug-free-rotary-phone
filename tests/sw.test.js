import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { wanted } from '../tools/make_sw.mjs';

test('the offline list is up to date', () => {
  // The app refuses files that do not match this list, so forgetting it would leave phones on the old version.
  assert.ok(readFileSync(new URL('../sw.js', import.meta.url), 'utf8') === wanted, 'run: node tools/make_sw.mjs');
});
