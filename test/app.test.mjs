// Starten mit: node --test
process.env.TZ = 'Europe/Berlin';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { plan, DEF, add } = await import('../js/plan.js');
if (!globalThis.document) globalThis.document = {};
const { sessions, readiness, clean, merged } = await import('../js/data.js');
const { readApple } = await import('../js/apple.js');
const g = await import('../js/google.js');

test('Plan: volle Winterwoche, kein Kraft nach „Kein Gym“', () => {
  const R = plan('2026-12-21', DEF, [], 1), all = Object.values(R.P).flat();
  assert.equal(all.filter(x => x.t === 'k').length, 4); assert.equal(all.filter(x => x.t === 'i').length, 1);
  assert.ok(!plan('2026-12-21', { ...DEF, off: { '2026-12-21': 1 } }, [], 1).P['2026-12-21'].some(x => x.t === 'k'));
});
test('Plan: in der Saison Dienstag und Donnerstag Training, Sonntag Spiel', () => {
  const { P } = plan('2027-03-01', DEF, [], 1);
  assert.equal(P['2027-03-02'][0].t, 'f'); assert.equal(P['2027-03-04'][0].t, 'f'); assert.equal(P['2027-03-07'][0].t, 's');
});
test('Apple-Export: Schritte nicht doppelt, Nickerchen ersetzt Nacht nicht', async () => {
  const f = new File([readFileSync(new URL('./Export.zip', import.meta.url))], 'Export.zip'), { days, workouts } = await readApple(f), d = days['2026-12-20'];
  assert.equal(d.steps, 6100); assert.equal(d.weight, 90.7); assert.equal(d.spo2, 96);
  assert.deepEqual([d.sleep.asleep, d.sleep.deep, d.sleep.rem, d.sleep.awake, d.sleep.bed, d.sleep.up], [420, 60, 240, 10, -60, 370]);
  assert.deepEqual([workouts[0].type, workouts[0].min, workouts[0].hr], ['Soccer', 89, 151]);
  await assert.rejects(readApple(new File(['abc'], 'x.zip')), /Export\.zip/);
});
test('Google: Antworten lesen, Teilausfall melden', async () => {
  globalThis.localStorage = { getItem: () => JSON.stringify({ t: 'x', exp: Date.now() + 1e6 }), removeItem() {} };
  const date = { year: 2026, month: 12, day: 20 }, calls = [];
  globalThis.fetch = async (u, o) => {
    calls.push(u); const ok = j => ({ ok: true, json: async () => j }), no = (status) => ({ ok: false, status, json: async () => ({}) });
    if (u.includes('/steps/')) return ok({ rollupDataPoints: JSON.parse(o.body).range.end.date.day === 21 ? [{ civilStartTime: { date }, steps: { countSum: '8430' } }] : [] });
    if (u.includes('active-zone')) return ok({ rollupDataPoints: [{ civilStartTime: { date }, activeZoneMinutes: { sumInCardioHeartZone: '20', sumInFatBurnHeartZone: '11' } }] });
    if (u.includes('daily-resting')) return u.includes('filter') ? no(400) : ok({ dataPoints: [{ dailyRestingHeartRate: { date, beatsPerMinute: '54' } }, { dailyRestingHeartRate: { date: { ...date, year: 2020 }, beatsPerMinute: '70' } }] });
    if (u.includes('/weight/')) return no(403);
    if (u.includes('/sleep/')) return ok({ dataPoints: [{ sleep: { interval: { startTime: '2026-12-19T22:00:00Z', endTime: '2026-12-20T06:00:00Z' }, stages: [{ type: 'DEEP', startTime: '2026-12-19T22:00:00Z', endTime: '2026-12-19T23:00:00Z' }], summary: { minutesAsleep: '440', stagesSummary: [{ type: 'DEEP', minutes: '60' }, { type: 'AWAKE', minutes: '40' }] } } }] });
    if (u.includes('/exercise/')) return ok({ dataPoints: [{ exercise: { interval: { startTime: '2026-12-20T17:00:00Z', endTime: '2026-12-20T18:10:00Z' }, exerciseType: 'STRENGTH_TRAINING', activeDuration: '3900s', metricsSummary: { averageHeartRateBeatsPerMinute: '118' } } }] });
    return ok({});
  };
  const r = await g.sync('2026-12-01', '2026-12-20'), d = r.days['2026-12-20'];
  assert.deepEqual([d.steps, d.azm, d.rhr, d.sleep.asleep, d.sleep.bed, d.sleep.up, d.sleep.seg[0]], [8430, 31, 54, 440, -60, 420, ['deep', -60, 60]]);
  assert.deepEqual(Object.keys(r.days), ['2026-12-20']); assert.deepEqual(r.failed, ['Gewicht']); assert.equal(r.workouts[0].min, 65);
  const S = clean({ google: r, apple: { days: {}, workouts: [{ ...r.workouts[0], id: 'a1', start: r.workouts[0].start + 6e4 }] } });
  assert.equal(sessions(S).length, 1);
  assert.equal(sessions(clean({ ...S, log: [{ id: '1', d: '2026-12-20', t: 'k', min: 70 }] })).length, 1);
});
test('Erholung: schlechte HRV und hoher Puls heißt Pause', () => {
  const days = {}; for (let i = 1; i < 20; i++) days[add('2026-12-22', -i)] = { hrv: 60 + i % 5, rhr: 54, sleep: { asleep: 450 } };
  assert.equal(readiness(days, '2026-12-22').v, null);
  assert.equal(readiness({ ...days, '2026-12-22': { hrv: 63, rhr: 54, sleep: { asleep: 450 } } }, '2026-12-22').v, 1);
  assert.equal(readiness({ ...days, '2026-12-22': { hrv: 40, rhr: 60, sleep: { asleep: 450 } } }, '2026-12-22').v, 0);
});
test('Kaputte Sicherung wird bereinigt', () => { const S = clean({ log: [{ id: 'x', d: 'morgen', t: 'k' }, null], google: { days: { foo: {} } } }); assert.equal(S.log.length, 0); assert.deepEqual(merged(S), {}); });
const { merge, canon, readShortcut } = await import('../js/cloud.js');
test('Abgleich: neuere Fassung gewinnt, Gelöschtes bleibt weg, Wiederhergestelltes kommt zurück', () => {
  const x = (id, u, min = 60) => ({ id, d: '2026-12-20', t: 'k', min, u }), a = clean({ log: [x('1', 5, 50), x('2', 1), x('4', 30)], del: { 4: -30 }, set: { u: 2, steps: 1 } }), b = clean({ log: [x('1', 9, 70), x('3', 1)], del: { 2: 10, 4: 20 }, set: { u: 3, steps: 2 } });
  const m = merge(a, b), l = Object.fromEntries(m.log.map(y => [y.id, y.min]));
  assert.deepEqual(l, { 1: 70, 3: 60, 4: 60 }); assert.equal(m.set.steps, 2);
  assert.equal(canon(m), canon(merge(b, a))); assert.equal(canon(m), canon(clean(JSON.parse(canon(m)))));
});
test('Kurzbefehl: ISO- und deutsche Datumsformate, deutsche Zahlen', () => {
  assert.deepEqual(readShortcut('Schritte\n2026-12-21T00:00:00+01:00\n2026-12-22T00:00:00+01:00\n8.430\n5209\nGewicht\n21. Dez. 2026 um 08:10\n88,3 kg\nRuhepuls\n22.12.2026, 00:00\n\n'), { '2026-12-21': { steps: 8430, weight: 88.3 }, '2026-12-22': { steps: 5209 } });
});
const { layout, TILES } = await import('../js/tiles.js');
test('Kacheln: Startanordnung, neue Kacheln erscheinen ausgeblendet, Unfug fliegt raus', () => {
  assert.ok(layout(null).filter(x => x.on).length > 5);
  const T = layout([{ k: 'steps', s: 'breit', c: 'rosa', on: true }, { k: 'steps', on: true }, { k: 'x' }, { k: 'load', s: 'klein', c: '"><b>', on: true }]);
  assert.equal(T.length, Object.keys(TILES).length); assert.equal(T.shift().k, 'puls'); assert.deepEqual(T[0], { k: 'steps', s: 'breit', c: 'rosa', on: true }); assert.deepEqual([T[1].s, T[1].c], ['gross', 'hell']); assert.equal(T.filter(x => x.on).length, 2);
});
const { readBeat, zoneOf, perMinute } = await import('../js/pulse.js');
test('Puls: 1 und 2 Byte, ohne Hautkontakt, Zonen, Minutenmittel', () => {
  const v = (...b) => new DataView(Uint8Array.from(b).buffer);
  assert.deepEqual([readBeat(v(0, 72)), readBeat(v(6, 141)), readBeat(v(17, 44, 1, 0, 4)), readBeat(v(4, 90))], [72, 141, 300, 0]);
  assert.deepEqual([zoneOf(60, 195), zoneOf(125, 195), zoneOf(190, 195)], [0, 2, 5]);
  assert.deepEqual(perMinute([[65000, 80], [61000, 60], [125000, 90]]), [[60000, 70], [120000, 90]]);
});
test('Neue Puls-Kachel erscheint auch bei eigener Anordnung, bleibt aber weg, wenn man sie ausblendet', () => {
  assert.deepEqual([layout([{ k: 'steps', on: true }])[0].k, layout([{ k: 'steps', on: true }])[0].on], ['puls', true]);
  assert.equal(layout([{ k: 'steps', on: true }, { k: 'puls', on: false }]).find(x => x.k === 'puls').on, false);
});
test('Live-Puls: gemerktes Armband braucht keine Suche, verbindet nach Abbruch neu, zählt nicht doppelt', async () => {
  const { start, search, recall, resume, stop, known } = await import('../js/pulse.js'), mem = {}, log = [], wait = ms => new Promise(r => setTimeout(r, ms)); let asked = 0;
  globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => mem[k] = v, removeItem: k => delete mem[k] };
  const c = Object.assign(new EventTarget(), { startNotifications: async () => {} }), d = Object.assign(new EventTarget(), { id: 'fit1' }), old = { id: 'alt' };
  d.gatt = { connected: false, connect: async () => { d.gatt.connected = true; return { getPrimaryService: async () => ({ getCharacteristic: async () => c }) }; }, disconnect: () => { d.gatt.connected = false; d.dispatchEvent(new Event('gattserverdisconnected')); } };
  let list = []; Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { bluetooth: { requestDevice: async () => { asked++; return d; }, getDevices: async () => list } } });
  const on = { beat: b => log.push(b), state: s => log.push(s) }, puls = b => { c.value = new DataView(Uint8Array.of(0, b).buffer); c.dispatchEvent(new Event('characteristicvaluechanged')); }, seen = () => log.splice(0);
  await recall(); await resume(on); assert.deepEqual([known(), seen()], [false, []]);
  await start(on); puls(70); assert.deepEqual([seen(), asked, mem['fit.live']], [['sucht', 'live', 70], 1, 'fit1']);
  d.gatt.disconnect(); await wait(1100); puls(71); assert.deepEqual(seen(), ['sucht', 'live', 71]);
  stop(); list = [d, old]; await recall(); await resume(on); puls(72); assert.deepEqual([seen(), asked], [['sucht', 'live', 72], 1]);
  stop(true); await wait(1100); await resume(on); puls(73); assert.deepEqual(seen(), []);
  await start(on); assert.deepEqual([seen(), asked], [['sucht', 'live'], 1]);
  stop(); await search(on); assert.equal(asked, 2); stop();
  d.gatt.connect = async () => { throw new Error('weg'); }; seen(); await assert.rejects(start(on)); assert.deepEqual([seen(), known()], [['sucht', 'aus'], true]);
});
test('Aussehen: kaputte oder fehlende Werte fallen auf klares Glas zurück', async () => {
  const { look } = await import('../js/glass.js');
  assert.deepEqual([look({}), look({ tint: 'constructor', glass: 500 }), look({ tint: 'eis', glass: 0 })], [{ c: 'klar', a: 30 }, { c: 'klar', a: 30 }, { c: 'eis', a: 0 }]);
});
