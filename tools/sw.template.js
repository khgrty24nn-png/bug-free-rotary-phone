// Keeps the whole app on the phone so that it works without signal.
// sw.js is written by tools/make_sw.mjs from tools/sw.template.js: change the template, not sw.js.
const VERSION = '{version}', NAME = 'pista-' + VERSION, LIST = 'pista-files.json';
const FILES = { /* files */ };                                        // every file and the start of its SHA-256
const later = f => /^(data\/dem\/|art\/p\/)/.test(f);                 // pictures and terrain: not needed for the first screen
const CORE = Object.keys(FILES).filter(f => !later(f)), REST = Object.keys(FILES).filter(later);
const full = f => new URL(f, self.registration.scope).href;
const tell = m => self.clients.matchAll({ includeUncontrolled: true }).then(all => all.forEach(c => c.postMessage(m)));
const older = async () => (await caches.keys()).filter(k => k.startsWith('pista-') && k !== NAME);

/** Get one file into this version's cache: from the version before if it did not change, otherwise from the internet. */
async function take(cache, f, olds) {
  if (await cache.match(full(f))) return;
  for (const { cache: old, list } of olds) if (list[f] === FILES[f]) { const r = await old.match(full(f)); if (r) return cache.put(full(f), r); }
  const r = await fetch(full(f), { cache: 'no-cache' }); if (!r.ok) throw new Error(`${r.status} ${f}`);
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 10);
  if (hash !== FILES[f]) throw new Error('not the expected version of ' + f);      // the site is just being updated: try again later
  return cache.put(full(f), r);
}
async function takeAll(list) {
  const cache = await caches.open(NAME), olds = await Promise.all((await older()).map(async k => { const c = await caches.open(k); return { cache: c, list: await (await c.match(full(LIST)))?.json() ?? {} }; }));
  const queue = [...list], failed = [];
  await Promise.all(Array.from({ length: 6 }, async () => { for (let f; (f = queue.shift());) await take(cache, f, olds).catch(e => failed.push(String(e))); }));
  return failed;
}

self.addEventListener('install', e => e.waitUntil((async () => {
  const failed = await takeAll(CORE); if (failed.length) throw new Error(failed[0]);
  await (await caches.open(NAME)).put(full(LIST), new Response(JSON.stringify(FILES)));
})()));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));      // nothing slow here: pages wait for this

let filling = null;
/** Pictures and terrain, in the background. If the signal drops, the next start carries on where this one stopped. */
const fill = () => filling ??= (async () => {
  const failed = await takeAll(REST);
  if (!failed.length) { for (const k of await older()) await caches.delete(k); await tell('ready'); }
})().finally(() => { filling = null; });
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); if (e.data === 'fill') e.waitUntil(fill()); });

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  const file = e.request.mode === 'navigate' ? 'index.html' : url.href.slice(self.registration.scope.length).split(/[?#]/)[0];
  if (!FILES[file]) { if (file.startsWith('data/dem/')) e.respondWith(new Response(null, { status: 404 })); return; }     // terrain beyond the edge of our map
  e.respondWith((async () => {
    const hit = await (await caches.open(NAME)).match(full(file)) ?? (later(file) ? await caches.match(full(file)) : null);
    return hit ?? fetch(full(file));
  })());
});
