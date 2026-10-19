/* ============================================================
   41-questions.js — GENERATORI DI DOMANDE (puri, nessun DOM).
   Una domanda è un oggetto dati:
     { topic, key, text, visual?, options:[{label, frac?, pic?}],
       answer (indice), hint, cols }
   - visual: { pic:{shape,parts,shaded} } oppure { frac:[n,d] }
   - frac:[n,d] → frazione disegnata in colonna
   - pic → disegno SVG (pizza, barretta, cioccolata)
   R è una funzione random [0,1) passata da fuori (riproducibile nei test).
   ============================================================ */
const Questions = (function () {
  const TOPICS = ['Tabelline', 'Moltiplicazioni', 'Numeri grandi', 'Frazioni', 'Frazioni visive', 'Problemi', 'Tutto insieme'];

  function ri(R, a, b) { return a + Math.floor(R() * (b - a + 1)); }
  function pick(R, arr) { return arr[Math.floor(R() * arr.length)]; }
  function shuffle(R, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  // 3482 → "3.482" (come sul quaderno)
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function swapDigits(n) {
    const s = String(n);
    if (s.length < 2) return n;
    return +(s.slice(0, -2) + s[s.length - 1] + s[s.length - 2]);
  }

  // costruisce le opzioni numeriche: corrette + distrattori credibili
  function numOptions(R, correct, cands, n, fmtFn) {
    fmtFn = fmtFn || fmt;
    const seen = {}; seen[correct] = 1;
    const out = [];
    for (const c of shuffle(R, cands)) {
      if (out.length >= n - 1) break;
      if (c === correct || seen[c] || !(c >= 0) || c !== Math.round(c)) continue;
      seen[c] = 1; out.push(c);
    }
    let k = 1;
    while (out.length < n - 1) {
      const c = correct + (R() < 0.5 ? -k : k);
      if (c >= 0 && !seen[c]) { seen[c] = 1; out.push(c); }
      k++;
    }
    return finish(R, [correct].concat(out).map(v => ({ label: fmtFn(v) })));
  }

  // mescola; l'opzione corretta è sempre la prima passata
  function finish(R, opts) {
    const idx = shuffle(R, opts.map((_, i) => i));
    return { options: idx.map(i => opts[i]), answer: idx.indexOf(0) };
  }

  function reshuffle(q, R) {
    const right = q.options[q.answer];
    const opts = shuffle(R, q.options);
    return Object.assign({}, q, { options: opts, answer: opts.indexOf(right) });
  }

  /* ---------------- Mondo 1: Tabelline ---------------- */
  function tabelline(R, ctx) {
    const tables = (ctx.tables && ctx.tables.length) ? ctx.tables : [2, 3, 4, 5, 6, 7, 8, 9, 10];
    // ctx.force = [a, b]: ripropone un fatto sbagliato spesso (scelto dal gioco)
    const a = ctx.force ? ctx.force[0] : pick(R, tables), b = ctx.force ? ctx.force[1] : ri(R, 1, 10);
    const p = a * b;
    const key = 't:' + a + 'x' + b;
    if (R() < 0.22 && b > 1) {
      // fattore mancante
      const o = numOptions(R, b, [b + 1, b - 1, b + 2, b - 2, a, p - a].filter(x => x > 0 && x <= 12), 4);
      return Object.assign(o, { topic: 'tabelline', key, table: a, text: a + ' × ? = ' + p, hint: a + ' × ' + b + ' = ' + p, cols: 2 });
    }
    const flip = R() < 0.35;
    const cands = [a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, p + 1, p - 1, p + 10, p - 10, swapDigits(p), a + b].filter(x => x > 0);
    const o = numOptions(R, p, cands, 4);
    return Object.assign(o, { topic: 'tabelline', key, table: a, text: (flip ? b + ' × ' + a : a + ' × ' + b) + ' = ?', hint: (flip ? b + ' × ' + a : a + ' × ' + b) + ' = ' + p, cols: 2 });
  }

  /* ---------------- Mondo 2: Moltiplicazioni (3 risposte) ---------------- */
  function moltiplicazioni(R) {
    const kind = pick(R, ['x10', 'x100', '2x1', '2x1', '2x2', 'doppio']);
    let a, b, p, text, cands;
    if (kind === 'x10') {
      a = ri(R, 3, 99); b = 10; p = a * 10;
      cands = [a * 100, a + 10, a * 10 + 10, a * 10 - 10, a];
    } else if (kind === 'x100') {
      a = ri(R, 2, 25); b = 100; p = a * 100;
      cands = [a * 10, a * 1000, a + 100, p + 100, p - 100];
    } else if (kind === '2x1') {
      b = ri(R, 2, 5); a = ri(R, 11, Math.floor(250 / b));
      p = a * b;
      const t = Math.floor(a / 10) * 10, u = a % 10;
      cands = [t * b + u, p + 10, p - 10, p + b, p - b, swapDigits(p)];
    } else if (kind === '2x2') {
      b = pick(R, [10, 20, 30, 11, 12]);
      a = ri(R, 11, Math.min(45, Math.floor(1000 / b)));
      p = a * b;
      cands = b % 10 === 0 ? [a * (b / 10), p + 10 * a / a * 10, p - b, p * 10, p + b] : [a * (b - 10) + a * 10 - a, p + 10, p - 10, a * 10, p + a];
    } else {
      a = ri(R, 12, 49); b = 2; p = a * 2;
      const o = numOptions(R, p, [a + 2, p + 10, p - 10, Math.round(a / 2), p + 1], 3);
      return Object.assign(o, { topic: 'moltiplicazioni', key: 'm:doppio' + a, text: 'Qual è il doppio di ' + a + '?', hint: 'Il doppio di ' + a + ' è ' + a + ' × 2 = ' + p, cols: 3 });
    }
    text = 'Quanto fa ' + fmt(a) + ' × ' + fmt(b) + '?';
    const o = numOptions(R, p, cands, 3);
    return Object.assign(o, { topic: 'moltiplicazioni', key: 'm:' + a + 'x' + b, text, hint: fmt(a) + ' × ' + fmt(b) + ' = ' + fmt(p), cols: 3 });
  }

  /* ---------------- Mondo 3: Numeri fino a 9.999 ---------------- */
  function distinctDigitsNumber(R) {
    for (;;) {
      const n = ri(R, 1023, 9876);
      const s = String(n);
      if (new Set(s).size === 4 && s.indexOf('0') < 0) return n;
    }
  }
  const PLACES = ['migliaia', 'centinaia', 'decine', 'unità'];
  const PLACE1 = ['migliaia', 'centinaia', 'decine', 'unità'];

  function numeri(R) {
    const kind = pick(R, ['max', 'min', 'ordine', 'confronto', 'cifra', 'valore', 'componi', 'dopo']);
    if (kind === 'max' || kind === 'min') {
      // numeri con le stesse cifre mescolate: bisogna guardare bene!
      const n = distinctDigitsNumber(R);
      const ds = String(n).split('');
      const set = {}; set[n] = 1;
      const nums = [n];
      while (nums.length < 4) {
        const m = +shuffle(R, ds).join('');
        if (!set[m]) { set[m] = 1; nums.push(m); }
      }
      const best = kind === 'max' ? Math.max.apply(null, nums) : Math.min.apply(null, nums);
      const o = finish(R, [best].concat(nums.filter(x => x !== best)).map(v => ({ label: fmt(v) })));
      return Object.assign(o, { topic: 'numeri', key: 'n:' + kind + n, text: kind === 'max' ? 'Qual è il numero più grande?' : 'Qual è il numero più piccolo?', hint: 'Guarda prima le migliaia, poi le centinaia… ' + (kind === 'max' ? 'Il più grande è ' : 'Il più piccolo è ') + fmt(best), cols: 2 });
    }
    if (kind === 'ordine') {
      const up = R() < 0.6;
      const base = ri(R, 1, 8) * 1000;
      const nums = [];
      while (nums.length < 3) { const v = base + ri(R, 0, 1999); if (nums.indexOf(v) < 0 && v <= 9999) nums.push(v); }
      const sorted = nums.slice().sort((x, y) => up ? x - y : y - x);
      const sign = up ? ' < ' : ' > ';
      const lab = arr => arr.map(fmt).join(sign);
      const w1 = [sorted[1], sorted[0], sorted[2]], w2 = [sorted[0], sorted[2], sorted[1]];
      const o = finish(R, [sorted, w1, w2].map(a => ({ label: lab(a) })));
      return Object.assign(o, { topic: 'numeri', key: 'n:ord' + sorted.join('-'), text: up ? 'Quale fila è in ordine dal più piccolo al più grande?' : 'Quale fila è in ordine dal più grande al più piccolo?', hint: lab(sorted), cols: 1 });
    }
    if (kind === 'confronto') {
      const a = ri(R, 1000, 9999);
      let b;
      const r = R();
      if (r < 0.12) b = a;
      else if (r < 0.6) b = +String(a).split('').reverse().join('') || a + 1; // cifre scambiate
      else b = a + pick(R, [-100, 100, -10, 10, -1000, 1000, -1, 1]);
      if (b < 1000 || b > 9999) b = a + 1;
      const sym = a > b ? '>' : a < b ? '<' : '=';
      const o = finish(R, [sym].concat(['>', '<', '='].filter(x => x !== sym)).map(v => ({ label: v })));
      return Object.assign(o, { topic: 'numeri', key: 'n:cmp' + a + '_' + b, text: 'Che simbolo ci va?  ' + fmt(a) + ' ☐ ' + fmt(b), hint: fmt(a) + ' ' + sym + ' ' + fmt(b), cols: 3, big: true });
    }
    if (kind === 'cifra') {
      const n = distinctDigitsNumber(R);
      const pl = ri(R, 0, 3);
      const ds = String(n).split('').map(Number);
      const o = numOptions(R, ds[pl], ds, 4);
      return Object.assign(o, { topic: 'numeri', key: 'n:cifra' + n + pl, text: 'Qual è la cifra delle ' + PLACES[pl] + ' in ' + fmt(n) + '?', hint: 'In ' + fmt(n) + ' le ' + PLACES[pl] + ' sono ' + ds[pl], cols: 4 });
    }
    if (kind === 'valore') {
      const n = distinctDigitsNumber(R);
      const pl = ri(R, 0, 3);
      const d = +String(n)[pl];
      const vals = [d * 1000, d * 100, d * 10, d];
      const o = finish(R, [vals[pl]].concat(vals.filter((_, i) => i !== pl)).map(v => ({ label: fmt(v) })));
      return Object.assign(o, { topic: 'numeri', key: 'n:val' + n + pl, text: 'Quanto vale la cifra ' + d + ' nel numero ' + fmt(n) + '?', hint: 'Il ' + d + ' è nelle ' + PLACE1[pl] + ': vale ' + fmt(vals[pl]), cols: 2 });
    }
    if (kind === 'componi') {
      const n = distinctDigitsNumber(R);
      const ds = String(n).split('');
      const alts = [ds[0] + ds[1] + ds[3] + ds[2], ds[1] + ds[0] + ds[2] + ds[3], ds[0] + ds[2] + ds[1] + ds[3], ds[3] + ds[2] + ds[1] + ds[0]].map(Number);
      const o = numOptions(R, n, alts, 4);
      return Object.assign(o, { topic: 'numeri', key: 'n:comp' + n, text: ds[0] + ' migliaia, ' + ds[1] + ' centinaia, ' + ds[2] + ' decine e ' + ds[3] + ' unità: che numero è?', hint: 'È ' + fmt(n), cols: 2 });
    }
    // dopo / prima
    const before = R() < 0.4;
    const n = pick(R, [ri(R, 1, 9) * 1000 + 999, ri(R, 1, 9) * 1000 + ri(R, 1, 9) * 100 + 99, ri(R, 1000, 9998)]);
    const m = Math.min(9999, before ? n + 1 : n);
    const ans = before ? m - 1 : m + 1;
    const cands = before ? [m + 1, m - 10, m - 2, m - 100] : [m - 1, m + 10, m + 2, m + 100, Math.floor(m / 10) * 10 + 10 + 0 === ans ? ans + 1000 : Math.floor(m / 100) * 100 + 100 + 1000];
    const o = numOptions(R, ans, cands.filter(x => x >= 1000 && x <= 9999 && x !== ans), 4);
    return Object.assign(o, { topic: 'numeri', key: 'n:succ' + m + before, text: before ? 'Che numero viene subito PRIMA di ' + fmt(m) + '?' : 'Che numero viene subito DOPO ' + fmt(m) + '?', hint: before ? fmt(ans) + ' viene prima di ' + fmt(m) : fmt(ans) + ' viene dopo ' + fmt(m), cols: 2 });
  }

  /* ---------------- Mondo 4: Frazioni ---------------- */
  const FR_NAME = { 2: ['un mezzo', 'mezzi'], 3: ['un terzo', 'terzi'], 4: ['un quarto', 'quarti'], 5: ['un quinto', 'quinti'], 6: ['un sesto', 'sesti'], 8: ['un ottavo', 'ottavi'], 10: ['un decimo', 'decimi'] };
  const NUM_WORD = ['zero', 'un', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove'];
  function fracWords(n, d) { return n === 1 ? FR_NAME[d][0] : NUM_WORD[n] + ' ' + FR_NAME[d][1]; }
  function fl(n, d) { return { label: n + '/' + d, frac: [n, d] }; }

  function frazioni(R) {
    const kind = pick(R, ['nome', 'di', 'di', 'maggiore', 'scrivi', 'intero']);
    if (kind === 'nome') {
      const d = pick(R, [3, 4, 5, 6, 8]), n = ri(R, 1, d - 1);
      const askDen = R() < 0.5;
      const right = askDen ? 'denominatore' : 'numeratore';
      const o = finish(R, [right, askDen ? 'numeratore' : 'denominatore', 'intero'].map(v => ({ label: v })));
      return Object.assign(o, { topic: 'frazioni', key: 'f:nome' + askDen, text: 'Nella frazione ' + n + '/' + d + ' il numero ' + (askDen ? d : n) + ' si chiama…', visual: { frac: [n, d] }, hint: 'Sopra il numeratore, sotto il denominatore', cols: 1 });
    }
    if (kind === 'di') {
      const d = pick(R, [2, 2, 3, 4, 5, 10]);
      const unit = R() < 0.75;
      const n = unit ? 1 : ri(R, 2, d - 1) || 1;
      const q = ri(R, 2, 9), whole = q * d, ans = q * n;
      const cands = [whole - ans, whole * n, q + 1, q - 1, ans + d, whole / 2, whole + d].filter(x => x > 0);
      const o = numOptions(R, ans, cands, 4);
      const hint = n === 1 ? whole + ' : ' + d + ' = ' + ans : whole + ' : ' + d + ' = ' + q + ', poi ' + q + ' × ' + n + ' = ' + ans;
      return Object.assign(o, { topic: 'frazioni', key: 'f:di' + n + '/' + d + 'of' + whole, text: 'Quanto fa ' + n + '/' + d + ' di ' + whole + '?', hint, cols: 2 });
    }
    if (kind === 'maggiore') {
      const sameDen = R() < 0.5;
      const big = R() < 0.6;
      let fr;
      if (sameDen) { const d = pick(R, [5, 6, 8, 10]); fr = shuffle(R, [1, 2, 3, 4, 5, 6, 7].filter(x => x < d)).slice(0, 4).map(n => [n, d]); }
      else fr = shuffle(R, [2, 3, 4, 5, 6, 8, 10]).slice(0, 4).map(d => [1, d]);
      const val = f => f[0] / f[1];
      const best = fr.slice().sort((a, b) => big ? val(b) - val(a) : val(a) - val(b))[0];
      const o = finish(R, [best].concat(fr.filter(f => f !== best)).map(f => fl(f[0], f[1])));
      const hint = sameDen ? 'Stesso denominatore: vince il numeratore ' + (big ? 'più grande' : 'più piccolo') + '. È ' + best[0] + '/' + best[1]
        : 'Più parti = pezzi più piccoli! ' + (big ? 'La più grande' : 'La più piccola') + ' è ' + best[0] + '/' + best[1];
      return Object.assign(o, { topic: 'frazioni', key: 'f:magg' + fr.map(f => f.join('/')).sort().join(','), text: big ? 'Qual è la frazione più grande?' : 'Qual è la frazione più piccola?', hint, cols: 4 });
    }
    if (kind === 'scrivi') {
      const d = pick(R, [2, 3, 4, 5, 6, 8, 10]);
      const n = d === 2 ? 1 : (R() < 0.6 ? 1 : ri(R, 2, Math.min(d - 1, 9)));
      const cands = [[d, n], [n, d + 1], [n + 1, d], [n, d - 1 > n ? d - 1 : d + 2], [d - n, d]];
      const seen = {}; seen[n + '/' + d] = 1;
      const opts = [fl(n, d)];
      for (const c of shuffle(R, cands)) { const k = c[0] + '/' + c[1]; if (!seen[k] && c[0] > 0 && c[1] > 0 && opts.length < 4) { seen[k] = 1; opts.push(fl(c[0], c[1])); } }
      const o = finish(R, opts);
      return Object.assign(o, { topic: 'frazioni', key: 'f:scrivi' + n + '/' + d, text: 'Come si scrive «' + fracWords(n, d) + '»?', hint: fracWords(n, d) + ' = ' + n + '/' + d, cols: 4 });
    }
    const d = pick(R, [2, 3, 4, 5, 6, 8, 10]);
    const o = numOptions(R, d, [d - 1, d + 1, d * 2, 1, 2, 10].filter(x => x > 0 && x !== d), 4);
    return Object.assign(o, { topic: 'frazioni', key: 'f:intero' + d, text: 'Quanti ' + FR_NAME[d][1] + ' servono per fare un intero?', hint: d + '/' + d + ' = un intero', cols: 4 });
  }

  /* ---------------- Mondo 5: Frazioni visive ---------------- */
  const SHAPES = { pizza: [2, 3, 4, 6, 8], bar: [2, 3, 4, 5, 6, 8, 10], choco: [6, 8, 9, 10, 12] };
  function frazioniVisive(R) {
    const shape = pick(R, ['pizza', 'pizza', 'bar', 'choco']);
    const d = pick(R, SHAPES[shape]);
    const n = ri(R, 1, d - 1);
    const name = shape === 'pizza' ? 'della pizza' : shape === 'bar' ? 'della barretta' : 'della tavoletta';
    if (R() < 0.55) {
      // disegno → frazione
      const cands = [[d - n, d], [n, d + 1], [d, n], [n + 1, d], [n, d - 1]];
      const seen = {}; seen[n + '/' + d] = 1;
      const opts = [fl(n, d)];
      for (const c of shuffle(R, cands)) { const k = c[0] + '/' + c[1]; if (!seen[k] && c[0] > 0 && c[1] > 1 && opts.length < 4) { seen[k] = 1; opts.push(fl(c[0], c[1])); } }
      const o = finish(R, opts);
      return Object.assign(o, { topic: 'visive', key: 'v:' + shape + n + '/' + d, text: 'Che parte ' + name + ' è colorata?', visual: { pic: { shape, parts: d, shaded: n } }, hint: 'Parti colorate ' + n + ', parti in tutto ' + d + ': ' + n + '/' + d, cols: 4 });
    }
    // frazione → disegno
    const picOpts = [{ shaded: n, parts: d }];
    const alt = [{ shaded: d - n, parts: d }, { shaded: n, parts: pick(R, SHAPES[shape].filter(x => x !== d && x > n)) || d + 1 }, { shaded: Math.min(d - 1, n + 1) === n ? n - 1 : Math.min(d - 1, n + 1), parts: d }, { shaded: Math.max(1, n - 1), parts: d }];
    const seen = {}; seen[n + '/' + d] = 1;
    for (const a of shuffle(R, alt)) {
      if (!a.parts || a.shaded < 1 || a.shaded >= a.parts) continue;
      const k = a.shaded + '/' + a.parts;
      if (!seen[k] && picOpts.length < 4) { seen[k] = 1; picOpts.push(a); }
    }
    for (let tries = 0; picOpts.length < 4 && tries < 40; tries++) {
      const p2 = pick(R, SHAPES[shape]), s2 = ri(R, 1, p2 - 1), k = s2 + '/' + p2;
      if (!seen[k] && s2 * d !== n * p2) { seen[k] = 1; picOpts.push({ shaded: s2, parts: p2 }); }
    }
    const o = finish(R, picOpts.map(p => ({ label: p.shaded + '/' + p.parts, pic: { shape, parts: p.parts, shaded: p.shaded } })));
    return Object.assign(o, { topic: 'visive', key: 'v:find' + shape + n + '/' + d, text: 'Trova il disegno che mostra', visual: { frac: [n, d] }, hint: 'Conta: ' + n + ' parti colorate su ' + d, cols: picOpts.length === 4 ? 4 : 3, pics: true });
  }

  /* ---------------- Mondo 6: Problemi ---------------- */
  const FRIENDS = [{ n: 'Marco', f: false }, { n: 'Giulia', f: true }, { n: 'Sofia', f: true }, { n: 'Luca', f: false }, { n: 'Emma', f: true }, { n: 'Leo', f: false }, { n: 'Nonna Lia', f: true }];
  function who(R, ctx) {
    if (R() < 0.4) return { n: ctx.name || 'Filippo', f: !!ctx.nameF };
    return pick(R, FRIENDS);
  }
  const PROBLEMS = [
    // [testo(dati), risposta, distrattori, suggerimento]
    (R, P) => { const a = ri(R, 12, 40), b = ri(R, 3, Math.min(19, a - 2)); return [P.n + ' ha ' + a + ' figurine. Ne regala ' + b + ' a un amico. Quante figurine ' + (P.f ? 'le' : 'gli') + ' restano?', a - b, [a + b, a - b + 1, a - b - 1, b], a + ' − ' + b + ' = ' + (a - b)]; },
    (R, P) => { const a = ri(R, 8, 45), b = ri(R, 5, 30); return [P.n + ' ha ' + a + ' biglie e ne vince altre ' + b + '. Quante biglie ha adesso?', a + b, [a - b, a + b + 1, a + b - 1, a + b + 10].filter(x => x > 0), a + ' + ' + b + ' = ' + (a + b)]; },
    (R) => { const r = ri(R, 2, 6), c = ri(R, 3, 8); return ['Una scatola ha ' + r + ' file da ' + c + ' cioccolatini. Quanti cioccolatini ci sono?', r * c, [r + c, r * c + r, r * c - c, r * (c + 1)], r + ' × ' + c + ' = ' + (r * c)]; },
    (R, P) => { const k = ri(R, 2, 5), q = ri(R, 2, 8); return [P.n + ' divide ' + (k * q) + ' caramelle in parti uguali tra ' + k + ' amici. Quante caramelle a testa?', q, [k * q - k, k, q + 1, q - 1, q + 2], (k * q) + ' : ' + k + ' = ' + q]; },
    (R, P) => { const p = ri(R, 2, 5), q = ri(R, 3, 6), g = ri(R, 2, p * q - 2); return [P.n + ' compra ' + p + ' pacchetti da ' + q + ' figurine. Poi ne regala ' + g + '. Quante figurine ' + (P.f ? 'le' : 'gli') + ' restano?', p * q - g, [p * q, p * q + g, p + q - g, p * q - g + 1].filter(x => x > 0), p + ' × ' + q + ' = ' + (p * q) + ', poi ' + (p * q) + ' − ' + g + ' = ' + (p * q - g)]; },
    (R, P) => { const a = ri(R, 10, 20), b = ri(R, 2, 5), c = ri(R, 1, 4); return [P.n + ' ha ' + a + ' euro. Compra un gelato da ' + b + ' euro e un succo da ' + c + ' euro. Quanti euro ' + (P.f ? 'le' : 'gli') + ' restano?', a - b - c, [a - b, a - c, b + c, a - b - c + 1, a + b + c], a + ' − ' + b + ' − ' + c + ' = ' + (a - b - c)]; },
    (R) => { const a = ri(R, 10, 25), b = ri(R, 3, 9), c = ri(R, 2, 8); return ['Nel cortile giocano ' + a + ' bambini. Ne arrivano ' + b + ' e ne vanno via ' + c + '. Quanti bambini ci sono adesso?', a + b - c, [a + b, a - c, a + b + c, a + b - c - 1], a + ' + ' + b + ' − ' + c + ' = ' + (a + b - c)]; },
    (R) => { const k = ri(R, 2, 6); return ['Un ragno ha 8 zampe. Quante zampe hanno ' + k + ' ragni?', 8 * k, [8 + k, 8 * (k + 1), 8 * k - 1, 6 * k], '8 × ' + k + ' = ' + (8 * k)]; },
    (R, P) => { const p = ri(R, 3, 9), d = ri(R, 3, 7); return [P.n + ' legge ' + p + ' pagine al giorno. Quante pagine legge in ' + d + ' giorni?', p * d, [p + d, p * d + p, p * (d - 1), p * d + 1], p + ' × ' + d + ' = ' + (p * d)]; },
    (R) => { const a = ri(R, 15, 40), b = ri(R, 4, 14); return ['Sul ghiaccio ci sono ' + a + ' pinguini. ' + b + ' vanno a pescare. Quanti pinguini restano sul ghiaccio?', a - b, [a + b, a - b - 1, a - b + 1, b], a + ' − ' + b + ' = ' + (a - b)]; },
    (R) => { const s = ri(R, 2, 4), k = ri(R, 5, 7), r = ri(R, 1, 4); return ['Al torneo ci sono ' + s + ' squadre da ' + k + ' giocatori e ' + r + ' riserve. Quanti giocatori in tutto?', s * k + r, [s * k, s + k + r, s * k + r + 1, s * (k + r)], s + ' × ' + k + ' = ' + (s * k) + ', poi + ' + r + ' = ' + (s * k + r)]; },
    (R) => { const g = ri(R, 2, 4), c = ri(R, 3, 6); return ['In un acquario ci sono ' + g + ' pesci rossi. I pesci blu sono ' + c + ' volte di più. Quanti pesci blu ci sono?', g * c, [g + c, g * c + g, g * c - 1, g * (c + 1)], g + ' × ' + c + ' = ' + (g * c)]; },
    (R, P) => { const t = ri(R, 4, 8) * 2; return [P.n + ' ha ' + t + ' pastelli e ne presta la metà a un compagno. Quanti pastelli presta?', t / 2, [t * 2, t - 2, t / 2 + 1, t / 2 - 1], 'La metà di ' + t + ' è ' + t + ' : 2 = ' + (t / 2)]; }
  ];
  function problemi(R, ctx) {
    const i = Math.floor(R() * PROBLEMS.length);
    const P = who(R, ctx);
    const [text, ans, cands, hint] = PROBLEMS[i](R, P);
    const o = numOptions(R, ans, cands, 4);
    return Object.assign(o, { topic: 'problemi', key: 'p:' + i + ':' + ans, text, hint, cols: 2, long: true });
  }

  /* ---------------- Mondo 7: tutto insieme ---------------- */
  // Un argomento diverso dall'ultimo (mai due uguali di fila, quindi mai tre), preferendo quelli
  // che non si vedono da più tempo. ctx.topics = argomenti recenti (dal più vecchio), lo tiene il gioco.
  // Ogni domanda resta del suo argomento (q.topic), così le statistiche di papà vanno al posto giusto.
  const MIX = [tabelline, moltiplicazioni, numeri, frazioni, frazioniVisive, problemi];
  const MIX_KEYS = ['tabelline', 'moltiplicazioni', 'numeri', 'frazioni', 'visive', 'problemi'];
  function misto(R, ctx) {
    const recent = ctx.topics || [];
    const last = recent[recent.length - 1];
    // peso: 1 + quante domande fa è uscito (o 8 se non è tra le recenti)
    const w = MIX_KEYS.map(k => {
      if (k === last) return 0;
      const i = recent.lastIndexOf(k);
      return i < 0 ? 8 : 1 + (recent.length - 1 - i);
    });
    let r = R() * w.reduce((a, b) => a + b, 0), g = -1;
    for (let i = 0; i < w.length; i++) { if (!w[i]) continue; g = i; if (r < w[i]) break; r -= w[i]; }
    const sub = Object.assign({}, ctx);
    if (MIX_KEYS[g] !== 'tabelline') delete sub.force;
    return MIX[g](R, sub);
  }

  const GEN = [null, tabelline, moltiplicazioni, numeri, frazioni, frazioniVisive, problemi, misto];

  // ctx: { tables, name, nameF, recent: [chiavi recenti da evitare] }
  function make(mondo, R, ctx) {
    ctx = ctx || {};
    const recent = ctx.recent || [];
    let q;
    for (let i = 0; i < 12; i++) {
      q = GEN[mondo](R, ctx);
      if (recent.indexOf(q.key) < 0) break;
    }
    q.mondo = mondo;
    return q;
  }

  return { TOPICS, MIX_KEYS, make, reshuffle, fmt, fracWords, _gen: GEN };
})();
