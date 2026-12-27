// node tools/paint/paint.mjs [piste ids...]     needs Playwright's Chromium
// Paints the sticker pictures into art/p/*.webp and writes the ribbon shapes to data/ribbons.json.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(import.meta.dirname, '../..'), TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
const server = createServer(async (q, r) => {
  try { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); r.setHeader('content-type', TYPES[path.extname(f)] ?? 'application/octet-stream'); r.end(await readFile(f)); }
  catch { r.statusCode = 404; r.end(); }
}).listen(0);
const url = `http://localhost:${server.address().port}/tools/paint/paint.html`;
const all = JSON.parse(await readFile(ROOT + '/data/pistes.json')).pistes.map(p => p.id), want = process.argv.slice(2), ids = want.length ? want : all;
await mkdir(ROOT + '/art/p', { recursive: true });
const file = ROOT + '/data/ribbons.json', ribbons = existsSync(file) ? JSON.parse(await readFile(file)) : {};
const browser = await chromium.launch(), queue = [...ids];
await Promise.all(Array.from({ length: 4 }, async () => {
  const page = await browser.newPage(); page.on('pageerror', e => console.error(e));
  await page.goto(url); await page.waitForFunction('window.ready');
  while (queue.length) {
    const id = queue.shift();
    const { img, rib, look } = await page.evaluate(id => { const s = P.sticker(id); return { img: s.cv.toDataURL('image/webp', .6), rib: s.rib, look: s.look }; }, id);
    const buf = Buffer.from(img.split(',')[1], 'base64'); await writeFile(`${ROOT}/art/p/${id}.webp`, buf); ribbons[id] = rib;
    console.log(id, (buf.length / 1024).toFixed(0) + ' KB', 'pitch', look.pitch.toFixed(2), 'from', Math.round(look.D) + ' m');
  }
}));
await writeFile(file, '{\n' + all.filter(id => ribbons[id]).map(id => `${JSON.stringify(id)}:${JSON.stringify(ribbons[id])}`).join(',\n') + '\n}\n');
await browser.close(); server.close();
