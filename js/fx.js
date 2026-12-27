// Noise, confetti, a voice, and keeping the screen awake.
import { state } from './store.js';
import { lang } from './i18n.js';

// ---------------------------------------------------------------- sounds, made on the spot
let ac = null;
/** Browsers only allow sound after a touch, so the first touch wakes it up. */
export function wakeSound() {
  try { ac ??= new (globalThis.AudioContext ?? globalThis.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch { /* no sound then */ }
}
function note(f, at, len, { type = 'triangle', gain = .16, to = null } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .05);
}
const TUNES = {
  pop: () => note(260, 0, .13, { type: 'sine', to: 620, gain: .22 }),
  tap: () => note(700, 0, .05, { type: 'sine', gain: .06 }),
  stick: () => { note(190, 0, .1, { type: 'square', gain: .08, to: 90 }); [523, 659, 784, 1047].forEach((f, i) => note(f, .12 + i * .09, .28)); },
  badge: () => { [392, 523, 659, 784].forEach((f, i) => note(f, i * .11, .22)); [784, 988, 1175].forEach(f => note(f, .46, .7, { gain: .1 })); },
  bye: () => note(420, 0, .16, { type: 'sine', to: 170, gain: .14 }),
};
export function play(name) { if (state.prefs.sound === false || !ac || ac.state !== 'running') return; try { TUNES[name]?.(); } catch { /* fine */ } }

export function say(text) {
  if (!state.prefs.voice || !globalThis.speechSynthesis) return;
  try { const u = new SpeechSynthesisUtterance(text); u.lang = lang() === 'it' ? 'it-IT' : 'en-GB'; u.rate = 1.02; speechSynthesis.speak(u); } catch { /* fine */ }
}

// ---------------------------------------------------------------- confetti in piste colours
export function confetti(n = 130) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.getElementById('confetti'), k = Math.min(2, devicePixelRatio || 1), w = cv.width = innerWidth * k, hh = cv.height = innerHeight * k, ctx = cv.getContext('2d');
  const colors = ['#1473E6', '#E0242B', '#16181D', '#FFCE1F', '#FFFFFF', '#FFCE1F'];
  const bits = Array.from({ length: n }, (_, i) => ({ x: w * (.5 + (Math.random() - .5) * .3), y: hh * .42, vx: (Math.random() - .5) * 17 * k, vy: (-Math.random() * 17 - 5) * k, r: Math.random() * 6, s: (5 + Math.random() * 7) * k, c: colors[i % colors.length], v: (Math.random() - .5) * .35 }));
  const t0 = performance.now(); let last = t0;
  (function frame(now) {
    const dt = Math.min(2.5, (now - last) / 16.7); last = now; ctx.clearRect(0, 0, w, hh);
    for (const b of bits) { b.vy += .5 * k * dt; b.vx *= .985 ** dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.v * dt; ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.scale(1, Math.cos(b.r * 2)); ctx.fillStyle = b.c; ctx.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * .66); ctx.restore(); }
    if (now - t0 < 3200) requestAnimationFrame(frame); else ctx.clearRect(0, 0, w, hh);
  })(t0);
}

// ---------------------------------------------------------------- keep the screen on while tracking
let lock = null, want = false;
export let awake = false;
async function grab() {
  if (!want || document.visibilityState !== 'visible' || (lock && !lock.released)) return awake;
  try { lock = await navigator.wakeLock.request('screen'); awake = true; lock.addEventListener('release', () => { awake = false; }); } catch { awake = false; }
  return awake;
}
export async function keepAwake(on) { want = on; if (on) return grab(); try { await lock?.release(); } catch { /* already gone */ } lock = null; awake = false; return false; }
document.addEventListener('visibilitychange', () => grab());

/** Hand a file to iPhone's share sheet, or download it where sharing files is not possible. */
export async function shareFile(blob, name, title) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title }); return 'shared'; } catch (e) { if (e.name === 'AbortError') return 'closed'; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30_000); return 'saved';
}
