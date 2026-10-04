// P2030 Tracker — Service Worker
// Network-first for the page itself (index.html, manifest) so a deploy shows
// up on the next open; cache-first for CDN libraries and fonts; passthrough
// for Firebase Auth, Firestore and Gemini (live data must always be fresh). When the cache name (version)
// changes a redeploy produces a new install → activate → broadcast cycle;
// the page shows a "Refresh to update" banner.

const APP_VERSION = '3.1.0';
const CACHE_NAME = 'p2030-shell-' + APP_VERSION;

// App shell. Same-origin assets use relative paths so this works under both
// netlify.app/ and /sub/paths/.
const APP_SHELL = [
    './',
    './index.html',
    './manifest.webmanifest',
    './icon-192.png',
    // CDN assets we want available offline. opaque-response is fine for cache.
    'https://cdn.tailwindcss.com',
    'https://fonts.googleapis.com/css2?family=Lato:wght@300;400;700;900&display=swap',
    'https://cdn.jsdelivr.net/npm/marked/marked.min.js',
    'https://cdn.jsdelivr.net/npm/chart.js',
    'https://cdn.jsdelivr.net/npm/chartjs-adapter-date-fns',
];

// Hosts whose responses must NEVER be cached — they are live data or auth.
const PASSTHROUGH_HOSTS = [
    'firestore.googleapis.com',
    'firebase.googleapis.com',
    'identitytoolkit.googleapis.com',
    'securetoken.googleapis.com',
    'generativelanguage.googleapis.com',
    'accounts.google.com',
    'apis.google.com',
];

self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        // addAll is atomic — if any URL fails the whole thing fails. We tolerate
        // individual CDN flakiness by adding entries one at a time.
        await Promise.all(APP_SHELL.map(async (url) => {
            try { await cache.add(url); } catch (e) { console.warn('[sw] skip cache for', url, e.message); }
        }));
        // Don't call skipWaiting() automatically — let the page decide via
        // postMessage so the update banner can show first.
    })());
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        // Drop old shell caches
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k.startsWith('p2030-shell-') && k !== CACHE_NAME).map(k => caches.delete(k)));
        await self.clients.claim();
        // Tell every controlled page that a new SW is now in charge
        const clientsList = await self.clients.matchAll({ includeUncontrolled: true });
        clientsList.forEach(c => c.postMessage({ type: 'SW_ACTIVATED', version: APP_VERSION }));
    })());
});

self.addEventListener('message', (event) => {
    if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return; // only GETs

    let url;
    try { url = new URL(req.url); } catch { return; }

    if (PASSTHROUGH_HOSTS.some(h => url.hostname === h || url.hostname.endsWith('.' + h))) return; // no SW interception

    // chrome-extension:// etc.
    if (!url.protocol.startsWith('http')) return;

    // Page + manifest: network-first, cached copy only as a fallback. Before
    // v3.1 these were cache-first too, so every open showed the previous
    // deploy and iOS needed a delete + re-add of the home-screen icon.
    const sameOrigin = url.origin === self.location.origin;
    if (req.mode === 'navigate' || (sameOrigin && /(\/|\.html|\.webmanifest)$/.test(url.pathname))) {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME);
            try {
                // fetch(url), not fetch(req, init): a navigate-mode Request
                // can't be re-created with an init object.
                const fresh = await fetch(req.url, { cache: 'no-store', credentials: 'same-origin' });
                if (fresh && fresh.ok) await cache.put(req, fresh.clone());
                return fresh;
            } catch (err) {
                const cached = await cache.match(req, { ignoreVary: true, ignoreSearch: true })
                    || await cache.match('./index.html');
                if (cached) return cached;
                throw err;
            }
        })());
        return;
    }

    // Everything else (CDN libraries, fonts, icons): cache-first with
    // background refresh.
    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(req, { ignoreVary: true });
        if (cached) {
            // background refresh (best-effort)
            event.waitUntil((async () => {
                try {
                    const fresh = await fetch(req);
                    if (fresh && fresh.ok) await cache.put(req, fresh.clone());
                } catch { /* offline — keep cached */ }
            })());
            return cached;
        }
        // Cache miss — fetch and cache for next time
        const fresh = await fetch(req);
        if (fresh && fresh.ok && (sameOrigin || url.hostname.endsWith('jsdelivr.net') || url.hostname.endsWith('gstatic.com') || url.hostname.endsWith('googleapis.com'))) {
            try { await cache.put(req, fresh.clone()); } catch { /* opaque or invalid — ignore */ }
        }
        return fresh;
    })());
});
