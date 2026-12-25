// Live-Puls über den Bluetooth-Standard „Heart Rate Service“. Das Fitbit sendet ihn, wenn „Herzfrequenz teilen“ an ist.
export const canLive = () => !!navigator.bluetooth?.requestDevice;
// Messwert lesen: Bit 0 sagt, ob der Puls 1 oder 2 Byte hat. Bits 1 und 2: Sensor erkennt keinen Hautkontakt.
export function readBeat(v) { const f = v.getUint8(0); return (f & 6) === 4 ? 0 : f & 1 ? v.getUint16(1, true) : v.getUint8(1); }

let dev = null, want = false, lock = null, dog = 0;
const wake = async () => { try { if (want && !document.hidden) lock = await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener?.('visibilitychange', wake);
async function open(on) {
  const s = await (await dev.gatt.connect()).getPrimaryService('heart_rate'), c = await s.getCharacteristic('heart_rate_measurement');
  c.addEventListener('characteristicvaluechanged', e => { const b = readBeat(e.target.value); clearTimeout(dog); dog = setTimeout(() => want && on.state('weg'), 8000); b ? on.beat(b) : on.state('weg'); });
  await c.startNotifications(); on.state('live');
}
export async function start(on) {
  dev = await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }, { namePrefix: 'Fitbit' }, { namePrefix: 'Google' }], optionalServices: ['heart_rate'] });
  want = true; on.state('sucht');
  dev.addEventListener('gattserverdisconnected', async () => {
    for (let i = 0; want && i < 20; i++) { on.state('sucht'); await new Promise(r => setTimeout(r, Math.min(1000 * 2 ** i, 15000))); try { if (want) await open(on); return; } catch {} }
    if (want) { stop(); on.state('aus'); }
  });
  try { await open(on); } catch (e) { stop(); on.state('aus'); throw e; }
  wake();
}
export function stop() { want = false; clearTimeout(dog); lock?.release?.().catch(() => {}); lock = null; if (dev?.gatt?.connected) dev.gatt.disconnect(); }

// Zonen in Prozent vom Maximalpuls
export const ZONES = [[0, 'Ruhe'], [50, 'Sehr locker'], [60, 'Zone 2, locker'], [70, 'Mittel'], [80, 'Hart'], [90, 'Maximal']];
export const zoneOf = (b, max) => ZONES.findLastIndex(z => b / max * 100 >= z[0]);
// Mittelwert pro Minute, damit aus tausenden Messungen eine ruhige Linie wird
export function perMinute(pts) { const m = new Map(); for (const [t, b] of pts) { const k = Math.floor(t / 6e4) * 6e4, o = m.get(k) || [0, 0]; m.set(k, [o[0] + b, o[1] + 1]); } return [...m].sort((a, b) => a[0] - b[0]).map(([t, [s, n]]) => [t, Math.round(s / n)]); }
