// Keeps the whole app on the phone so that it works without signal. Written by tools/make_sw.mjs: do not edit by hand.
const VERSION = '3d32f7195d', NAME = 'pista-' + VERSION;
const CORE = ["art/hello.webp","css/app.css","data/base.json","data/dem.bin","data/pistes.json","data/ribbons.json","fonts/lilita-one.woff2","fonts/nunito.woff2","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","index.html","js/art.js","js/codec.js","js/data.js","js/dom.js","js/fx.js","js/geo.js","js/i18n.js","js/main.js","js/map.js","js/nav.js","js/stats.js","js/store.js","js/track.js","js/ui/album.js","js/ui/crew.js","js/ui/hello.js","js/ui/home.js","js/ui/log.js","js/ui/party.js","js/ui/person.js","js/ui/piste.js","js/ui/quests.js","js/ui/settings.js","js/ui/share.js","js/ui/swap.js","js/ui/track.js","manifest.webmanifest","vendor/fflate.js","vendor/jsqr.js","vendor/maplibre-gl.css","vendor/maplibre-gl.js","vendor/qrcode.mjs"];
const REST = ["art/p/1.webp","art/p/10.webp","art/p/10b.webp","art/p/11.webp","art/p/12.webp","art/p/13.webp","art/p/14a.webp","art/p/14b.webp","art/p/15.webp","art/p/15b.webp","art/p/16.webp","art/p/16b.webp","art/p/17.webp","art/p/17c.webp","art/p/18.webp","art/p/18b.webp","art/p/19.webp","art/p/1b.webp","art/p/1c.webp","art/p/2.webp","art/p/20.webp","art/p/21.webp","art/p/22.webp","art/p/23.webp","art/p/23b.webp","art/p/23c.webp","art/p/23d.webp","art/p/24.webp","art/p/24d.webp","art/p/25.webp","art/p/25b.webp","art/p/26.webp","art/p/26c.webp","art/p/27.webp","art/p/27b.webp","art/p/28.webp","art/p/29.webp","art/p/3.webp","art/p/30.webp","art/p/31.webp","art/p/4.webp","art/p/5.webp","art/p/5b.webp","art/p/6.webp","art/p/7.webp","art/p/8.webp","art/p/9.webp","art/p/9b.webp","art/p/L10.webp","art/p/L11.webp","art/p/L12.webp","art/p/L13.webp","art/p/L14.webp","art/p/L16.webp","art/p/L17.webp","art/p/L18.webp","art/p/L19.webp","art/p/L21.webp","art/p/L22.webp","art/p/L5.webp","art/p/L6.webp","art/p/L7.webp","art/p/L8.webp","art/p/L9.webp","art/p/bc.webp","art/p/bg.webp","art/p/bp.webp","art/p/bs.webp","data/dem/10/542/363.webp","data/dem/10/542/364.webp","data/dem/10/542/365.webp","data/dem/10/543/363.webp","data/dem/10/543/364.webp","data/dem/10/543/365.webp","data/dem/10/544/363.webp","data/dem/10/544/364.webp","data/dem/10/544/365.webp","data/dem/10/545/363.webp","data/dem/10/545/364.webp","data/dem/10/545/365.webp","data/dem/11/1086/727.webp","data/dem/11/1086/728.webp","data/dem/11/1086/729.webp","data/dem/11/1086/730.webp","data/dem/11/1087/727.webp","data/dem/11/1087/728.webp","data/dem/11/1087/729.webp","data/dem/11/1087/730.webp","data/dem/11/1088/727.webp","data/dem/11/1088/728.webp","data/dem/11/1088/729.webp","data/dem/11/1088/730.webp","data/dem/11/1089/727.webp","data/dem/11/1089/728.webp","data/dem/11/1089/729.webp","data/dem/11/1089/730.webp","data/dem/12/2174/1457.webp","data/dem/12/2174/1458.webp","data/dem/12/2174/1459.webp","data/dem/12/2174/1460.webp","data/dem/12/2175/1457.webp","data/dem/12/2175/1458.webp","data/dem/12/2175/1459.webp","data/dem/12/2175/1460.webp","data/dem/12/2176/1457.webp","data/dem/12/2176/1458.webp","data/dem/12/2176/1459.webp","data/dem/12/2176/1460.webp","data/dem/12/2177/1457.webp","data/dem/12/2177/1458.webp","data/dem/12/2177/1459.webp","data/dem/12/2177/1460.webp","data/dem/13/4349/2915.webp","data/dem/13/4349/2916.webp","data/dem/13/4349/2917.webp","data/dem/13/4349/2918.webp","data/dem/13/4349/2919.webp","data/dem/13/4350/2915.webp","data/dem/13/4350/2916.webp","data/dem/13/4350/2917.webp","data/dem/13/4350/2918.webp","data/dem/13/4350/2919.webp","data/dem/13/4351/2915.webp","data/dem/13/4351/2916.webp","data/dem/13/4351/2917.webp","data/dem/13/4351/2918.webp","data/dem/13/4351/2919.webp","data/dem/13/4352/2915.webp","data/dem/13/4352/2916.webp","data/dem/13/4352/2917.webp","data/dem/13/4352/2918.webp","data/dem/13/4352/2919.webp","data/dem/13/4353/2915.webp","data/dem/13/4353/2916.webp","data/dem/13/4353/2917.webp","data/dem/13/4353/2918.webp","data/dem/13/4353/2919.webp","data/dem/8/135/90.webp","data/dem/8/135/91.webp","data/dem/8/136/90.webp","data/dem/8/136/91.webp","data/dem/9/270/181.webp","data/dem/9/270/182.webp","data/dem/9/270/183.webp","data/dem/9/271/181.webp","data/dem/9/271/182.webp","data/dem/9/271/183.webp","data/dem/9/272/181.webp","data/dem/9/272/182.webp","data/dem/9/272/183.webp","data/dem/9/273/181.webp","data/dem/9/273/182.webp","data/dem/9/273/183.webp"];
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
    if (/\/data\/dem\//.test(url.pathname) && !REST.some(f => url.pathname.endsWith(f))) return new Response(null, { status: 404 });
    return fetch(e.request);
  })());
});
