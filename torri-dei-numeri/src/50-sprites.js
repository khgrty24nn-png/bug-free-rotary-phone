/* ============================================================
   50-sprites.js — tutta la grafica: SVG inline generato come stringhe.
   ============================================================ */
const Art = (function () {
  const ICONS = {
    bolt: '<svg viewBox="0 0 24 24"><polygon points="12,1.5 21.5,7 21.5,17 12,22.5 2.5,17 2.5,7" fill="#ffd23f" stroke="#b37700" stroke-width="1.8"/><circle cx="12" cy="12" r="4.2" fill="#7a5200"/><circle cx="12" cy="12" r="2.2" fill="#ffe98a"/></svg>',
    wrench: '<svg viewBox="0 0 24 24"><path d="M15.5 2.5a5 5 0 0 0-4.8 6.6L3 16.8a2.2 2.2 0 1 0 3.2 3.2l7.7-7.7A5 5 0 0 0 21 7.8l-3 3-3-.8-.8-3 3-3a5 5 0 0 0-1.7-1.5z" fill="#dfe8ff"/></svg>',
    cup: '<svg viewBox="0 0 24 24"><path d="M6 3h12v4a6 6 0 0 1-12 0z" fill="#ffd23f"/><path d="M6 5H3a3 3 0 0 0 3 4M18 5h3a3 3 0 0 1-3 4" stroke="#ffd23f" stroke-width="2" fill="none"/><rect x="10.5" y="12" width="3" height="5" fill="#e0a800"/><rect x="7" y="17" width="10" height="3.5" rx="1" fill="#ffd23f"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><rect x="6" y="4" width="4.5" height="16" rx="1.5" fill="#fff"/><rect x="13.5" y="4" width="4.5" height="16" rx="1.5" fill="#fff"/></svg>',
    ff: '<svg viewBox="0 0 24 24"><path d="M3 5l9 7-9 7zM12 5l9 7-9 7z" fill="currentColor"/></svg>',
    radio: '<svg viewBox="0 0 24 24"><line x1="7" y1="9" x2="17" y2="2" stroke="#ffd23f" stroke-width="2"/><rect x="2" y="8" width="20" height="13" rx="3" fill="#ff8c1a"/><circle cx="8" cy="14.5" r="3.5" fill="#4a1f00"/><rect x="14" y="11.5" width="5" height="2" fill="#4a1f00"/><rect x="14" y="15.5" width="5" height="2" fill="#4a1f00"/></svg>',
    heart: '<svg viewBox="0 0 24 22"><path d="M12 21C5 15.5 1 11.8 1 7.2 1 3.8 3.6 1.2 6.8 1.2c2.1 0 3.9 1.1 5.2 2.9 1.3-1.8 3.1-2.9 5.2-2.9 3.2 0 5.8 2.6 5.8 6 0 4.6-4 8.3-11 13.8z" fill="#ff4d6d" stroke="#8c0f2a" stroke-width="1.5"/><ellipse cx="7" cy="6.5" rx="2.5" ry="1.6" fill="#fff" opacity=".6"/></svg>',
    zap: '<svg viewBox="0 0 24 24"><path d="M13.5 1 4 13.5h6.5L9 23l11-13.5h-6.8z" fill="#ffd23f" stroke="#7a3a00" stroke-width="1.4" stroke-linejoin="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="12" rx="3" fill="#ffd23f"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#ffd23f" stroke-width="3" fill="none"/><circle cx="12" cy="16" r="2" fill="#7a5200"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z" fill="#fff"/><path d="M15 8a5 5 0 0 1 0 8M17.5 5.5a8.5 8.5 0 0 1 0 13" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z" fill="#fff"/><path d="M15 9l6 6M21 9l-6 6" stroke="#ff8a8a" stroke-width="2.4" stroke-linecap="round"/></svg>'
  };

  /* ---------- torri ---------- */
  const TESLA_ORB = -22;                       // altezza della sfera della Tesla (origine del fulmine)
  const FLAME_NOZZLE = lvl => 14 + lvl * 2.5;  // lunghezza dell'ugello del Lanciafiamme
  const PIP = lvl => [0, 1, 2].map(i => `<circle cx="${-9 + i * 9}" cy="21" r="3.6" fill="${i < lvl ? '#ffd23f' : 'rgba(0,0,0,.35)'}" stroke="${i < lvl ? '#8a5a00' : 'none'}" stroke-width="1"/>`).join('');

  function tower(type, level, skins, look) {
    skins = skins || [];
    const gold = skins.indexOf(type + '-oro') >= 0;
    let base = '', tur = '', top = '';
    if (type === 'cannone') {
      const wood = gold ? '#e2b13c' : '#a8692e', wood2 = gold ? '#b8861c' : '#7d4a1d';
      const metal = gold ? '#ffd23f' : '#3c4658', metal2 = gold ? '#b8861c' : '#232a37';
      base = `<rect x="-15" y="-15" width="30" height="30" rx="6" fill="${wood}" stroke="${wood2}" stroke-width="2.5"/><path d="M-15 -5h30M-15 5h30" stroke="${wood2}" stroke-width="1.5"/>`;
      const L = 16 + level * 2.5, W = 6 + level * 1.4;
      // pezzo segreto del Palloncino Regalo: canna a strisce arcobaleno
      const rainbow = skins.indexOf('cannone-arcobaleno') >= 0;
      const RB = ['#ff5a5a', '#ff9f1a', '#ffd23f', '#4cd964', '#3e9bff', '#a55cff'];
      const bands = y => rainbow ? RB.map((c, i) => `<rect x="${(3 + i * (L - 6) / 6).toFixed(1)}" y="${(y - W / 2 + 0.8).toFixed(1)}" width="${((L - 6) / 6 + 0.3).toFixed(1)}" height="${(W - 1.6).toFixed(1)}" fill="${c}"/>`).join('') : '';
      const barrel = y => `<rect x="2" y="${y - W / 2}" width="${L}" height="${W}" rx="2" fill="${metal}" stroke="${metal2}" stroke-width="1.5"/>${bands(y)}<rect x="${L - 3}" y="${y - W / 2 - 1.5}" width="5" height="${W + 3}" rx="1.5" fill="${rainbow ? '#a55cff' : metal2}"/>`;
      tur = (level === 3 ? barrel(-5) + barrel(5) : barrel(0)) + `<circle r="${8 + level}" fill="${metal}" stroke="${metal2}" stroke-width="2"/>` +
        (rainbow ? RB.map((c, i) => `<circle r="${(7.5 + level - i * 1.2).toFixed(1)}" fill="none" stroke="${c}" stroke-width="1.3"/>`).join('') : '') +
        `<circle r="3" cx="-2" cy="-2" fill="rgba(255,255,255,.35)"/>`;
    } else if (type === 'catapulta') {
      const wood = gold ? '#ff6fb5' : '#b9773a', wood2 = gold ? '#a3236a' : '#7a4517';
      base = `<rect x="-14" y="-12" width="28" height="24" rx="4" fill="${wood}" stroke="${wood2}" stroke-width="2.5"/>` +
        [[-13, -13], [13, -13], [-13, 13], [13, 13]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#4a3424" stroke="#2a1d14" stroke-width="1.5"/>`).join('');
      const R = 5 + level * 1.2, L = 14 + level * 2;
      tur = `<rect x="-6" y="-3" width="${L + 6}" height="6" rx="3" fill="${wood2}"/><circle cx="${L}" cy="0" r="${R}" fill="${wood}" stroke="${wood2}" stroke-width="2"/><circle cx="${L}" cy="0" r="${R - 2.5}" fill="#8a8f99"/><circle cx="-3" cy="0" r="4" fill="#4a3424"/>`;
    } else if (type === 'tesla') {
      // bobina di rame con la sfera luminosa in cima (non ruota: il fulmine parte dalla sfera)
      base = `<circle r="15" fill="#4a5468" stroke="#262c38" stroke-width="2.5"/>` +
        [45, 135, 225, 315].map(a => `<circle cx="${(Math.cos(a / 57.3) * 10).toFixed(1)}" cy="${(Math.sin(a / 57.3) * 10).toFixed(1)}" r="1.8" fill="#8b95ab"/>`).join('');
      const rings = 3 + level;
      let coil = `<rect x="-4.5" y="${TESLA_ORB + 4}" width="9" height="${-TESLA_ORB - 2}" rx="3" fill="#8a4a12"/>`;
      for (let i = 0; i < rings; i++) {
        const y = -3 - i * (-TESLA_ORB - 8) / (rings - 1);
        coil += `<ellipse cx="0" cy="${y.toFixed(1)}" rx="${(7.5 - i * 0.6).toFixed(1)}" ry="2.6" fill="#e08a3a" stroke="#8a4a12" stroke-width="1.2"/>`;
      }
      const R = 4 + level;
      top = coil + `<circle class="t-glow" cy="${TESLA_ORB}" r="${R + 5}" fill="rgba(120,200,255,.35)"/>` +
        `<circle cy="${TESLA_ORB}" r="${R}" fill="#bfe8ff" stroke="#3e9bff" stroke-width="2"/><circle cx="-1.6" cy="${TESLA_ORB - 1.8}" r="${(R / 3).toFixed(1)}" fill="#fff"/>` +
        (level >= 3 ? [0, 90, 180, 270].map(a => { const c = Math.cos(a / 57.3), sn = Math.sin(a / 57.3); return `<path d="M${(c * (R + 2)).toFixed(1)} ${(TESLA_ORB + sn * (R + 2)).toFixed(1)} L${(c * (R + 6)).toFixed(1)} ${(TESLA_ORB + sn * (R + 6)).toFixed(1)}" stroke="#bfe8ff" stroke-width="1.6" stroke-linecap="round"/>`; }).join('') : '');
    } else if (type === 'fiamma') {
      // serbatoio rosso e ugello che ruota verso il bersaglio
      base = `<rect x="-15" y="-15" width="30" height="30" rx="8" fill="#6b3a2a" stroke="#3e1d12" stroke-width="2.5"/>` +
        `<path d="M-15 9 L-9 15 M-9 -15 L-15 -9 M15 -9 L9 -15 M9 15 L15 9" stroke="#ffd23f" stroke-width="2.5"/>`;
      const L = FLAME_NOZZLE(level);
      tur = `<rect x="0" y="-3.5" width="${L}" height="7" rx="2" fill="#5d6472" stroke="#2e333d" stroke-width="1.5"/>` +
        `<path d="M${L - 2} -5.5 L${L + 3} -6.5 L${L + 3} 6.5 L${L - 2} 5.5Z" fill="#2e333d"/>` +
        (level >= 2 ? `<ellipse cx="-3" cy="-7.5" rx="7" ry="4.5" fill="#d8352a" stroke="#7a1a10" stroke-width="1.3"/>` : '') +
        `<ellipse cx="-3" cy="${level >= 2 ? 4 : 0}" rx="9" ry="${level >= 2 ? 5.5 : 7}" fill="#ff5a3a" stroke="#8c1f10" stroke-width="1.5"/><ellipse cx="-5" cy="${level >= 2 ? 2.5 : -2}" rx="4" ry="1.6" fill="rgba(255,255,255,.45)"/>` +
        (level >= 3 ? `<rect x="-12" y="-1" width="6" height="2" fill="#ffd23f"/>` : '') +
        `<circle cx="${L + 4}" cy="0" r="2.2" fill="#ffb02e"/><circle cx="${L + 4}" cy="0" r="1" fill="#fff3b0"/>`;
    } else if (type === 'caserma') {
      // caserma: casetta di pietra con la porta (da qui escono i soldatini) e la bandiera del loro aspetto.
      // Non ruota. Astronauti: tetto a cupola e bandiera con il pianeta; cavalieri: tetto rosso e spada.
      const astro = look === 'astronauti';
      base = `<rect x="-15" y="-11" width="30" height="23" rx="3" fill="#c7b08a" stroke="#6b5232" stroke-width="2.2"/>` +
        `<path d="M-15 -3h30M-15 5h30M-7 -11v8M7 -11v8M0 -3v8M-10 5v7M10 5v7" stroke="#a48a62" stroke-width="1.2"/>` +
        `<path d="M-6 12v-8a6 6 0 0 1 12 0v8z" fill="#4a2e14" stroke="#2a1a0a" stroke-width="1.2"/><circle cx="3.2" cy="8" r="1" fill="#ffd23f"/>`;
      const roof = astro
        ? `<path d="M-16 -11 A16 13 0 0 1 16 -11Z" fill="#9aa8c4" stroke="#4a5468" stroke-width="2"/><path d="M-8 -16 A9 7 0 0 1 4 -21" stroke="#e8eef8" stroke-width="2" fill="none" stroke-linecap="round"/>`
        : `<path d="M-17.5 -10 L0 -22 L17.5 -10Z" fill="#d8452f" stroke="#7a1f12" stroke-width="2" stroke-linejoin="round"/><path d="M-9 -14 L0 -20 L9 -14" stroke="#ff8a6a" stroke-width="1.4" fill="none"/>`;
      const win = level >= 2 ? `<rect x="-12.5" y="-8" width="5" height="4.5" rx="1" fill="#ffe98a" stroke="#6b5232" stroke-width="1"/><rect x="7.5" y="-8" width="5" height="4.5" rx="1" fill="#ffe98a" stroke="#6b5232" stroke-width="1"/>` : '';
      const flag = astro
        ? `<rect x="1" y="-31" width="12" height="8" rx="1" fill="#7b3fe4"/><circle cx="7" cy="-27" r="2.2" fill="#ffd23f"/><ellipse cx="7" cy="-27" rx="4" ry="1" fill="none" stroke="#7dffea" stroke-width=".9"/>`
        : `<path d="M1 -31 h12 l-3 4 3 4 h-12z" fill="#3e6fd8"/><path d="M5 -29.5 L9.5 -24.5 M5 -24.5 L9.5 -29.5" stroke="#e8eef8" stroke-width="1.2"/>`;
      top = roof + win + `<line x1="1" y1="${astro ? -23 : -21}" x2="1" y2="-31.5" stroke="#5a3a20" stroke-width="1.6"/>` + flag +
        (level >= 3 ? `<path d="M-17.5 -10.5 h35" stroke="#ffd23f" stroke-width="2.4"/>` : '');
    } else {
      const hat = gold ? '#1b2a6b' : '#7b3fe4', hat2 = gold ? '#0b1440' : '#4a1d9c';
      base = `<circle r="15" fill="#9aa3b5" stroke="#5c6478" stroke-width="2.5"/><path d="M-15 0h30M-10 -11v6M10 -11v6M0 0v8M-8 8v5M8 8v5" stroke="#6f788c" stroke-width="1.5"/>`;
      tur = `<circle cx="13" cy="0" r="${3.5 + level}" fill="#d9b8ff" stroke="#9b59ff" stroke-width="2"/><circle cx="12" cy="-1.5" r="1.5" fill="#fff"/>`;
      top = `<ellipse cx="0" cy="-1" rx="14" ry="5" fill="${hat2}"/><path d="M-10 -2 Q-2 -18 4 -30 Q2 -14 10 -2Z" fill="${hat}" stroke="${hat2}" stroke-width="1.5"/>` +
        `<path d="M-2 -14l1.3 2.6 2.8.4-2 2 .5 2.8-2.6-1.3-2.5 1.3.5-2.8-2-2 2.8-.4z" fill="#ffd23f"/>` +
        (level >= 2 ? '<circle cx="4" cy="-22" r="1.6" fill="#ffd23f"/>' : '') +
        (level >= 3 ? `<path d="M-9.5 -5 Q0 -9 9.5 -5" stroke="#ffd23f" stroke-width="2.5" fill="none"/>` : '');
    }
    return `<ellipse cx="0" cy="13" rx="17" ry="6" fill="rgba(0,0,0,.25)"/><g class="t-base">${base}</g><g class="t-tur">${tur}</g><g class="t-top">${top}</g><g class="t-pips">${PIP(level)}</g>`;
  }

  function towerIcon(type, skins, level, look) {
    return `<svg viewBox="-26 -34 52 60">${tower(type, level || 1, skins, look).replace('<g class="t-tur">', '<g class="t-tur" transform="rotate(-35)">')}</svg>`;
  }

  /* ---------- soldatini della Caserma ---------- */
  // Origine = piedi, guardano a destra (+x); alti ~13. Gambe in .u-l1/.u-l2 (MapView le fa camminare),
  // tutto il resto in .u-up (respiro da fermi). UNIT_GUN = punta della pistola a raggi (origine del raggio).
  const UNIT_GUN = [6.8, -6.2];
  function unitInner(look) {
    const astro = look === 'astronauti';
    const leg = (x, c) => `<rect x="${x}" y="-4.2" width="2.3" height="4.2" rx=".9" fill="${c}" stroke="${astro ? '#8b95ab' : '#2e333d'}" stroke-width=".5"/>`;
    let up;
    if (astro) {
      up = `<rect x="-5.4" y="-9.4" width="2.8" height="5.4" rx="1" fill="#8b95ab" stroke="#4a5468" stroke-width=".5"/>` +
        `<rect x="-3.3" y="-8.8" width="6.6" height="5.4" rx="2" fill="#f4f7fb" stroke="#8b95ab" stroke-width=".7"/>` +
        `<rect x="-1.2" y="-7.6" width="2.8" height="1.7" rx=".4" fill="#ff8c1a"/>` +
        `<rect x="2.6" y="-7" width="4" height="1.7" rx=".6" fill="#7b3fe4"/><rect x="3.4" y="-5.8" width="1.2" height="1.8" rx=".3" fill="#4a1d9c"/><circle cx="${UNIT_GUN[0]}" cy="${UNIT_GUN[1]}" r=".9" fill="#7dffea"/>` +
        `<circle cy="-11" r="3.3" fill="#f4f7fb" stroke="#8b95ab" stroke-width=".7"/><ellipse cx="1" cy="-11" rx="2.2" ry="1.8" fill="#3ec5ff" stroke="#1b6fa8" stroke-width=".4"/>` +
        `<ellipse cx="1.7" cy="-11.7" rx=".8" ry=".45" fill="#fff"/><path d="M-1.6 -13.8 L-2.6 -15.6" stroke="#8b95ab" stroke-width=".6"/><circle cx="-2.6" cy="-15.6" r=".7" fill="#ff4d6d"/>`;
    } else {
      up = `<g class="u-sw"><path d="M4.2 -5.6 L4.2 -13.2" stroke="#e8eef8" stroke-width="1.3" stroke-linecap="round"/><path d="M2.7 -6.4 h3" stroke="#a36b00" stroke-width="1.1" stroke-linecap="round"/></g>` +
        `<rect x="-3.4" y="-8.8" width="6.8" height="5.4" rx="1.6" fill="#c9d2e0" stroke="#4a5468" stroke-width=".7"/>` +
        `<rect x="-3.4" y="-5.4" width="6.8" height="1.6" fill="#3e6fd8"/>` +
        `<circle cy="-10.8" r="2.9" fill="#b8c2d4" stroke="#4a5468" stroke-width=".7"/><rect x=".3" y="-11.4" width="2.6" height=".9" rx=".3" fill="#1b2440"/>` +
        `<path d="M-.6 -13.5 q-2.2 -1.8 -4 .4" stroke="#ff4d4d" stroke-width="1.5" fill="none" stroke-linecap="round"/>` +
        `<path d="M-6 -8.6 h4.2 v3 q0 2.3 -2.1 3.5 q-2.1 -1.2 -2.1 -3.5z" fill="#3e6fd8" stroke="#1b2a6b" stroke-width=".6"/><path d="M-3.9 -8 v4.6 M-5.3 -6.4 h2.8" stroke="#ffd23f" stroke-width=".8"/>`;
    }
    return `<ellipse cy=".3" rx="4" ry="1.3" fill="rgba(0,0,0,.28)"/><g class="u-l1">${leg(-2.6, astro ? '#e8edf5' : '#5d6472')}</g><g class="u-l2">${leg(0.3, astro ? '#d5dce8' : '#4a5060')}</g><g class="u-up">${up}</g>`;
  }
  // icona grande di un soldatino (Garage, squadra)
  function unitIcon(look) { return `<svg viewBox="-9 -17 18 19">${unitInner(look)}</svg>`; }

  /* ---------- nemici ---------- */
  function enemyInner(boss, skins) {
    skins = skins || [];
    const glasses = skins.indexOf('occhiali') >= 0, party = skins.indexOf('cappellino') >= 0;
    let s = `<ellipse class="e-shadow" cx="0" cy="12" rx="8" ry="3" fill="rgba(0,0,0,.25)"/>` +
      `<g class="e-wob"><path d="M0 10 q3 4 0 8" stroke="rgba(0,0,0,.45)" stroke-width="1" fill="none"/>` +
      `<path class="e-body" d="M-2 9.6 L2 9.6 L0 12.5Z"/><circle class="e-body" r="10"/>` +
      `<ellipse cx="-4" cy="-5" rx="3" ry="2" fill="rgba(255,255,255,.55)" transform="rotate(-30 -4 -5)"/>` +
      `<g class="e-eyes"><circle cx="-3.6" cy="-1" r="3" fill="#fff"/><circle cx="3.6" cy="-1" r="3" fill="#fff"/>` +
      `<g class="e-pup"><circle cx="-3.6" cy="-1" r="1.6" fill="#111"/><circle cx="3.6" cy="-1" r="1.6" fill="#111"/></g></g>` +
      `<path d="M-3 4 q3 2.6 6 0" stroke="#222" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
    if (glasses) s += `<g><rect x="-7.5" y="-4" width="6.5" height="4.5" rx="1.5" fill="#111"/><rect x="1" y="-4" width="6.5" height="4.5" rx="1.5" fill="#111"/><path d="M-1 -2h2" stroke="#111" stroke-width="1.2"/></g>`;
    if (party && !boss) s += `<path d="M-4 -8.5 L1 -21 L5 -8" fill="#ffd23f" stroke="#e05a9a" stroke-width="1.2"/><circle cx="1" cy="-21" r="2" fill="#ff5fb0"/>`;
    if (boss) s += `<path d="M-8 -8.5 L-8 -15 L-4 -11.5 L0 -17 L4 -11.5 L8 -15 L8 -8.5Z" fill="#ffd23f" stroke="#a36b00" stroke-width="1.2"/><circle cx="0" cy="-12.5" r="1.4" fill="#ff4d6d"/>` +
      `<path d="M-6.5 -5 l4 1.6 M6.5 -5 l-4 1.6" stroke="#222" stroke-width="1.3" stroke-linecap="round"/>`;
    return s + '</g>';
  }

  // Palloncino Regalo: palloncino d'oro con un fiocco rosso e le stelline (dentro c'è un premio)
  function giftInner(skins) {
    skins = skins || [];
    const glasses = skins.indexOf('occhiali') >= 0;
    let s = `<ellipse class="e-shadow" cx="0" cy="12" rx="8" ry="3" fill="rgba(0,0,0,.25)"/>` +
      `<g class="e-wob"><path d="M0 10 q3 4 0 8" stroke="rgba(0,0,0,.45)" stroke-width="1" fill="none"/>` +
      `<path class="e-body" d="M-2 9.6 L2 9.6 L0 12.5Z"/><circle class="e-body" r="10"/>` +
      `<path d="M-10 0 H10 M0 -10 V10" stroke="#e0283c" stroke-width="2.6"/>` +
      `<path d="M0 -10 q-7 -6 -6 -1 q1 3 6 1 q7 -6 6 -1 q-1 3 -6 1Z" fill="#ff4d6d" stroke="#8c0f2a" stroke-width=".8"/>` +
      `<ellipse cx="-4.5" cy="-5" rx="2.4" ry="1.6" fill="rgba(255,255,255,.6)" transform="rotate(-30 -4.5 -5)"/>` +
      `<g class="e-eyes"><circle cx="-3.6" cy="2" r="2.6" fill="#fff"/><circle cx="3.6" cy="2" r="2.6" fill="#fff"/>` +
      `<g class="e-pup"><circle cx="-3.6" cy="2" r="1.4" fill="#111"/><circle cx="3.6" cy="2" r="1.4" fill="#111"/></g></g>` +
      `<path d="M-2.4 6 q2.4 2 4.8 0" stroke="#222" stroke-width="1.2" fill="none" stroke-linecap="round"/>` +
      `<path class="g-star" d="M13 -8 l.9 2 2.1.3 -1.5 1.5 .4 2.1 -1.9 -1 -1.9 1 .4 -2.1 -1.5 -1.5 2.1 -.3z" fill="#fff8b0"/>` +
      `<path class="g-star" d="M-13 6 l.6 1.4 1.5.2 -1 1 .2 1.5 -1.3 -.7 -1.3 .7 .2 -1.5 -1 -1 1.5 -.2z" fill="#fff8b0"/>`;
    if (glasses) s += `<g><rect x="-7" y="-.5" width="6" height="4" rx="1.4" fill="#111"/><rect x="1" y="-.5" width="6" height="4" rx="1.4" fill="#111"/></g>`;
    return s + '</g>';
  }

  // Il Re dei Mostriciattoli (Mega-Boss): palloncino viola con mantello rosso, corona grande e scettro.
  // Disegnato a misura di un nemico normale (raggio 10): MapView lo ingrandisce molto.
  function megaInner(skins) {
    skins = skins || [];
    const glasses = skins.indexOf('occhiali') >= 0;
    let s = `<ellipse class="e-shadow" cx="0" cy="13" rx="11" ry="3.2" fill="rgba(0,0,0,.3)"/>` +
      `<g class="e-wob">` +
      `<path d="M-8 -1 Q-15 9 -12.5 15 Q0 18 12.5 15 Q15 9 8 -1Z" fill="#d0283c" stroke="#7a0f1e" stroke-width="1"/>` +
      `<path d="M-12.5 15 Q0 18 12.5 15" stroke="#fff" stroke-width="2" fill="none" stroke-dasharray="1.2 1.6"/>` +
      `<path class="e-body" d="M-2 9.6 L2 9.6 L0 12.5Z"/><circle class="e-body" r="10"/>` +
      `<ellipse cx="-4" cy="-5" rx="3" ry="2" fill="rgba(255,255,255,.5)" transform="rotate(-30 -4 -5)"/>` +
      `<path d="M-7 5.5 Q0 9 7 5.5" stroke="#ffd23f" stroke-width="1.6" fill="none"/>` +
      `<g class="e-eyes"><circle cx="-3.6" cy="-1" r="3" fill="#fff"/><circle cx="3.6" cy="-1" r="3" fill="#fff"/>` +
      `<g class="e-pup"><circle cx="-3.6" cy="-1" r="1.6" fill="#111"/><circle cx="3.6" cy="-1" r="1.6" fill="#111"/></g></g>` +
      `<path d="M-6.8 -5.4 l4.2 1.4 M6.8 -5.4 l-4.2 1.4" stroke="#222" stroke-width="1.3" stroke-linecap="round"/>` +
      `<path d="M-3 3.6 q3 2.2 6 0" stroke="#222" stroke-width="1.3" fill="none" stroke-linecap="round"/>` +
      `<path d="M-9 -7.5 L-10 -17 L-5.5 -12 L-2.5 -19.5 L0 -13 L2.5 -19.5 L5.5 -12 L10 -17 L9 -7.5Z" fill="#ffd23f" stroke="#a36b00" stroke-width="1"/>` +
      `<rect x="-9" y="-9.5" width="18" height="2.6" rx="1" fill="#ffb800" stroke="#a36b00" stroke-width=".6"/>` +
      `<circle cx="0" cy="-11.5" r="1.6" fill="#ff4d6d"/><circle cx="-5" cy="-10.6" r="1" fill="#3e9bff"/><circle cx="5" cy="-10.6" r="1" fill="#4cd964"/>` +
      `<circle cx="-10" cy="-17.6" r=".9" fill="#fff"/><circle cx="10" cy="-17.6" r=".9" fill="#fff"/><circle cx="-2.5" cy="-20" r=".9" fill="#fff"/><circle cx="2.5" cy="-20" r=".9" fill="#fff"/>` +
      `<path d="M11.5 10 L14.5 -6" stroke="#a36b00" stroke-width="1.4" stroke-linecap="round"/><circle cx="14.8" cy="-7.4" r="2" fill="#ffd23f" stroke="#a36b00" stroke-width=".7"/>`;
    if (glasses) s += `<g><rect x="-7.5" y="-4" width="6.5" height="4.5" rx="1.5" fill="#111"/><rect x="1" y="-4" width="6.5" height="4.5" rx="1.5" fill="#111"/><path d="M-1 -2h2" stroke="#111" stroke-width="1.2"/></g>`;
    return s + '</g>';
  }

  // Zeppelin: disegnato verso destra (+x), MapView lo ruota lungo il percorso
  function zepInner(skins) {
    skins = skins || [];
    const glasses = skins.indexOf('occhiali') >= 0;
    let s = `<ellipse cx="0" cy="15" rx="18" ry="3.5" fill="rgba(0,0,0,.22)"/><g class="z-rot">` +
      `<path d="M-15 -5 L-26 -13 L-23 -2Z M-15 5 L-26 13 L-23 2Z" fill="#ff5a5a" stroke="#8c1f2a" stroke-width="1.2" stroke-linejoin="round"/>` +
      `<path d="M-17 0 L-27 0" stroke="#8c1f2a" stroke-width="3" stroke-linecap="round"/>` +
      `<rect x="-6" y="8" width="11" height="4.5" rx="2" fill="#6b4a2a" stroke="#3d2a14" stroke-width="1"/>` +
      `<ellipse class="z-body" rx="21" ry="10" fill="#7f9cc9" stroke="rgba(0,0,0,.35)" stroke-width="1.5"/>` +
      `<path d="M-9 -9.4 Q-11.5 0 -9 9.4 M-2 -9.9 Q-4.5 0 -2 9.9" stroke="#ffd23f" stroke-width="2.6" fill="none"/>` +
      `<ellipse cx="3" cy="-5.2" rx="11" ry="2.2" fill="rgba(255,255,255,.45)"/>` +
      `<g><circle cx="9" cy="-1.5" r="3.2" fill="#fff"/><circle cx="15.5" cy="-1.5" r="2.8" fill="#fff"/>` +
      `<circle cx="10" cy="-1.3" r="1.6" fill="#111"/><circle cx="16.3" cy="-1.3" r="1.4" fill="#111"/></g>` +
      `<path d="M10 4 q3.2 2.4 6.4 0" stroke="#222" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
    if (glasses) s += `<rect x="5.5" y="-4.5" width="7" height="4.5" rx="1.5" fill="#111"/><rect x="13" y="-4.5" width="5.5" height="4.5" rx="1.5" fill="#111"/>`;
    return s + '</g>';
  }

  /* ---------- decorazioni per tema ---------- */
  function deco(theme, x, y, k, v) {
    const t = `transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(2)})"`;
    switch (theme) {
      case 't-prato':
        if (v < 0.45) return `<g ${t}><ellipse cy="9" rx="10" ry="3.5" fill="rgba(0,0,0,.18)"/><rect x="-2" y="0" width="4" height="9" fill="#7a4a22"/><circle cy="-4" r="10" fill="#2f8a2a"/><circle cx="-4" cy="-7" r="5" fill="#45a83a"/></g>`;
        if (v < 0.75) return `<g ${t}><circle cx="-4" r="5" fill="#3d9a34"/><circle cx="3" cy="-1" r="6" fill="#47ad3c"/><circle cx="2" cy="-3" r="1.5" fill="#ff6b9a"/><circle cx="-5" cy="-2" r="1.5" fill="#fff"/></g>`;
        return `<g ${t}><circle r="2.2" fill="#ffd23f"/>${[0, 72, 144, 216, 288].map(a => `<circle cx="${(Math.cos(a / 57.3) * 3.6).toFixed(1)}" cy="${(Math.sin(a / 57.3) * 3.6).toFixed(1)}" r="2" fill="#fff"/>`).join('')}</g>`;
      case 't-deserto':
        if (v < 0.5) return `<g ${t}><ellipse cy="10" rx="8" ry="3" fill="rgba(0,0,0,.15)"/><rect x="-3" y="-12" width="6" height="22" rx="3" fill="#3f9a4a"/><path d="M-3 0h-4v-7" stroke="#3f9a4a" stroke-width="4.5" fill="none" stroke-linecap="round"/><path d="M3 -3h4v-7" stroke="#3f9a4a" stroke-width="4.5" fill="none" stroke-linecap="round"/></g>`;
        if (v < 0.8) return `<g ${t}><ellipse rx="9" ry="5" fill="#c99a5b"/><ellipse cx="-2" cy="-1.5" rx="5" ry="2.5" fill="#dcb47a"/></g>`;
        return `<g ${t}><path d="M-14 6 Q0 -8 14 6Z" fill="#e2b553"/></g>`;
      case 't-neve':
        if (v < 0.55) return `<g ${t}><ellipse cy="12" rx="9" ry="3" fill="rgba(60,90,130,.18)"/><rect x="-2" y="6" width="4" height="6" fill="#6b4a2a"/><path d="M0 -16 L10 0 L5 0 L12 8 L-12 8 L-5 0 L-10 0Z" fill="#2c7a57"/><path d="M0 -16 L4 -9 L-4 -9Z" fill="#fff"/></g>`;
        if (v < 0.8) return `<g ${t}><circle cy="5" r="7" fill="#fff" stroke="#c6d8ea"/><circle cy="-5" r="5" fill="#fff" stroke="#c6d8ea"/><circle cx="-1.8" cy="-6" r=".9" fill="#222"/><circle cx="1.8" cy="-6" r=".9" fill="#222"/><path d="M0 -4.5 l4 1 -4 1Z" fill="#ff8c1a"/></g>`;
        return `<g ${t}><ellipse rx="9" ry="4" fill="#cfe3f6"/></g>`;
      case 't-spiaggia':
        if (v < 0.45) return `<g ${t}><ellipse cx="3" cy="12" rx="9" ry="3" fill="rgba(0,0,0,.15)"/><path d="M0 12 Q-2 0 3 -10" stroke="#9a6431" stroke-width="3.5" fill="none"/><path d="M3 -10 q-10 -4 -14 4 M3 -10 q10 -4 14 4 M3 -10 q-4 -8 -12 -6 M3 -10 q6 -8 12 -5" stroke="#2f9a3a" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
        if (v < 0.75) return `<g ${t}><path d="M-6 3 Q0 -9 6 3Z" fill="#ff9fb3" stroke="#d96a83"/><path d="M0 3 L0 -5 M-3 3 L-1.5 -4 M3 3 L1.5 -4" stroke="#d96a83" stroke-width=".8"/></g>`;
        return `<g ${t}><path d="M0 -6 l1.8 4 4.3.6 -3.1 3 .7 4.3 -3.7-2 -3.8 2 .7-4.3 -3-3 4.2-.6z" fill="#ff8c5a"/></g>`;
      case 't-spazio':
        if (v < 0.5) return `<g ${t}><circle r="1.4" fill="#fff"/></g>`;
        if (v < 0.75) return `<g ${t}><path d="M0 -4 L1 -1 L4 0 L1 1 L0 4 L-1 1 L-4 0 L-1 -1Z" fill="#ffe98a"/></g>`;
        if (v < 0.9) return `<g ${t}><circle r="9" fill="#ff8c5a"/><circle cx="-3" cy="-2" r="2" fill="#e0663a"/><ellipse rx="15" ry="3.5" fill="none" stroke="#ffd23f" stroke-width="2" transform="rotate(-20)"/></g>`;
        return `<g ${t}><circle r="6" fill="#3a2f78"/><circle cx="1" cy="1" r="2.5" fill="#2a1f5c"/></g>`;
      case 't-nuvole':
        // nuvolette, isole volanti, mongolfiere e stelline
        if (v < 0.35) return `<g ${t}><circle cx="-7" cy="2" r="6" fill="#fff"/><circle cx="0" cy="-2" r="8" fill="#fff"/><circle cx="8" cy="2" r="6" fill="#fff"/><rect x="-13" y="2" width="27" height="6" rx="3" fill="#fff"/><ellipse cy="8" rx="13" ry="2" fill="rgba(80,140,200,.25)"/></g>`;
        if (v < 0.65) return `<g ${t}><path d="M-12 0 L12 0 L4 13 L-1 17 L-5 11Z" fill="#a8774a" stroke="#6b4a2a" stroke-width="1"/><ellipse cy="0" rx="13" ry="4" fill="#5cb83d" stroke="#3d8a2a" stroke-width="1"/><rect x="2" y="-9" width="2" height="8" fill="#7a4a22"/><circle cx="3" cy="-10" r="4.5" fill="#2f8a2a"/><circle cx="-5" cy="-2" r="1.4" fill="#ff6b9a"/></g>`;
        if (v < 0.9) return `<g ${t}><path d="M0 -16 C10 -16 11 -4 3 3 L-3 3 C-11 -4 -10 -16 0 -16Z" fill="#ff5a5a"/><path d="M0 -16 C4 -16 5 -4 1.5 3 L-1.5 3 C-5 -4 -4 -16 0 -16Z" fill="#ffd23f"/><path d="M-3 3 L-2.5 7 M3 3 L2.5 7" stroke="#6b4a2a" stroke-width=".8"/><rect x="-3" y="7" width="6" height="4" rx="1" fill="#a8692e" stroke="#6b4a2a" stroke-width=".8"/></g>`;
        return `<g ${t}><path d="M0 -5 L1.3 -1.3 L5 0 L1.3 1.3 L0 5 L-1.3 1.3 L-5 0 L-1.3 -1.3Z" fill="#fff8b0"/></g>`;
      case 't-vulcano':
        if (v < 0.4) return `<g ${t}><path d="M-9 6 L-4 -5 L3 -6 L9 6Z" fill="#3d2a25" stroke="#2a1b17"/></g>`;
        if (v < 0.75) return `<g ${t}><ellipse rx="10" ry="5" fill="#ff6a1f" opacity=".85"/><ellipse rx="6" ry="2.6" fill="#ffd23f" opacity=".9"/></g>`;
        return `<g ${t}><path d="M-14 8 L-4 -10 L4 -10 L14 8Z" fill="#4a2e28"/><path d="M-4 -10 L-1 -4 L2 -8 L4 -10Z" fill="#ff6a1f"/></g>`;
    }
    return '';
  }

  // castello da difendere (fine percorso) e grotta dei mostri (inizio)
  // gold = castello d'oro del finale (Mondo 7), con le stelline
  function castle(x, y, gold) {
    const wall = gold ? '#ffd23f' : '#c9cfdb', edge = gold ? '#a36b00' : '#69718a';
    return `<g transform="translate(${x} ${y})"><ellipse cy="18" rx="26" ry="6" fill="rgba(0,0,0,.25)"/>` +
      `<rect x="-22" y="-14" width="44" height="32" fill="${wall}" stroke="${edge}" stroke-width="2"/>` +
      `<path d="M-22 -14v-6h7v6h7v-6h6v6h4v-6h7v6h7v-6h6v6" fill="${wall}" stroke="${edge}" stroke-width="2"/>` +
      (gold ? `<path d="M-15 -2h6M9 -2h6M-15 6h6M9 6h6" stroke="#fff3b0" stroke-width="2"/><circle cx="-12" cy="-26" r="1.6" fill="#fff"/><circle cx="16" cy="-14" r="1.2" fill="#fff"/>` : '') +
      `<path d="M-8 18v-14a8 8 0 0 1 16 0v14z" fill="${gold ? '#7a3a9c' : '#5a3a20'}"/><line x1="0" y1="-20" x2="0" y2="-38" stroke="#5a3a20" stroke-width="2"/><path d="M0 -38 l14 4 -14 4z" fill="${gold ? '#ff5fb0' : '#ff8c1a'}"/></g>`;
  }
  function cave(x, y) {
    return `<g transform="translate(${x} ${y})"><ellipse rx="26" ry="22" fill="#4a4f5c"/><ellipse rx="18" ry="15" cy="3" fill="#15171d"/>` +
      `<g class="cave-eyes"><circle cx="-6" cy="2" r="2" fill="#ffd23f"/><circle cx="-1" cy="2" r="2" fill="#ffd23f"/><circle cx="6" cy="6" r="1.6" fill="#7dff9a"/><circle cx="10" cy="6" r="1.6" fill="#7dff9a"/></g></g>`;
  }

  /* ---------- disegni delle frazioni ---------- */
  const CHOCO = { 6: [2, 3], 8: [2, 4], 9: [3, 3], 10: [2, 5], 12: [3, 4] };
  function pic(p) {
    const { shape, parts, shaded } = p;
    if (shape === 'pizza') {
      let s = '<svg class="pic" viewBox="-52 -52 104 104"><circle r="49" fill="#d9a35b"/><circle r="44" fill="#f4ead2"/>';
      for (let i = 0; i < parts; i++) {
        const a0 = -Math.PI / 2 + i * 2 * Math.PI / parts, a1 = a0 + 2 * Math.PI / parts;
        const x0 = 44 * Math.cos(a0), y0 = 44 * Math.sin(a0), x1 = 44 * Math.cos(a1), y1 = 44 * Math.sin(a1);
        const large = parts === 1 ? 1 : 0;
        if (i < shaded) {
          s += `<path d="M0 0 L${x0.toFixed(2)} ${y0.toFixed(2)} A44 44 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}Z" fill="#ffb22e"/>`;
          const am = (a0 + a1) / 2;
          s += `<circle cx="${(26 * Math.cos(am)).toFixed(1)}" cy="${(26 * Math.sin(am)).toFixed(1)}" r="5" fill="#d8352a"/>`;
        }
      }
      for (let i = 0; i < parts; i++) {
        const a = -Math.PI / 2 + i * 2 * Math.PI / parts;
        s += `<line x1="0" y1="0" x2="${(49 * Math.cos(a)).toFixed(2)}" y2="${(49 * Math.sin(a)).toFixed(2)}" stroke="#7a4a1a" stroke-width="2.5"/>`;
      }
      return s + '<circle r="49" fill="none" stroke="#7a4a1a" stroke-width="2.5"/></svg>';
    }
    if (shape === 'bar') {
      const W = 200, H = 60, w = W / parts;
      let s = `<svg class="pic bar" viewBox="-2 -2 ${W + 4} ${H + 4}">`;
      for (let i = 0; i < parts; i++) s += `<rect x="${(i * w).toFixed(2)}" y="0" width="${w.toFixed(2)}" height="${H}" fill="${i < shaded ? '#3e9bff' : '#f4ead2'}" stroke="#1b3a6b" stroke-width="3"/>`;
      return s + '</svg>';
    }
    const [r, c] = CHOCO[parts] || [1, parts];
    const cw = 100 / Math.max(r, c);
    const W = c * cw, H = r * cw;
    let s = `<svg class="pic" viewBox="-4 -4 ${W + 8} ${H + 8}">`;
    let k = 0;
    for (let i = 0; i < r; i++) for (let j = 0; j < c; j++, k++) {
      s += `<rect x="${(j * cw).toFixed(1)}" y="${(i * cw).toFixed(1)}" width="${cw.toFixed(1)}" height="${cw.toFixed(1)}" rx="3" fill="${k < shaded ? '#7b4321' : '#f4ead2'}" stroke="#3d1f0e" stroke-width="2.5"/>`;
      // quadratino interno: con tavolette strette (es. 13 pezzi in fila) il bordo si riduce, mai misure negative
      const pad = Math.min(5, cw / 5);
      if (k < shaded) s += `<rect x="${(j * cw + pad).toFixed(1)}" y="${(i * cw + pad).toFixed(1)}" width="${(cw - 2 * pad).toFixed(1)}" height="${(cw - 2 * pad).toFixed(1)}" rx="2" fill="#9a5a30"/>`;
    }
    return s + '</svg>';
  }
  function frac(n, d) { return `<span class="frac"><span class="nu">${n}</span><span class="de">${d}</span></span>`; }

  /* ---------- medaglie, logo ---------- */
  const MEDAL_COL = { 1: ['#e09a5a', '#8a4f1e'], 2: ['#dfe6f0', '#7d8aa0'], 3: ['#ffd23f', '#a36b00'] };
  function medal(level) {
    const [c, d] = MEDAL_COL[level] || ['#556', '#334'];
    return `<svg viewBox="0 0 40 48"><path d="M10 0h8l4 16h-8zM30 0h-8l-4 16h8z" fill="#3e9bff"/><path d="M18 0h4l-2 14z" fill="#ff4d6d"/><circle cx="20" cy="30" r="15" fill="${c}" stroke="${d}" stroke-width="2.5"/><path d="M20 21l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3-5.8 3 1.1-6.5-4.7-4.6 6.5-.9z" fill="${d}" opacity=".8"/></svg>`;
  }
  // il Re diventato amico: niente sopracciglia arrabbiate, un cerotto sulla corona, sorriso
  function friendInner() {
    return megaInner([])
      .replace('<path d="M-6.8 -5.4 l4.2 1.4 M6.8 -5.4 l-4.2 1.4" stroke="#222" stroke-width="1.3" stroke-linecap="round"/>', '<path d="M-6 -5.8 q2 -1.6 4 0 M2 -5.8 q2 -1.6 4 0" stroke="#222" stroke-width="1.1" fill="none" stroke-linecap="round"/>')
      .replace('<path d="M-3 3.6 q3 2.2 6 0"', '<path d="M-3.4 3.2 q3.4 3.4 6.8 0"')
      .replace(/<\/g>$/, '<g transform="rotate(-18 -4 -14)"><rect x="-9" y="-15.2" width="9" height="3.2" rx="1.2" fill="#fff6e8" stroke="#d9b99b" stroke-width=".5"/><circle cx="-6.5" cy="-13.6" r=".4" fill="#d9b99b"/><circle cx="-2.5" cy="-13.6" r=".4" fill="#d9b99b"/></g></g>');
  }
  const FLAG_COL = ['#4cd964', '#e2b553', '#cfe3f6', '#4cc3e0', '#6b5bb5', '#ff6a1f', '#ff5fb0'];

  // logo della home: il castello cresce con l'avventura.
  // p = { medals: { "1": 1..3 }, friend: true se il Re è stato battuto, name }
  function logo(p) {
    p = p || {};
    const medals = p.medals || {};
    const balloon = (x, y, c, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 10 q3 5 0 10" stroke="#fff" stroke-width="1" fill="none" opacity=".6"/><circle r="10" fill="${c}" stroke="rgba(0,0,0,.3)" stroke-width="1.5"/><ellipse cx="-4" cy="-5" rx="3" ry="2" fill="rgba(255,255,255,.55)"/><circle cx="-3.5" cy="-1" r="2.8" fill="#fff"/><circle cx="3.5" cy="-1" r="2.8" fill="#fff"/><circle cx="-3" cy="-.5" r="1.4" fill="#111"/><circle cx="4" cy="-.5" r="1.4" fill="#111"/><path d="M-3 4 q3 2.5 6 0" stroke="#222" stroke-width="1.2" fill="none"/></g>`;
    const gold = !!p.friend;
    const wall = gold ? '#ffd23f' : '#c9cfdb', edge = gold ? '#a36b00' : '#69718a';
    // festone di bandierine: una per mondo vinto, dorata con la medaglia d'oro
    const won = Object.keys(medals).map(Number).filter(m => m >= 1 && m <= 7);
    let flags = '';
    if (won.length) {
      flags = `<line x1="92" y1="46" x2="92" y2="26" stroke="#5a3a20" stroke-width="2"/><line x1="168" y1="46" x2="168" y2="26" stroke="#5a3a20" stroke-width="2"/>` +
        `<path d="M92 27 Q130 42 168 27" stroke="#5a3a20" stroke-width="1" fill="none"/>`;
      for (let m = 1; m <= 7; m++) {
        if (!medals[m]) continue;
        // punto sulla curva del festone (Bézier da 92,27 a 168,27 con controllo 130,42)
        const u = (m - 0.5) / 7, x = 92 + 76 * u, y = 27 + 2 * (1 - u) * u * 15;
        const g = medals[m] === 3;
        flags += `<path class="flag-w" d="M${(x - 4).toFixed(1)} ${y.toFixed(1)} L${(x + 4).toFixed(1)} ${y.toFixed(1)} L${x.toFixed(1)} ${(y + 9).toFixed(1)}Z" fill="${g ? '#ffd23f' : FLAG_COL[m - 1]}" stroke="${g ? FLAG_COL[m - 1] : 'rgba(0,0,0,.35)'}" stroke-width="${g ? 1.4 : 0.8}"/>`;
      }
    }
    const name = String(p.name || 'Filippo');
    const bw = Math.min(110, 18 + name.length * 5.4 + 34);
    const friend = gold ? `<g transform="translate(214 126) scale(1.55)"><g class="re-amico mega">${friendInner()}</g></g>` +
      `<g class="re-fumetto"><rect x="${(214 - bw / 2).toFixed(1)}" y="70" width="${bw.toFixed(1)}" height="18" rx="9" fill="#fff" stroke="#a36b00" stroke-width="1.2"/>` +
      `<path d="M210 88 l4 6 4 -6z" fill="#fff" stroke="#a36b00" stroke-width="1.2"/><path d="M210.5 87.4 h7" stroke="#fff" stroke-width="2"/>` +
      `<text x="214" y="82.5" text-anchor="middle" font-family="Lexend, sans-serif" font-weight="800" font-size="9" fill="#7a3a9c">Forza ${esc(name)}!</text></g>` : '';
    return `<svg viewBox="0 0 260 170">
      <ellipse cx="130" cy="160" rx="110" ry="10" fill="rgba(0,0,0,.25)"/>
      <rect x="95" y="58" width="70" height="100" fill="${wall}" stroke="${edge}" stroke-width="3"/>
      <path d="M95 58v-12h12v12h11v-12h12v12h11v-12h12v12h12v-12h-0" fill="${wall}" stroke="${edge}" stroke-width="3"/>
      <path d="M95 46h12v12M118 46h12v12M141 46h12v12" fill="none" stroke="${edge}" stroke-width="3"/>
      ${gold ? '<path d="M100 70h10M150 70h10M100 120h10M150 120h10" stroke="#fff3b0" stroke-width="3"/>' : ''}
      <path d="M112 158v-26a18 18 0 0 1 36 0v26z" fill="${gold ? '#7a3a9c' : '#5a3a20'}"/>
      <rect x="117" y="78" width="26" height="22" rx="3" fill="#1b2440"/>
      <text x="130" y="96" text-anchor="middle" font-family="Bungee, sans-serif" font-size="17" fill="#ffd23f">7×8</text>
      <line x1="130" y1="46" x2="130" y2="14" stroke="#5a3a20" stroke-width="3"/><path d="M130 14l26 7-26 7z" fill="${gold ? '#ff5fb0' : '#ff8c1a'}"/>
      ${flags}
      <g transform="translate(70 135) rotate(-25)"><rect x="0" y="-6" width="34" height="12" rx="3" fill="#3c4658"/><rect x="30" y="-8" width="7" height="16" rx="2" fill="#232a37"/></g>
      <circle cx="68" cy="138" r="14" fill="#3c4658"/><rect x="48" y="146" width="40" height="12" rx="4" fill="#a8692e"/>
      ${balloon(30, 70, '#4cd964', 1.5)}${balloon(215, 42, '#ff4d4d', 1.5)}${gold ? '' : balloon(228, 120, '#3e9bff', 1.2)}${balloon(38, 18, '#a55cff', 1.0)}
      <circle cx="100" cy="112" r="5" fill="#ffd23f"/><circle cx="92" cy="104" r="3" fill="#ffd23f" opacity=".6"/>
      ${friend}
    </svg>`;
  }

  function sadMonsters() {
    return `<svg viewBox="0 0 160 90">${[[40, 50, '#4cd964'], [80, 40, '#ff4d4d'], [120, 52, '#3e9bff']].map(([x, y, c]) =>
      `<g transform="translate(${x} ${y}) scale(2)"><circle r="10" fill="${c}" stroke="rgba(0,0,0,.3)" stroke-width="1.2"/><circle cx="-3.5" cy="-1" r="2.8" fill="#fff"/><circle cx="3.5" cy="-1" r="2.8" fill="#fff"/><circle cx="-3.5" cy="0" r="1.4" fill="#111"/><circle cx="3.5" cy="0" r="1.4" fill="#111"/><path d="M-3 5 q3 -3 6 0" stroke="#222" stroke-width="1.2" fill="none"/><path d="M-4 -12 l-2 -4 M4 -12 l2 -4" stroke="#ffd23f" stroke-width="1.5"/></g>`).join('')}
      <text x="80" y="88" text-anchor="middle" font-family="Bungee, sans-serif" font-size="13" fill="#ffd23f">ih ih ih!</text></svg>`;
  }

  return { ICONS, TESLA_ORB, FLAME_NOZZLE, UNIT_GUN, tower, towerIcon, unitInner, unitIcon, enemyInner, megaInner, giftInner, friendInner, zepInner, deco, castle, cave, pic, frac, medal, logo, sadMonsters };
})();
