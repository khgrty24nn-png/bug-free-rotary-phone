// P2030 Tracker — Service Worker
// Cache-first for the app shell; passthrough for Firebase Auth, Firestore,
// and Gemini (live data must always be fresh). When the cache name (version)
// changes a redeploy produces a new install → activate → broadcast cycle;
// the page shows a "Refresh to update" banner.

const APP_VERSION = '3.0.0';
const CACHE_NAME = 'p2030-shell-' + APP_VERSION;

// App shell. Same-origin assets use relative paths so this works under both
// netlify.app/ and /sub/paths/.
const APP_SHELL = [
    './',
    './index.html',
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

    // Strategy: cache-first with background refresh.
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
        try {
            const fresh = await fetch(req);
            if (fresh && fresh.ok && (url.origin === self.location.origin || url.hostname.endsWith('jsdelivr.net') || url.hostname.endsWith('gstatic.com') || url.hostname.endsWith('googleapis.com'))) {
                try { await cache.put(req, fresh.clone()); } catch { /* opaque or invalid — ignore */ }
            }
            return fresh;
        } catch (err) {
            // Offline + uncached navigation: fall back to the cached app shell
            if (req.mode === 'navigate') {
                const shell = await cache.match('./index.html');
                if (shell) return shell;
            }
            throw err;
        }
    })());
});
