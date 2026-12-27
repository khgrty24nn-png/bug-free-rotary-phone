// node tools/make_sw.mjs     run after changing any file the app loads: refreshes the offline list in sw.js
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const walk = d => readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const names = ['index.html', 'manifest.webmanifest', ...['css', 'js', 'fonts', 'icons', 'art', 'vendor', 'data'].flatMap(walk)].filter(f => !/\.txt$/.test(f)).map(f => f.replaceAll('\\', '/')).sort();
let bytes = 0;
const files = Object.fromEntries(names.map(f => { const body = readFileSync(path.join(root, f)); bytes += body.length; return [f, createHash('sha256').update(body).digest('hex').slice(0, 10)]; }));
const version = createHash('sha256').update(JSON.stringify(files) + readFileSync(path.join(root, 'tools/sw.template.js'), 'utf8')).digest('hex').slice(0, 10);
/** What sw.js has to look like for the files as they are now. */
export const wanted = readFileSync(path.join(root, 'tools/sw.template.js'), 'utf8').replace("'{version}'", () => `'${version}'`).replace('{ /* files */ }', () => JSON.stringify(files));
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(path.join(root, 'sw.js'), wanted);
  console.log(`sw.js: version ${version}, ${names.length} files, ${(bytes / 1e6).toFixed(1)} MB`);
}
