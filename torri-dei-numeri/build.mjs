// build.mjs — concatena src/ (in ordine di nome) in un unico FRAMMENTO HTML
// per gli Artifact di claude.ai, e controlla le regole della piattaforma.
//   .html → copiato così com'è
//   .css  → dentro <style>
//   .js   → tutti insieme in UNA sola IIFE strict alla fine
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = dirname(fileURLToPath(import.meta.url));
const srcDir = join(root, 'src');
const distDir = join(root, 'dist');
mkdirSync(distDir, { recursive: true });

const files = readdirSync(srcDir).filter(f => /\.(html|css|js)$/.test(f)).sort();
let out = '';
const js = [];
for (const f of files) {
  const txt = readFileSync(join(srcDir, f), 'utf8').trimEnd() + '\n';
  if (f.endsWith('.html')) out += txt;
  else if (f.endsWith('.css')) out += '<style>\n' + txt + '</style>\n';
  else js.push('/* ---- ' + f + ' ---- */\n' + txt);
}
const script = '(function () {\n"use strict";\n' + js.join('\n') + '})();\n';
out += '<script>\n' + script + '</script>\n';

// ---- controlli ----
const errors = [];
if (!out.startsWith('<title>')) errors.push('il frammento deve iniziare con <title>');
if (/<!doctype|<html[\s>]|<head[\s>]|<body[\s>]/i.test(out)) errors.push('vietati <!doctype>, <html>, <head>, <body>');
for (const m of out.matchAll(/https?:\/\/[^\s"')<>]+/g)) {
  const u = m[0];
  if (/^https:\/\/fonts\.(googleapis|gstatic)\.com(\/|$)/.test(u)) continue;
  if (/^http:\/\/www\.w3\.org\//.test(u)) continue; // namespace SVG, non è una richiesta
  errors.push('risorsa esterna non permessa: ' + u);
}
if (/\b(alert|confirm|prompt)\s*\(/.test(script)) errors.push('vietati alert/confirm/prompt');
if (/^\s*(import|export)\s/m.test(script)) errors.push('niente import/export: una sola IIFE');
if (/\.download\s*=|window\.open\s*\(/.test(script)) errors.push('niente download o popup');
try { new vm.Script(script, { filename: 'torri-dei-numeri.js' }); }
catch (e) { errors.push('errore di sintassi JS: ' + e.message); }
const kb = Buffer.byteLength(out) / 1024;
if (kb > 900) errors.push(`frammento troppo grande: ${kb.toFixed(0)} KB`);

if (errors.length) {
  console.error('BUILD FALLITO:\n - ' + errors.join('\n - '));
  process.exit(1);
}

writeFileSync(join(distDir, 'torri-dei-numeri.html'), out);
const preview = '<!doctype html>\n<html lang="it">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n</head>\n<body>\n' + out + '</body>\n</html>\n';
writeFileSync(join(distDir, 'preview.html'), preview);
console.log(`build OK → dist/torri-dei-numeri.html (${kb.toFixed(1)} KB, ${files.length} file sorgente)`);
