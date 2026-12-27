// node tools/make_sw.mjs     run after changing any file the app loads: refreshes the offline list in sw.js
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const walk = d => readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = ['index.html', 'manifest.webmanifest', ...['css', 'js', 'fonts', 'icons', 'art', 'vendor', 'data'].flatMap(walk)].filter(f => !/\.txt$/.test(f)).map(f => f.replaceAll('\\', '/')).sort();
const hash = createHash('sha256'); let bytes = 0; for (const f of files) { hash.update(f).update(readFileSync(path.join(root, f))); bytes += statSync(path.join(root, f)).size; }
const version = hash.digest('hex').slice(0, 10), first = f => !/^(data\/dem\/|art\/p\/)/.test(f);
writeFileSync(path.join(root, 'sw.js'), `// Keeps the whole app on the phone so that it works without signal. Written by tools/make_sw.mjs: do not edit by hand.
const VERSION = '${version}', NAME = 'pista-' + VERSION;
const CORE = ${JSON.stringify(files.filter(first))};
const REST = ${JSON.stringify(files.filter(f => !first(f)))};
const send = m => self.clients.matchAll({ includeUncontrolled: true }).then(all => all.forEach(c => c.postMessage(m)));
let filling = null;

/** Pictures and terrain: fetched a few at a time, and picked up again next time if the signal drops. */
async function fill() {
  const cache = await caches.open(NAME), have = new Set((await cache.keys()).map(r => new URL(r.url).pathname)), queue = REST.filter(f => !have.has(new URL(f, self.registration.scope).pathname));
  let failed = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { for (let f; (f = queue.shift());) await cache.add(new Request(f, { cache: 'reload' })).catch(() => { failed++; }); }));
  if (!failed) send('ready');
  return !failed;
}
const topUp = () => (filling ??= fill().finally(() => { filling = null; }));

self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(CORE.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => {
  await topUp();
  for (const k of await caches.keys()) if (k.startsWith('pista-') && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); if (e.data === 'ready?') e.waitUntil(topUp()); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(NAME), key = e.request.mode === 'navigate' ? new URL('index.html', self.registration.scope).href : e.request;
    const hit = await cache.match(key, { ignoreSearch: true }); if (hit) return hit;
    if (/\\/data\\/dem\\//.test(url.pathname) && !REST.some(f => url.pathname.endsWith(f))) return new Response(null, { status: 404 });
    return fetch(e.request);
  })());
});
`);
console.log(`sw.js: version ${version}, ${files.length} files, ${(bytes / 1e6).toFixed(1)} MB`);
