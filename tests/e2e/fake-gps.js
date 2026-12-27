// A made-up GPS for the page: window.gps(points) plays a recorded day as fast as the page can take it, and moves the clock along.
(() => {
  const Real = Date; let now = null, next = 1; const ears = new Map();
  globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [now ?? Real.now()])); } static now() { return now ?? Real.now(); } };
  const pos = p => ({ timestamp: p.t, coords: { longitude: p.lon, latitude: p.lat, accuracy: p.acc ?? 6, altitude: p.alt ?? null, speed: p.spd ?? null } });
  let last = null;
  const geo = { watchPosition(ok, bad) { ears.set(next, [ok, bad]); return next++; }, clearWatch(id) { ears.delete(id); }, getCurrentPosition(ok, bad) { globalThis.gpsAsked = (globalThis.gpsAsked ?? 0) + 1; setTimeout(() => last ? ok(pos(last)) : bad({ code: 2 }), 20); } };
  Object.defineProperty(Navigator.prototype, 'geolocation', { configurable: true, get: () => geo });
  globalThis.gps = async (list, chunk = 60) => { for (let i = 0; i < list.length; i++) { last = list[i]; now = last.t; for (const [ok] of ears.values()) ok(pos(last)); if (i % chunk === chunk - 1) await new Promise(r => setTimeout(r)); } };
  globalThis.setNow = t => { now = t; };
  globalThis.gpsAt = p => { last = p; now = p.t; };
})();
