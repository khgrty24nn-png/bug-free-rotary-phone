// node tools/icons.mjs     draws the app icon (the fox, die-cut like a sticker) with Playwright's Chromium
import { createRequire } from 'node:module';
import { avatar } from '../js/art.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const fox = avatar({ animal: 'fox', color: '#2AA7E0' }, 'fox');
const page = size => `<!doctype html><style>*{margin:0}body{width:512px;height:512px;background:#FFCE1F;overflow:hidden;position:relative}svg.bg{position:absolute;inset:0}.fox{position:absolute;left:76px;top:62px;width:360px;height:367px;filter:url(#cut)}</style>
<svg class="bg" viewBox="0 0 512 512" width="512" height="512"><defs><filter id="cut" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="15" result="d"/><feGaussianBlur in="d" stdDeviation="2.2" result="s"/><feComponentTransfer in="s" result="edge"><feFuncA type="linear" slope="8" intercept="-3.4"/></feComponentTransfer><feFlood flood-color="#fff"/><feComposite in2="edge" operator="in" result="white"/><feOffset in="edge" dy="12" result="o"/><feGaussianBlur in="o" stdDeviation="9" result="b"/><feFlood flood-color="#15202B" flood-opacity=".38"/><feComposite in2="b" operator="in" result="shadow"/><feMerge><feMergeNode in="shadow"/><feMergeNode in="white"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<g fill="none" stroke-linecap="round" stroke-width="30"><path d="M-30 452C120 452 150 300 250 330S420 520 560 400" stroke="#16181D"/><path d="M-30 414C120 414 150 262 250 292S420 482 560 362" stroke="#E0242B"/><path d="M-30 376C120 376 150 224 250 254S420 444 560 324" stroke="#1473E6"/></g></svg>${fox}`;
const b = await chromium.launch();
for (const s of [180, 192, 512]) { const p = await b.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: s / 512 }); await p.setContent(page(s)); await p.screenshot({ path: new URL(`../icons/icon-${s}.png`, import.meta.url).pathname }); }
await b.close();
