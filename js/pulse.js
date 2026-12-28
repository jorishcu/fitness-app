// Live-Puls über den Bluetooth-Standard „Heart Rate Service“. Das Fitbit sendet ihn, wenn „Herzfrequenz teilen“ an ist.
// Safari kann das nur mit der Erweiterung beacio, Chrome auf Android und am Computer von sich aus.
export const canLive = () => !!navigator.bluetooth?.requestDevice;
// Messwert lesen: Bit 0 sagt, ob der Puls 1 oder 2 Byte hat. Bits 1 und 2: Sensor erkennt keinen Hautkontakt.
export function readBeat(v) { const f = v.getUint8(0); return (f & 6) === 4 ? 0 : f & 1 ? v.getUint16(1, true) : v.getUint8(1); }

let mine = null, dev = null, out = null, want = false, linked = false, stay = false, lock = null, dog = 0, run = 0, nap = () => {};
// Merkt sich das zuletzt genutzte Armband und ob es sich beim Öffnen von selbst verbinden soll
const mem = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
const wake = async () => { try { if (want && stay && !document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch {} };
// Zurück in der App: sofort weiter verbinden statt die Wartezeit abzusitzen
document.addEventListener?.('visibilitychange', () => { if (document.hidden) return; wake(); nap(); if (linked && !dev.gatt.connected) lost(); });
// Feste Funktionen, damit nach einem neuen Verbinden nichts doppelt gezählt wird
const beat = e => { if (!want) return; const b = readBeat(e.target.value); clearTimeout(dog); dog = setTimeout(() => want && out.state('weg'), 8000); b ? out.beat(b) : out.state('weg'); };
const lost = () => { if (want && linked) { linked = false; again(); } };
async function open() {
  const me = run, d = dev; let t;
  const link = async () => { const s = await (await d.gatt.connect()).getPrimaryService('heart_rate'), c = await s.getCharacteristic('heart_rate_measurement'); c.addEventListener('characteristicvaluechanged', beat); await c.startNotifications(); };
  // 25 Sekunden, weil das iPhone beim ersten Mal nach der Kopplung fragen kann
  try { await Promise.race([link(), new Promise((_, no) => t = setTimeout(() => { d.gatt.disconnect(); no(new Error('Zeit abgelaufen')); }, 25000))]); } finally { clearTimeout(t); }
  if (me === run) { linked = true; out.state('live'); }
}
async function again() {
  const me = run;
  for (let i = 0; me === run && i < 20; i++) { out.state('sucht'); await new Promise(r => { nap = r; setTimeout(r, Math.min(1000 * 2 ** i, 15000)); }); if (me !== run) return; try { return await open(); } catch {} }
  if (me === run) { stop(); out.state('aus'); }
}
async function use(d, on, awake) {
  stop(); dev = d; out = on; want = true; stay = awake; const me = run; on.state('sucht');
  dev.addEventListener('gattserverdisconnected', lost);
  try { await open(); } catch (e) { if (me !== run) return; stop(); on.state('aus'); throw e; }
  if (me === run) { mine = d; mem('fit.live', d.id); mem('fit.auto', 'an'); wake(); }
}
// Verbunden mit Google Health taucht das Fitbit in der Suche oft nicht auf. Ein gemerktes Armband braucht keine Suche.
export const known = () => !!mine;
export async function recall() { try { const l = await navigator.bluetooth?.getDevices?.() || [], id = mem('fit.live'); mine = l.find(x => x.id === id) || mine || l.at(-1) || null; } catch (e) { console.warn('Puls', e); } }
export const search = async on => use(await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }, { namePrefix: 'Fitbit' }, { namePrefix: 'Google' }], optionalServices: ['heart_rate'] }), on, true);
export const start = on => mine ? use(mine, on, true) : search(on);
// Beim Öffnen von selbst weitermachen, außer man hat zuletzt beendet
export async function resume(on, awake) { if (want || !mine || mem('fit.auto') !== 'an') return; try { await use(mine, on, awake); } catch (e) { console.warn('Puls', e); } }
export function stop(quit) { want = linked = false; run++; nap(); clearTimeout(dog); lock?.release?.().catch(() => {}); lock = null; if (quit) mem('fit.auto', 'aus'); if (dev?.gatt?.connected) dev.gatt.disconnect(); }

// Zonen in Prozent vom Maximalpuls
export const ZONES = [[0, 'Ruhe'], [50, 'Sehr locker'], [60, 'Zone 2, locker'], [70, 'Mittel'], [80, 'Hart'], [90, 'Maximal']];
export const zoneOf = (b, max) => ZONES.findLastIndex(z => b / max * 100 >= z[0]);
// Mittelwert pro Minute, damit aus tausenden Messungen eine ruhige Linie wird
export function perMinute(pts) { const m = new Map(); for (const [t, b] of pts) { const k = Math.floor(t / 6e4) * 6e4, o = m.get(k) || [0, 0]; m.set(k, [o[0] + b, o[1] + 1]); } return [...m].sort((a, b) => a[0] - b[0]).map(([t, [s, n]]) => [t, Math.round(s / n)]); }
