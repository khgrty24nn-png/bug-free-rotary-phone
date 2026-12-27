// All drawings that are not photos or maps: icons, snow types, the animals in ski helmets, badges, the logo.
// Everything here is a string of SVG built from fixed shapes; text typed by people never goes through it.
import { DB, COLORS } from './data.js';

const svg = (body, { box = '0 0 24 24', cls = 'i', extra = '' } = {}) => `<svg class="${cls}" viewBox="${box}" aria-hidden="true" ${extra}>${body}</svg>`;
const c = (x, y, r, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" ${more}/>`;
const p = (d, more = '') => `<path d="${d}" ${more}/>`;
const solid = 'fill="currentColor" stroke="none"';

const ICONS = {
  map: p('M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20'),
  album: p('M5 18V5.5A1.5 1.5 0 0 1 6.5 4H19v16H7a2 2 0 0 1 0-4h12') + p('M9 7.5h6v4.5H9z', solid),
  ski: c(16.3, 4.8, 2.1, solid) + p('M14.2 8.2 9.8 11.6l4.3 2.7-1.6 4.3M10.4 8.7l-4.7.6M3.5 16.3l15 5.2'),
  crew: c(8.5, 8.5, 3.6) + c(16.8, 9.6, 2.7) + p('M2.5 20c0-3.7 2.6-6 6-6s6 2.3 6 6M16.7 14.2c2.9 0 4.9 2 4.9 5.3'),
  quests: c(12, 15.2, 5.3) + p('M9 10.6 5.3 3.5h4.2L12 8.7l2.5-5.2h4.2L15 10.6'),
  tune: p('M4 7h8.5M18.5 7H20M4 17h1.5M11.5 17H20') + c(15.5, 7, 2.6) + c(8.5, 17, 2.6),
  locate: c(12, 12, 6.5) + c(12, 12, 2, solid) + p('M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3'),
  cube: p('M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4zM12 12l8-4.6M12 12v9.2M12 12 4 7.4'),
  flat: p('M12 5.5 21.5 12 12 18.5 2.5 12z'),
  flake: p('M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.7 4.4 12 6.7l2.3-2.3M9.7 19.6l2.3-2.3 2.3 2.3M4 11.2l3.1-.8-.8-3.1M20 12.8l-3.1.8.8 3.1M20 11.2l-3.1-.8.8-3.1M4 12.8l3.1.8-.8 3.1'),
  check: p('M4.5 12.5 10 18 20 6.5'), x: p('M6 6l12 12M18 6 6 18'), back: p('M14.5 5 7.5 12l7 7'), next: p('M9.5 5l7 7-7 7'), open: p('M5 9.5l7 7 7-7'),
  plus: p('M12 5v14M5 12h14'), minus: p('M5 12h14'),
  edit: p('M4 20l1-4.6L16.2 4.2l3.6 3.6L8.6 19z'), trash: p('M5 7h14M9.5 7V4.5h5V7M7 7l.9 13h8.2L17 7M10.5 11v5.5M13.5 11v5.5'),
  clock: c(12, 12, 8.7) + p('M12 7v5l3.3 2'), length: p('M3 12h18M3 8v8M21 8v8M9 10.3v3.4M15 10.3v3.4'), down: p('M12 3v13M6.5 10.8 12 16.3l5.5-5.5M5 21h14'),
  angle: p('M3.5 19.5h17M3.5 19.5 17 6M11 19.5a7.5 7.5 0 0 0-2.2-5.3'), cup: p('M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10.3h1.3a2.4 2.4 0 0 1 0 4.8H16M8.5 3c-1 1.2 1 1.9 0 3.1M12.5 3c-1 1.2 1 1.9 0 3.1'),
  search: c(10.5, 10.5, 6.5) + p('M15.5 15.5 21 21'), camera: p('M4 8h3.5L9 5.5h6L16.5 8H20v11H4z') + c(12, 13.2, 3.3),
  share: p('M12 15V3.5M7.7 7.5 12 3.2l4.3 4.3M8 10.5H5.5v10h13v-10H16'), qr: p('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5H14zM20 14v6h-3.5M14 20h.01'),
  lock: p('M6 11h12v9.5H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3'), stop: p('M7 7h10v10H7z', solid), rec: c(12, 12, 6, solid), play: p('M8 5.5v13l10.5-6.5z', solid),
  phone: p('M6.2 3.5h2.9l1.6 4.4-2 1.6a11.5 11.5 0 0 0 5.8 5.8l1.6-2 4.4 1.6v2.9a2.2 2.2 0 0 1-2.2 2.2C10.9 20 4 13.1 4 5.7a2.2 2.2 0 0 1 2.2-2.2z'),
  sound: p('M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9a4.2 4.2 0 0 1 0 6M18.2 6.5a8 8 0 0 1 0 11'), voice: p('M4.5 4.5h15v11h-8L7 19.5v-4H4.5zM8.5 8.5h7M8.5 11.5h4.5'),
  globe: c(12, 12, 8.7) + p('M3.3 12h17.4M12 3.3c2.6 2.5 3.7 5.3 3.7 8.7s-1.1 6.2-3.7 8.7c-2.6-2.5-3.7-5.3-3.7-8.7s1.1-6.2 3.7-8.7'),
  save: p('M12 4v11M7.2 10.5 12 15.3l4.8-4.8M5 20h14'), load: p('M12 15.5V4.5M7.2 9 12 4.2 16.8 9M5 20h14'), info: c(12, 12, 8.7) + p('M12 11v5.5') + c(12, 7.8, 1.2, solid),
  pin: p('M12 21.2S5.5 15.2 5.5 10a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11.2-6.5 11.2z') + c(12, 10, 2.2), swap: p('M4 8.5h15l-4-4M20 15.5H5l4 4'), flag: p('M6 21V4M6 4.5h11.5l-2.7 4 2.7 4H6'),
  up: p('M12 20V6M6 11.5 12 5.5l6 6'), copy: p('M8.5 8.5h11v11h-11zM5 15.5H4.5v-11h11V5'), home: p('M5 5h14v14H5zM12 8.5v7M8.5 12h7'), lift: p('M3 7.5 21 3.5M12 5.5v5M7.5 10.5h9M8.5 10.5v5.5h7M6.5 19h11'),
};
export const icon = (name, cls = 'i') => svg(ICONS[name] ?? '', { cls, extra: 'fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"' });

// ---------------------------------------------------------------- snow
const INK = '#15202B', W = '#fff';
const S = `fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"`;
export const SNOW = {
  powder: ['#DDF1FF', `<g ${S}>${p('M20 7v26M8.7 13.5l22.6 13M31.3 13.5l-22.6 13M16.5 9.5 20 13l3.5-3.5M16.5 30.5 20 27l3.5 3.5M9 18.8l4.7-1.3-1.2-4.6M31 21.2l-4.7 1.3 1.2 4.6M31 18.8l-4.7-1.3 1.2-4.6M9 21.2l4.7 1.3-1.2 4.6')}</g>`],
  groomed: ['#FFFFFF', p('M7 29 15 10h18l-8 19z', `fill="#CFE2F2" ${S.replace('fill="none"', '')}`) + `<g ${S}>${p('M12.3 27.5 19.5 11M17.5 27.5 24.7 11M22.7 27.5 29.9 11')}</g>`],
  hard: ['#D9E3EC', p('M10 14.5 20 9l10 5.5v11L20 31l-10-5.5z', `fill="#fff" ${S.replace('fill="none"', '')}`) + `<g ${S}>${p('M10 14.5 20 20l10-5.5M20 20v11')}</g>`],
  ice: ['#BFEFFF', p('M7 28.5h26M12 28.5c.5-3 1-4 3.5-4.5l1-10h5l1.5 7.5 6 2c2 .7 2.5 2.5 2.5 5', `fill="#fff" ${S.replace('fill="none"', '')}`) + `<g ${S}>${p('M7.5 32.5h20c3 0 4.5-1 5-2.5M12.5 28.5v4M27 28.5v4')}</g>`],
  slush: ['#CFE3EA', `<g ${S.replace('fill="none"', 'fill="#8CC4E8"')}>${p('M14 9.5c3 4 4.5 6.3 4.5 8.6a4.5 4.5 0 0 1-9 0c0-2.3 1.5-4.6 4.5-8.6zM27 13.5c3 4 4.5 6.3 4.5 8.6a4.5 4.5 0 0 1-9 0c0-2.3 1.5-4.6 4.5-8.6z')}</g><g ${S}>${p('M8 31c2.5-2 4.5-2 7 0s4.5 2 7 0 4.5-2 7 0')}</g>`],
  bumps: ['#EAF0F6', `<g ${S.replace('fill="none"', 'fill="#fff"')}>${p('M5.5 28a7 7 0 0 1 13 0zM21.5 28a7 7 0 0 1 13 0zM13.5 19.5a6.5 6.5 0 0 1 13 0')}</g><g ${S}>${p('M5.5 32h29')}</g>`],
  patchy: ['#E7E3D4', `<g ${S.replace('fill="none"', 'fill="#A99F8D"')}>${p('M7 29c0-4 2.5-7 6-7s6 3 6 7zM19 29c.3-2.8 2.3-5 5-5s4.7 2.2 5 5z')}</g><g ${S.replace(INK, '#3E8A4F')}>${p('M22 18c0-4 1-6.5 3-8.5M26 18c.2-3 1.5-5 4-6M18.5 18c0-2.6-1-4.5-2.7-6')}</g><g ${S}>${p('M5.5 32.5h29')}</g>`],
  closed: ['#FFDAD6', c(20, 20, 12, `fill="#E0242B" stroke="${INK}" stroke-width="2.6"`) + p('M13.5 20h13', 'stroke="#fff" stroke-width="4.5" stroke-linecap="round"')],
};
export const snowIcon = (s, cls = 'snow') => SNOW[s] ? svg(`<circle cx="20" cy="20" r="20" fill="${SNOW[s][0]}"/>` + SNOW[s][1], { box: '0 0 40 40', cls }) : '';

// ---------------------------------------------------------------- the crew
export const HELMETS = ['#FFCE1F', '#FF7A59', '#D6338A', '#7A4FD0', '#2AA7E0', '#12A594', '#8BC53F', '#F0F4F8'];
const L = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const eye = (x, y, r = 3.6) => c(x, y, r, `fill="${INK}"`) + c(x + r * .3, y - r * .35, r * .36, 'fill="#fff"');
const pair = (d, more) => p(d, more) + `<g transform="matrix(-1 0 0 1 100 0)">${p(d, more)}</g>`;
const mirror = s => s + `<g transform="matrix(-1 0 0 1 100 0)">${s}</g>`;
const smile = (y, w = 6) => p(`M${50 - w} ${y}q${w / 2} ${w * .7} ${w} 0q${w / 2} ${w * .7} ${w} 0`, `fill="none" ${L}`);
const nose = (y, w = 5.5, col = INK) => p(`M${50 - w} ${y}q${w} -3.5 ${2 * w} 0q-1 ${w} -${w} ${w}q-${w - 1} 0 -${w} -${w}z`, `fill="${col}"`);

// back: drawn behind the helmet (ears, horns); face: the head with its markings.
const ANIMALS = {
  fox: { back: pair('M22 44 19 12 43 27z', `fill="#F0843A" ${L}`) + pair('M25 33 23.5 19 34 27z', 'fill="#3B2A2A"'),
    face: p('M50 93C33 93 17 79 17 58c0-16 14-27 33-27s33 11 33 27c0 21-16 35-33 35z', `fill="#F0843A" ${L}`) + pair('M18.6 62C28 60 40 68 49 91c-15-.5-28-11-30.4-29z', 'fill="#FFF6EC"') + mirror(eye(35, 61)) + nose(76) + smile(83, 5) },
  bear: { back: mirror(c(23, 27, 11, `fill="#8A5A3B" ${L}`) + c(23, 27, 5, 'fill="#D9A882"')),
    face: c(50, 60, 33, `fill="#8A5A3B" ${L}`) + `<ellipse cx="50" cy="77" rx="16" ry="12.5" fill="#E3BE98"/>` + mirror(eye(35, 62)) + nose(70, 6.5) + smile(80, 5) },
  marmot: { back: mirror(c(21, 40, 7.5, `fill="#A9743F" ${L}`)),
    face: p('M50 93c-19 0-33-13-33-32 0-18 14-30 33-30s33 12 33 30c0 19-14 32-33 32z', `fill="#C08B52" ${L}`) + `<ellipse cx="50" cy="75" rx="19" ry="14" fill="#F2D9B4"/>` + mirror(eye(34, 60)) + nose(69, 5.5, '#5A3A2A') + p('M45 80h10v8a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2zM50 80v9', `fill="#fff" stroke="${INK}" stroke-width="2.2"`) + mirror(p('M50 76q-5 5-10 2', `fill="none" ${L}`)) },
  wolf: { back: pair('M23 43 17 13 41 28z', `fill="#7F8D9C" ${L}`) + pair('M25 33 22.5 21 33 28z', 'fill="#C9D2DB"'),
    face: p('M50 93C34 93 16 80 16 59c0-17 15-28 34-28s34 11 34 28c0 21-18 34-34 34z', `fill="#8C9AA8" ${L}`) + pair('M18 65c10-3 17-2 22 4 3 4 6 14 10 22.5-15 0-29-10-32-26.5z', 'fill="#F3F6F9"') + p('M50 58c-7 6-9 15-7 23h14c2-8 0-17-7-23z', 'fill="#F3F6F9"') + mirror(eye(34, 61)) + nose(73, 6) + smile(82, 5) },
  lynx: { back: pair('M22 43 20 14 41 28z', `fill="#D7A05F" ${L}`) + pair('M20 14 16 3', `fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"`),
    face: p('M50 91C34 91 17 79 17 59c0-17 14-28 33-28s33 11 33 28c0 20-17 32-33 32z', `fill="#DDAA6C" ${L}`) + pair('M18 66 10 82 27 80 30 92 42 88', `fill="#FFF3DF" ${L}`) + `<ellipse cx="50" cy="76" rx="15" ry="11" fill="#FFF3DF"/>` + mirror(c(27, 70, 2.2, 'fill="#8A5A2F"') + c(24, 60, 2, 'fill="#8A5A2F"')) + mirror(eye(36, 62)) + nose(71, 5, '#B4574E') + smile(79, 5) },
  owl: { back: pair('M25 40 18 14 42 26z', `fill="#8B6B4E" ${L}`),
    face: p('M50 93c-20 0-33-14-33-33 0-18 14-29 33-29s33 11 33 29c0 19-13 33-33 33z', `fill="#9C7A5A" ${L}`) + mirror(c(35.5, 62, 14.5, 'fill="#F6E7CF"') + c(35.5, 62, 8, `fill="#FFC22E" stroke="${INK}" stroke-width="2.5"`) + c(36, 62, 3.8, `fill="${INK}"`) + c(37.2, 60.6, 1.3, 'fill="#fff"')) + p('M50 66l6 6.5-6 9-6-9z', `fill="#F08A24" ${L}`) + mirror(p('M36 85q4 3 8 0', 'fill="none" stroke="#6E5239" stroke-width="2.5" stroke-linecap="round"')) },
  deer: { back: mirror(p('M32 26C27 18 27 11 28 3M28.5 14C23 13 19 10 17 5M30 21C24 21 18 19 14 14', `fill="none" stroke="#7A5230" stroke-width="5" stroke-linecap="round"`)) + pair('M22 47C10 46 5 38 5 32c8-1 16 2 21 9z', `fill="#B5774A" ${L}`),
    face: p('M50 94c-12 0-17-9-20-18-4-5-11-9-11-20 0-15 13-25 31-25s31 10 31 25c0 11-7 15-11 20-3 9-8 18-20 18z', `fill="#B5774A" ${L}`) + `<ellipse cx="50" cy="81" rx="13.5" ry="10.5" fill="#F3DFC6"/>` + mirror(eye(33, 61)) + nose(76, 7) + smile(86, 4) + mirror(c(41, 51, 1.8, 'fill="#F3DFC6"')) },
  ibex: { back: mirror(p('M40 24C38 8 27 1 13 5c8 3 13 9 14 21z', `fill="#A58A68" ${L}`) + p('M36.5 13 28 16M31 7.5l-6 5.5M38.5 19.5 29 21.5', `fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"`)) + pair('M21 47C10 48 6 42 5 36c8-2 16 1 20 6z', `fill="#8F7658" ${L}`),
    face: p('M44 88q6 12 12 0z', `fill="#5E4A36" ${L}`) + p('M50 92c-12 0-17-8-20-17-4-5-11-9-11-19 0-15 13-25 31-25s31 10 31 25c0 10-7 14-11 19-3 9-8 17-20 17z', `fill="#A98E6D" ${L}`) + `<ellipse cx="50" cy="79" rx="13.5" ry="10.5" fill="#E9DAC4"/>` + mirror(eye(33, 61)) + nose(74, 6) + smile(83, 4.5) },
  hare: { back: pair('M30 36C18 24 16 6 24-1c9 3 15 17 15 32z', `fill="#F4F7FA" ${L}`) + pair('M30.5 26C25 18 23.5 10 25.5 5.5c4 3 7 11 7.5 20z', 'fill="#F5B8C0"'),
    face: c(50, 61, 32, `fill="#F4F7FA" ${L}`) + mirror(c(29, 74, 5, 'fill="#F9CDD3"')) + mirror(eye(36, 61)) + nose(71, 4.5, '#E77A8B') + p('M45.5 81h9v7.5a1.5 1.5 0 0 1-1.5 1.5h-6a1.5 1.5 0 0 1-1.5-1.5zM50 81v8', `fill="#fff" stroke="${INK}" stroke-width="2.2"`) + mirror(p('M50 77.5q-4 4-8.5 2', `fill="none" ${L}`)) },
  badger: { back: mirror(c(23, 33, 8.5, `fill="#3B4048" ${L}`) + c(23, 32, 3.5, 'fill="#fff"')),
    face: p('M50 93c-19 0-33-13-33-33 0-18 14-29 33-29s33 11 33 29c0 20-14 33-33 33z', `fill="#F7F9FB" ${L}`) + pair('M24.5 42c7-5 14-7 18-6 1 12 0 26-6 40-6-1-13-8-15-18 0-6 1-11 3-16z', 'fill="#2C3138"') + mirror(c(34.5, 61, 3.8, 'fill="#fff"') + c(34.5, 61, 2.4, `fill="${INK}"`)) + nose(76, 6) + smile(84, 5) },
  yeti: { back: pair('M22 40C15 34 13 24 17 17c6 1 13 7 16 14z', `fill="#CFE6F7" ${L}`),
    face: p('M50 95c-6 0-7-3-12-3s-8 1-11-3-7-4-8-10-5-9-4-16 1-13 5-18c6-9 17-14 30-14s24 5 30 14c4 5 4 11 5 18s-3 10-4 16-5 6-8 10-6 3-11 3-6 3-12 3z', `fill="#E4F2FC" ${L}`) + p('M27 60c0-9 8-13 23-13s23 4 23 13c0 14-9 24-23 24s-23-10-23-24z', 'fill="#9CC9EA"') + mirror(eye(39, 60, 4.2)) + p('M36 71c8 4 20 4 28 0-1 8-7 11-14 11s-13-3-14-11z', `fill="#3A2A4A" ${L}`) + p('M41 73l3 5 3-4.5zM53 73.5l3 4.5 3-5z', 'fill="#fff"') },
};
export const animals = Object.keys(ANIMALS).filter(a => a !== 'yeti');
const dim = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

/** An animal in a ski helmet. Unknown animals or colours fall back to a fox in yellow. */
export function avatar(who, cls = 'ava') {
  const a = ANIMALS[who?.animal] ?? ANIMALS.fox, col = /^#[0-9a-f]{6}$/i.test(who?.color ?? '') ? who.color : HELMETS[0];
  const helmet = p('M14.5 50C13 26 29 13 50 13s37 13 35.5 37c-7-5.5-20-8.5-35.5-8.5S21.5 44.5 14.5 50z', `fill="${col}" ${L}`)
    + p('M22 31C28 21 38 17.5 47 17.5', 'fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="4" stroke-linecap="round"')
    + p('M14.8 44.5C24 37 36 34.5 50 34.5s26 2.5 35.2 10', `fill="none" stroke="${dim(col, .62)}" stroke-width="5"`)
    + p('M29 31.5c0-5 3-7.5 8-8 8-.9 18-.9 26 0 5 .5 8 3 8 8 0 6-3 9.5-8.5 9.5-4.5 0-6-4-12.5-4s-8 4-12.5 4C32 41 29 37.5 29 31.5z', `fill="#24384D" ${L}`)
    + p('M35 32c.3-3 2-4.3 5.5-4.6M58 28.5l6 6', 'fill="none" stroke="#FFB23E" stroke-width="3" stroke-linecap="round"');
  return svg(a.back + a.face + helmet, { box: '0 -4 100 102', cls });
}

// ---------------------------------------------------------------- piste discs, stickers, badges, logo
export const disc = (x, cls = '') => `<span class="disc ${x.c} ${cls} ${x.n ? '' : 'plain'}">${String(x.n ?? '').replace(/[^\w.-]/g, '').slice(0, 4)}</span>`;

/** Piste ribbon on its mountain. Coordinates live in data/ribbons.json, the picture in art/p. */
export function scene(x, { photo = true, id = '' } = {}) {
  const r = DB.ribbons[x.id], col = COLORS[x.c] ?? COLORS.blue;
  if (!r) return `<div class="scene own ${x.c}">${svg(p('M2 38 18 12l9 13 6-8 15 21z', 'fill="#fff" opacity=".9"'), { box: '0 0 50 40', cls: 'peak' })}</div>`;
  const rib = photo
    ? `<path d="${r.d}" fill="${col}" stroke="#fff" stroke-width="7" stroke-linejoin="round" paint-order="stroke"/>`
    : `<path d="${r.line}" fill="none" stroke="#B4C3D0" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 15"/>`;
  return `<div class="scene">${photo ? `<img src="art/p/${x.id}.webp" alt="" loading="lazy" decoding="async" width="560" height="420">` : ''}<svg viewBox="0 0 560 420" aria-hidden="true" ${id && `id="${id}"`}>${rib}</svg></div>`;
}

const LANES = 'M3 17C8 17 8 8 13 8s4 6 8 6';
const BADGE_ART = {
  blue: c(12, 12, 8, `fill="${COLORS.blue}" stroke="#fff" stroke-width="2"`), red: c(12, 12, 8, `fill="${COLORS.red}" stroke="#fff" stroke-width="2"`), black: c(12, 12, 8, `fill="${COLORS.black}" stroke="#fff" stroke-width="2"`),
  rainbow: `<g fill="none" stroke-width="3" stroke-linecap="round">${p(LANES, `stroke="${COLORS.blue}" transform="translate(0 -4)"`)}${p(LANES, `stroke="${COLORS.red}"`)}${p(LANES, `stroke="${COLORS.black}" transform="translate(0 4)"`)}</g>`,
};
const BADGE_ICON = {
  ski: 'ski', album: 'album', down: 'down', crew: 'crew', cup: 'cup', flake: 'flake',
  again: p('M19 8.5A8 8 0 1 0 20 13M20 4v5h-5'), compass: c(12, 12, 8.7) + p('M15.8 8.2 13.5 13.5 8.2 15.8l2.3-5.3z', solid), page: p('M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'),
  peak: p('M2.5 19 9 7l3.5 5.5L15 9l6.5 10zM6.8 11.2 9 13l2.2-2'), road: p('M6 20 9.5 4M18 20 14.5 4M12 5v2.5M12 11v2.5M12 17v2.5'), snake: p('M7 3.5c7 0 9 2 9 4.3S7.5 11 7.5 14s3 3.5 9.5 6.5'),
  powder: p('M3 18c3-3 5.5-3 8.5 0s6 3 9.5 0M6 12.5h.01M12 9h.01M18 12.5h.01M9 5h.01M15.5 4.5h.01M12 14h.01'), ice: p('M6 8l6-3.5L18 8v8l-6 3.5L6 16zM6 8l6 3.5L18 8M12 11.5v8'),
  sun: c(12, 12, 4.2) + p('M12 2.5v2.7M12 18.8v2.7M2.5 12h2.7M18.8 12h2.7M5.3 5.3l1.9 1.9M16.8 16.8l1.9 1.9M18.7 5.3l-1.9 1.9M7.2 16.8l-1.9 1.9'), moon: p('M19.5 14.5A8.5 8.5 0 1 1 10 4.2a7 7 0 0 0 9.5 10.3z'),
};
export function badgeIcon(art, text = '') {
  if (BADGE_ART[art]) return svg(BADGE_ART[art], { cls: 'i' });
  const t = { ten: '10', three: '3' }[art] ?? (art === 'letter' ? text : '');
  if (t) return `<b class="num">${t}</b>`;
  const b = BADGE_ICON[art]; return ICONS[b] ? icon(b) : svg(b ?? '', { cls: 'i', extra: 'fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"' });
}

export const logo = (cls = 'logo') => svg(`<g transform="rotate(-6 150 60)" font-family="'Lilita One', sans-serif" font-size="98" text-anchor="middle"><text x="152" y="101" fill="${INK}" stroke="${INK}" stroke-width="22" stroke-linejoin="round">Pista!</text><text x="150" y="93" fill="#FFCE1F" stroke="#fff" stroke-width="16" stroke-linejoin="round" paint-order="stroke">Pista!</text></g>`, { box: '0 0 300 128', cls });
