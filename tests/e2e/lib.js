// Shared by the browser tests: a small file server under a sub-path (as on GitHub Pages) and an iPhone-like browser.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
export const { chromium, devices } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(import.meta.dirname, '../..'), BASE = '/bug-free-rotary-phone';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };

/** inject: a script that runs in the page before the app does. */
export async function serve({ inject = '' } = {}) {
  const server = createServer(async (q, r) => {
    let f = decodeURIComponent(q.url.split('?')[0]); if (!f.startsWith(BASE + '/')) { r.statusCode = 404; return r.end(); }
    f = f.slice(BASE.length); if (f.endsWith('/')) f += 'index.html';
    try { let body = await readFile(path.join(ROOT, f)); if (inject && f === '/index.html') body = String(body).replace('<head>', () => `<head><script>${inject}</script>`); r.setHeader('content-type', TYPES[path.extname(f)] ?? 'application/octet-stream'); r.end(body); } catch { r.statusCode = 404; r.end(); }
  });
  await new Promise(ok => server.listen(0, ok));
  return { url: `http://localhost:${server.address().port}${BASE}/`, close: () => server.close() };
}
/** Collects anything that goes wrong in a page. */
export function watch(page) {
  const bad = []; page.on('pageerror', e => bad.push('error: ' + (e.stack ?? e)));
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|WebGL|GL Driver|swiftshader|404 \(Not Found\)|preload/i.test(m.text())) bad.push(m.type() + ': ' + m.text()); });
  return bad;
}
export const phone = { ...devices['iPhone 14'], locale: 'en-GB', timezoneId: 'Europe/Rome' };
