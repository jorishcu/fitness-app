// Starten mit: node --test
process.env.TZ = 'Europe/Berlin';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { plan, why, readGym, gymText, DEF, add } = await import('../js/plan.js');
const { kind, readIcs, readCal, mergeCal } = await import('../js/calendar.js');
if (!globalThis.document) globalThis.document = {};
const { sessions, recovery, clean, merged } = await import('../js/data.js');
const g = await import('../js/google.js');

const wk = (o = {}) => ({ ...structuredClone(DEF), week: { 0: [], 1: ['g1', 'z'], 2: ['f'], 3: ['g2'], 4: [], 5: ['g1'], 6: [] }, ...o }), names = R => Object.fromEntries(Object.entries(R.P).filter(x => x[1].length).map(([d, l]) => [d.slice(8), l.map(x => x.foc || x.t).join()]));
test('Woche: eigener Plan, Kalender geht vor, Verschieben und Auslassen', () => {
  const cal = [{ id: 'a', d: '2026-12-29', s: 1110, min: 90, n: 'Training', t: 'f' }, { id: 'b', d: '2027-01-02', s: 600, min: 120, n: 'Cup', t: 't' }, { id: 'c', d: '2026-12-30', s: 900, min: 60, n: 'Gym', t: 'k' }];
  const R = plan('2026-12-28', wk(), [], cal); assert.deepEqual(names(R), { 28: 'k,z', 29: 'f', 30: 'k', '01': 'k', '02': 't' });
  assert.equal(R.P['2026-12-29'].length, 1); assert.equal(R.P['2026-12-30'][0].at, 900); assert.deepEqual(R.t, { k: 3, i: 0, f: 2, z: 45 });
  const V = plan('2026-12-28', wk({ alt: { '2026-12-28|g1': '2026-12-31', '2026-12-28|z': '' } }), [], []); assert.deepEqual(names(V), { 29: 'f', 30: 'k', 31: 'k', '01': 'k' }); assert.equal(V.t.z, 0);
});
test('Woche: Erledigtes verschwindet, Verpasstes staut sich nicht', () => {
  const x = (d, t, foc = null, min = 60) => ({ id: d + t, d, t, foc, min, sets: [] });
  const R = plan('2026-12-30', wk(), [x('2026-12-28', 'z'), x('2026-12-29', 'k', 'Unterkörper')], []); assert.deepEqual(names(R), { 30: 'k', '01': 'k' }); assert.deepEqual([R.c.k, R.t.k, R.c.z, R.t.z], [1, 3, 60, 60]);
  assert.deepEqual(names(plan('2026-12-30', wk(), [], [])), { 30: 'k', '01': 'k' });
  // Egal ob Push oder Pull: Was am geplanten Tag trainiert wurde, hakt „Gym“ ab. „k“ und alte Einheiten bedeuten dasselbe.
  assert.deepEqual(names(plan('2026-12-30', wk({ week: { 0: [], 1: [], 2: [], 3: ['k'], 4: ['g2'], 5: [], 6: [] } }), [x('2026-12-30', 'k', 'Pull')], [])), { 31: 'k' });
});
test('Hinweise: vor einem Spiel keine schweren Beine', () => {
  const cal = [{ id: 'b', d: '2026-12-29', s: 600, min: 90, n: 'Spiel', t: 's' }], S = wk(), t = '2026-12-28', w = why(t, S, [], cal, 1, plan(t, S, [], cal)); assert.match(w[0], /^Morgen ist Spiel\. Lass schwere Beinübungen/);
});
test('Gym-Plan aus Text: Schreibweisen, Überschriften, Umbenennen behält den Platz', () => {
  const g = readGym('Push:\n1. Bankdrücken 4x8-10 62,5 kg\n- Dips 3 Sätze à 12 Wdh.\n4 × 6 Schulterdrücken\nPlank\n\nBeine\nKniebeuge 5x5 @ 100kg\nBeinpresse 45° 3x12', DEF.gym);
  assert.deepEqual(g.map(x => [x.id, x.n]), [['g1', 'Push'], ['g2', 'Beine']]);
  assert.deepEqual(g[0].ex, [{ ex: 'Bankdrücken', n: 4, reps: 8, to: 10, kg: 62.5 }, { ex: 'Dips', n: 3, reps: 12 }, { ex: 'Schulterdrücken', n: 4, reps: 6 }, { ex: 'Plank', n: 3, reps: 10 }]);
  assert.deepEqual(g[1].ex, [{ ex: 'Kniebeuge', n: 5, reps: 5, kg: 100 }, { ex: 'Beinpresse 45°', n: 3, reps: 12 }]);
  assert.deepEqual(readGym(gymText(g), g), g);
});
test('Kalender: erkennt, was Sport ist und was nicht', () => {
  const is = { f: ['Training', 'Mannschaftstraining 1. Herren', 'Abschlusstraining', 'Training und Besprechung', 'Fußball', 'Training am Abend'], s: ['Spiel', 'Testspiel gegen SV Muster', 'Heimspiel vs. TSV (Treffpunkt 13:00)', 'FC Muster - SV Beispiel', 'Pokalspiel', 'Spieltag 12'], t: ['Hallenturnier', 'Sparkassen Cup', 'Turnier mit Mannschaftsessen'],
    k: ['Gym', 'Krafttraining', 'Push Day', 'Fitnessstudio', 'Oberkörper'], z: ['Joggen', 'Lauftraining'], i: ['HIIT'], '-': ['Mannschaftsbesprechung', 'Besprechung vor dem Spiel', 'Spielersitzung', 'Trainingsbesprechung', 'Training abgesagt', 'Spieleabend', 'Zahnarzt', 'Bayern Spiel schauen', 'Videoanalyse', 'Mathe Klausur', 'constructor', 'Beispiel', 'Mannschaftsabend'] };
  for (const [t, l] of Object.entries(is)) for (const n of l) assert.equal(kind(n, { gym: DEF.gym, kinds: {} }), t, n);
  assert.equal(kind('Quali 14.2.', { kinds: { quali: 's' } }), 's');
});
const ics = (...e) => 'BEGIN:VCALENDAR\r\nX-WR-CALNAME:Team\r\nBEGIN:VTIMEZONE\r\nBEGIN:DAYLIGHT\r\nDTSTART:19810329T020000\r\nRRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU\r\nEND:DAYLIGHT\r\nEND:VTIMEZONE\r\n' + e.map(x => 'BEGIN:VEVENT\r\n' + x.join('\r\n') + '\r\nEND:VEVENT\r\n').join('') + 'END:VCALENDAR';
test('Kalender-Datei: Serien, Ausnahmen, Zeitzonen, Absagen, ganze Tage', () => {
  const r = readIcs(ics(['UID:1', 'SUMMARY:Trai', ' ning\\, Platz 2', 'DTSTART;TZID=Europe/Berlin:20261201T183000', 'DTEND;TZID=Europe/Berlin:20261201T200000', 'RRULE:FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20270115T225959Z', 'EXDATE;TZID=Europe/Berlin:20261231T183000', 'BEGIN:VALARM', 'SUMMARY:Alarm', 'END:VALARM'],
    ['UID:1', 'SUMMARY:Training verlegt', 'RECURRENCE-ID;TZID=Europe/Berlin:20270105T183000', 'DTSTART;TZID=Europe/Berlin:20270106T190000', 'DURATION:PT1H30M'], ['UID:2', 'SUMMARY:Spiel', 'DTSTART:20270110T130000Z', 'DTEND:20270110T150000Z'], ['UID:3', 'SUMMARY:Spiel', 'STATUS:CANCELLED', 'DTSTART:20270111T130000Z'],
    ['UID:4', 'SUMMARY:Trainingslager', 'DTSTART;VALUE=DATE:20270120', 'DTEND;VALUE=DATE:20270123'], ['UID:5', 'SUMMARY:Alle zwei Wochen', 'DTSTART:20261228T100000', 'RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=3'], ['UID:6', 'SUMMARY:Erster Montag', 'DTSTART:20270104T100000', 'RRULE:FREQ=MONTHLY;BYDAY=1MO;COUNT=2']), '2026-12-28', 'team.ics');
  const on = n => r.ev.filter(e => e.n === n).map(e => e.d.slice(5)); assert.equal(r.c, 'Team');
  assert.deepEqual(on('Training, Platz 2').filter(d => d > '12-28' || d < '06'), ['12-29', '01-07', '01-12', '01-14']); assert.deepEqual(r.ev.find(e => e.n === 'Training verlegt'), { ...r.ev.find(e => e.n === 'Training verlegt'), d: '2027-01-06', s: 1140, m: 90 });
  assert.deepEqual(r.ev.filter(e => e.n === 'Spiel').map(e => [e.d, e.s, e.m]), [['2027-01-10', 840, 120]]); assert.deepEqual(on('Trainingslager'), ['01-20', '01-21', '01-22']); assert.deepEqual(on('Alle zwei Wochen'), ['12-28', '01-11', '01-25']); assert.deepEqual(on('Erster Montag'), ['01-04', '02-01']);
  assert.equal(readCal('hallo', '2026-12-28'), null); const m = mergeCal(mergeCal({ ev: [], at: null }, r), r); assert.equal(m.ev.length, r.ev.length);
});
test('Kurzbefehl: Kalender als Text', () => {
  const r = readCal('Kalender\n2027-01-05T18:30:00+01:00\n2027-01-09T00:00:00+01:00\nEnde\n2027-01-05T20:00:00+01:00\n2027-01-10T00:00:00+01:00\nTitel\nTraining\nTurnier in Köln\n', '2026-12-28');
  assert.deepEqual(r.ev.map(e => [e.d, e.s, e.m, e.n]), [['2027-01-05', 1110, 90, 'Training'], ['2027-01-09', null, 1440, 'Turnier in Köln']]);
  assert.throws(() => readCal('Kalender\n2027-01-05T18:30:00+01:00\nEnde\nTitel\nTraining\nSpiel', '2026-12-28'), /verschiedener Anzahl/);
});
test('Alte Daten: Saison fällt weg, Einträge bleiben, Fitbit-Fußball wird mit Kalender zum Spiel', () => {
  const S = clean({ set: { fb: '2027-01-25', sp: '2027-02-15', days: [2, 4], match: 0, t: [{ k: 4 }], off: {}, hf: 201, gym: 'x', week: { 1: ['g1', 'weg'] } }, log: [{ id: '1', d: '2026-12-20', t: 'k', min: 70, foc: 'Oberkörper' }], google: { days: {}, workouts: [{ id: 'g1', d: '2026-12-19', start: 1, type: 'SOCCER', min: 90 }] } });
  assert.deepEqual(['fb', 'sp', 'days', 'match', 't', 'off'].filter(k => k in S.set), []); assert.equal(S.set.hf, 201); assert.deepEqual(S.set.week[1], ['g1']); assert.equal(S.set.gym.length, 2); assert.equal(sessions(S)[0].foc, 'Oberkörper'); assert.equal(sessions(S)[1].t, 'f');
  S.cal.ev = [{ id: 'a', d: '2026-12-19', s: 600, m: 120, n: 'Testspiel', c: '' }]; assert.equal(sessions(S)[1].t, 's');
});
test('Google: Antworten lesen, Teilausfall melden', async () => {
  globalThis.localStorage = { getItem: () => JSON.stringify({ t: 'x', exp: Date.now() + 1e6 }), removeItem() {} };
  const date = { year: 2026, month: 12, day: 20 }, calls = [];
  globalThis.fetch = async (u, o) => {
    calls.push(u); const ok = j => ({ ok: true, json: async () => j }), no = (status) => ({ ok: false, status, json: async () => ({}) });
    if (u.includes('/steps/')) return ok({ rollupDataPoints: JSON.parse(o.body).range.end.date.day === 21 ? [{ civilStartTime: { date }, steps: { countSum: '8430' } }] : [] });
    if (u.includes('active-zone')) return ok({ rollupDataPoints: [{ civilStartTime: { date }, activeZoneMinutes: { sumInCardioHeartZone: '20', sumInFatBurnHeartZone: '11' } }] });
    if (u.includes('daily-resting')) return u.includes('filter') ? no(400) : ok({ dataPoints: [{ dailyRestingHeartRate: { date, beatsPerMinute: '54' } }, { dailyRestingHeartRate: { date: { ...date, year: 2020 }, beatsPerMinute: '70' } }] });
    if (u.includes('sleep-temperature')) return ok({ dataPoints: [{ dailySleepTemperatureDerivations: { date, nightlyTemperatureCelsius: 33.168, baselineTemperatureCelsius: 'NaN' } }] });
    if (u.includes('/weight/')) return no(403);
    if (u.includes('/sleep/')) return ok({ dataPoints: [{ sleep: { interval: { startTime: '2026-12-19T22:00:00Z', endTime: '2026-12-20T06:00:00Z' }, stages: [{ type: 'DEEP', startTime: '2026-12-19T22:00:00Z', endTime: '2026-12-19T23:00:00Z' }], summary: { minutesAsleep: '440', stagesSummary: [{ type: 'DEEP', minutes: '60' }, { type: 'AWAKE', minutes: '40' }] } } }] });
    if (u.includes('/exercise/')) return ok({ dataPoints: [{ exercise: { interval: { startTime: '2026-12-20T17:00:00Z', endTime: '2026-12-20T18:10:00Z' }, exerciseType: 'STRENGTH_TRAINING', activeDuration: '3900s', metricsSummary: { averageHeartRateBeatsPerMinute: '118' } } }] });
    return ok({});
  };
  const r = await g.sync('2026-12-01', '2026-12-20'), d = r.days['2026-12-20'];
  assert.deepEqual([d.steps, d.azm, d.rhr, d.sleep.asleep, d.sleep.bed, d.sleep.up, d.sleep.seg[0]], [8430, 31, 54, 440, -60, 420, ['deep', -60, 60]]);
  assert.equal(d.temp, 33.17);
  assert.deepEqual(Object.keys(r.days), ['2026-12-20']); assert.deepEqual(r.failed, ['Gewicht']); assert.equal(r.workouts[0].min, 65);
  const S = clean({ google: r });
  assert.equal(sessions(S).length, 1);
  assert.equal(sessions(clean({ ...S, log: [{ id: '1', d: '2026-12-20', t: 'k', min: 70 }] })).length, 1);
});
test('Erholung: schlechte HRV und hoher Puls heißt Pause', () => {
  const days = {}; for (let i = 1; i < 20; i++) days[add('2026-12-22', -i)] = { hrv: 60 + i % 5, rhr: 54, sleep: { asleep: 450 } };
  assert.equal(recovery(days, '2026-12-22').v, null);
  assert.equal(recovery({ ...days, '2026-12-22': { hrv: 63, rhr: 54, sleep: { asleep: 450 } } }, '2026-12-22').v, 1);
  assert.equal(recovery({ ...days, '2026-12-22': { hrv: 40, rhr: 60, sleep: { asleep: 450 } } }, '2026-12-22').v, 0);
});
test('Erholung: vorläufig ab 3 Nächten, Randfälle und Richtung der Werte', () => {
  const n = (hrv, rhr, asleep, resp, temp) => ({ hrv, rhr, sleep: { asleep }, resp, temp }), days = { '2026-12-25': n(60, 50, 450, 14, 33), '2026-12-26': n(58, 50, 450, 14, 33.2), '2026-12-27': n(40, 53, 360, 15, 33.1), '2026-12-28': n(56, 51, 420, 14.2, 33.2) };
  assert.equal(recovery(days, '2026-12-27').score, null);
  const q = x => recovery({ ...days, '2026-12-29': x }, '2026-12-29'), ok = q(n(55, 51, 480, 14.1, 33.1)), bad = q(n(32, 55, 300, 16, 34.1));
  assert.equal(ok.v, null); assert.equal(ok.n, 4); assert.ok(ok.score >= 75 && ok.score <= 95, ok.score); assert.ok(bad.score < 30, bad.score);
  assert.equal(q({ hrv: 55, rhr: 51 }).score, null); assert.ok(q({ rhr: 51, sleep: { asleep: 480 } }).score > 60);
  // Langsamer atmen und kühlere Haut sind nie schlecht, mehr HRV hilft
  assert.equal(q(n(55, 51, 480, 12, 31)).f.find(x => x.k === 'temp').s, 100); assert.ok(q(n(70, 51, 480, 14.1, 33.1)).score > ok.score);
});
test('Erholung: schlechte Nächte verschieben den Normalwert nicht, eine dauerhafte Änderung schon', () => {
  const n = (hrv, rhr = 50) => ({ hrv, rhr, resp: 14, sleep: { asleep: 480 } }), D = {}, at = i => add('2027-02-01', i), get = (d, k) => recovery(D, d).f.find(x => x.k === k);
  for (let i = 0; i < 14; i++) D[at(i)] = i % 3 === 2 ? n(30, 58) : n(70 + i % 3);
  D[at(14)] = n(70); const good = recovery(D, at(14));
  assert.ok(Math.abs(get(at(14), 'hrv').m - 70.5) < 1); assert.equal(get(at(14), 'rhr').m, 50); assert.equal(good.out.length, 4); assert.ok(good.score >= 80);
  D[at(14)] = n(55); const mid = recovery(D, at(14)).score; assert.ok(mid < good.score - 10 && mid >= 40, mid);
  D[at(14)] = n(30, 58); assert.ok(recovery(D, at(14)).score < 40);
  // Wenige Nächte, zwei davon unterschiedlich schlecht: beide fallen heraus, die mittelmäßige bleibt
  const E = {}; [70, 71, 42, 68, 30, 60, 70].forEach((h, i) => { E[at(i)] = n(h); });
  assert.deepEqual(recovery(E, at(6)).out, [at(2), at(4)]);
  // Auch bei nur zwei guten und zwei schlechten Nächten bleibt der Normalwert bei den guten
  const F = {}; [[70, 50], [42, 52], [71, 50], [30, 53], [69, 50]].forEach(([h, r], i) => { F[at(i)] = n(h, r); });
  assert.ok(recovery(F, at(4)).f[0].m > 65);
  // Drei Werte leicht schlechter, keiner allein auffällig
  const G = {}; for (let i = 0; i < 9; i++) G[at(i)] = n(70); G[at(3)] = { ...n(57, 53.6), resp: 15.1 };
  assert.deepEqual(recovery(G, at(8)).out, [at(3)]);
  for (let i = 14; i < 44; i++) D[at(i)] = n(45, 54);
  assert.ok(Math.abs(get(at(43), 'hrv').m - 45) < 1); assert.ok(recovery(D, at(43)).score >= 80);
});
test('Kaputte Sicherung wird bereinigt', () => { const S = clean({ log: [{ id: 'x', d: 'morgen', t: 'k' }, null], google: { days: { foo: {} } } }); assert.equal(S.log.length, 0); assert.deepEqual(merged(S), {}); });
const { merge, canon } = await import('../js/cloud.js');
test('Abgleich: neuere Fassung gewinnt, Gelöschtes bleibt weg, Wiederhergestelltes kommt zurück', () => {
  const x = (id, u, min = 60) => ({ id, d: '2026-12-20', t: 'k', min, u }), a = clean({ log: [x('1', 5, 50), x('2', 1), x('4', 30)], del: { 4: -30 }, set: { u: 2, steps: 1 } }), b = clean({ log: [x('1', 9, 70), x('3', 1)], del: { 2: 10, 4: 20 }, set: { u: 3, steps: 2 } });
  const m = merge(a, b), l = Object.fromEntries(m.log.map(y => [y.id, y.min]));
  assert.deepEqual(l, { 1: 70, 3: 60, 4: 60 }); assert.equal(m.set.steps, 2);
  assert.equal(canon(m), canon(merge(b, a))); assert.equal(canon(m), canon(clean(JSON.parse(canon(m)))));
});
const { layout, TILES } = await import('../js/tiles.js');
test('Kacheln: Startanordnung, neue Kacheln erscheinen ausgeblendet, Unfug fliegt raus', () => {
  assert.ok(layout(null).filter(x => x.on).length > 5);
  const T = layout([{ k: 'steps', s: 'breit', c: 'rosa', on: true }, { k: 'steps', on: true }, { k: 'x' }, { k: 'load', s: 'klein', c: '"><b>', on: true }]);
  assert.equal(T.length, Object.keys(TILES).length); assert.deepEqual([T.shift().k, T.shift().k], ['puls', 'erholung']); assert.deepEqual(T[0], { k: 'steps', s: 'breit', c: 'rosa', on: true }); assert.deepEqual([T[1].s, T[1].c], ['gross', 'hell']); assert.equal(T.filter(x => x.on).length, 2);
});
const { readBeat, zoneOf, perMinute } = await import('../js/pulse.js');
test('Puls: 1 und 2 Byte, ohne Hautkontakt, Zonen, Minutenmittel', () => {
  const v = (...b) => new DataView(Uint8Array.from(b).buffer);
  assert.deepEqual([readBeat(v(0, 72)), readBeat(v(6, 141)), readBeat(v(17, 44, 1, 0, 4)), readBeat(v(4, 90))], [72, 141, 300, 0]);
  assert.deepEqual([zoneOf(60, 195), zoneOf(125, 195), zoneOf(190, 195)], [0, 2, 5]);
  assert.deepEqual(perMinute([[65000, 80], [61000, 60], [125000, 90]]), [[60000, 70], [120000, 90]]);
});
test('Neue Puls-Kachel erscheint auch bei eigener Anordnung, bleibt aber weg, wenn man sie ausblendet', () => {
  assert.deepEqual([layout([{ k: 'steps', on: true }, { k: 'erholung', on: false }])[0].k, layout([{ k: 'steps', on: true }])[0].on], ['puls', true]);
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
test('Abgleich: Kalender aus dem Kurzbefehl landet in der App, ein kaputter hält nichts auf', async () => {
  const { cloudSync } = await import('../js/cloud.js'), { empty } = await import('../js/data.js'), { iso } = await import('../js/plan.js'), d = add(iso(new Date()), 3), put = [];
  const files = { '2026-12-28-080000.txt': 'Kalender\nquatsch\nEnde\nquatsch\nTitel\nTraining', '2026-12-28-090000.txt': `Kalender\n${d}T18:30:00+01:00\n${d}T19:00:00+01:00\nEnde\n${d}T20:00:00+01:00\n${d}T20:00:00+01:00\nTitel\nTraining\nMannschaftsbesprechung`, '2026-12-28-100000.txt': 'Schritte\n2026-12-27\n8123' };
  globalThis.localStorage = { getItem: () => JSON.stringify({ repo: 'a/b', token: 'x' }) };
  globalThis.fetch = async (u, o) => { const p = u.split('/contents')[1]; if (o.method === 'PUT') { put.push(p); return { ok: true, json: async () => ({}) }; } const v = p === '/' ? [{ name: 'apple', type: 'dir' }] : p === '/apple' ? Object.keys(files).map(name => ({ name })) : files[p.slice(7)]; return { ok: true, json: async () => v, text: async () => v }; };
  const M = await cloudSync(empty()); assert.deepEqual(M.cal.ev.map(e => [e.d, e.n]), [[d, 'Training'], [d, 'Mannschaftsbesprechung']]); assert.equal(M.seen, '2026-12-28-100000.txt'); assert.equal(put.length, 1);
});
test('Abo-Link: wird abgelegt, gelesen, bei Änderung ersetzt, Fehler gemeldet, Beenden räumt auf', async () => {
  const { cloudSync, saveFeed } = await import('../js/cloud.js'), { empty } = await import('../js/data.js'), { iso } = await import('../js/plan.js'), d = add(iso(new Date()), 2).replaceAll('-', '');
  const repo = {}, sha = v => 'h' + v.length + v.slice(-60), dec = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0))); let reads = 0;
  globalThis.localStorage = { getItem: () => JSON.stringify({ repo: 'a/b', token: 'x' }) };
  globalThis.fetch = async (u, o) => {
    const p = u.split('/contents/')[1], ok = v => ({ ok: true, json: async () => v, text: async () => v }); if (o.method === 'PUT') { const b = JSON.parse(o.body); if ((repo[p] != null) !== !!b.sha) return { ok: false, status: 422 }; repo[p] = dec(b.content); return ok({}); }
    if (repo[p] != null) { if (p.endsWith('.ics')) reads++; return o.headers.Accept.includes('raw') ? ok(repo[p]) : ok({ sha: sha(repo[p]) }); }
    const pre = p ? p + '/' : '', l = Object.keys(repo).filter(k => k.startsWith(pre)).map(k => k.slice(pre.length)); return l.length || !p ? ok([...new Set(l.map(x => x.split('/')[0]))].map(n => ({ name: n, type: l.includes(n) ? 'file' : 'dir', sha: repo[pre + n] && sha(repo[pre + n]) }))) : { ok: false, status: 404 };
  };
  await assert.rejects(saveFeed('webcal://x.de/a'), /fehlt noch/); repo['.github/workflows/kalender.yml'] = 'x';
  await saveFeed('webcal://x.de/a'); await saveFeed('webcal://x.de/b'); assert.equal(repo['kalender.url'], 'webcal://x.de/b\n');
  let S = empty(); S.set.abo = 'webcal://x.de/b'; S.set.u = 1; S.cal = { ev: [{ id: 'q', d: iso(new Date()), s: 600, m: 60, n: 'Datei', c: 'Datei' }], at: 1 };
  repo['kalender/abo.ics'] = ics(['UID:1', 'SUMMARY:Training', `DTSTART:${d}T183000`]); S = await cloudSync(S); assert.deepEqual(S.cal.ev.map(e => e.n).sort(), ['Datei', 'Training']);
  S = await cloudSync(S); assert.equal(reads, 1); repo['kalender/abo.ics'] = ics(['UID:1', 'SUMMARY:Spiel', `DTSTART:${d}T183000`]); S = await cloudSync(S); assert.deepEqual(S.cal.ev.map(e => e.n).sort(), ['Datei', 'Spiel']);
  repo['kalender/fehler.txt'] = 'x'; S = await cloudSync(S); assert.equal(S.cal.err, true); assert.equal(S.cal.ev.length, 2); delete repo['kalender/fehler.txt']; S = await cloudSync(S); assert.equal(S.cal.err, undefined);
  S.set.abo = ''; S.set.u = 2; S = await cloudSync(S); assert.deepEqual(S.cal.ev.map(e => e.n), ['Datei']); assert.equal(S.cal.abo, undefined);
});
test('Gym-Besuche: Ankunft und Ende, einer pro Tag, Eingetragenes und Abgelehntes fragt nicht mehr', async () => {
  const { visits } = await import('../js/data.js'), H = 36e5, noon = new Date(); noon.setHours(12, 0, 0, 0); const t = +noon - 864e5, day = new Date(t).toLocaleDateString('sv');
  const S = clean({ visits: [{ id: 'a', at: t }, { id: 'b', at: t + 6e4 }, { id: 'c', at: t + 1.5 * H, out: 1 }, { id: 'd', at: t - 48 * H, out: 1 }, { at: 5 }, null] });
  assert.equal(S.visits.length, 4); const v = visits(S); assert.equal(v.length, 1); assert.deepEqual([v[0].d, v[0].at, v[0].min, v[0].ids], [day, t, 90, ['a', 'b', 'c']]);
  assert.equal(visits({ ...S, log: [{ id: 'x', d: day, t: 'k', min: 60, sets: [] }] }).length, 0);
  assert.equal(visits({ ...S, log: [{ id: 'x', d: day, t: 'f', min: 60, sets: [] }] }).length, 1);
  assert.equal(visits({ ...S, del: { a: 1, b: 1, c: 1 } }).length, 0); assert.equal(visits({ ...S, del: { a: -1, b: -1, c: -1 } }).length, 1);
});
test('Gym-Besuche: Abgleich liest die Meldungen, fremde und alte zählen nicht, ein Fehler löscht nichts', async () => {
  const { cloudSync, visitUrl } = await import('../js/cloud.js'), realFetch = globalThis.fetch, store = { 'fit.gh': JSON.stringify({ repo: 'a/b', token: 't' }) }, oldLs = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } } });
  const at = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 19) + 'Z', fill = Array.from({ length: 100 }, (_, i) => ({ id: i, body: 'Gym', created_at: at(200) })); let broken = false;
  globalThis.fetch = async (u, o) => {
    if (o.method === 'PUT') return Response.json({});
    if (/\/commits\?/.test(u)) return Response.json([{ sha: 'abc' }]);
    if (/\/comments\?/.test(u)) return broken ? new Response('', { status: 500 }) : Response.json(/page=1$/.test(u) ? fill : [{ id: 900, body: 'Gym\n', created_at: at(1) }, { id: 901, body: 'gym ende', created_at: at(.95) }, { id: 902, body: 'Super Sache', created_at: at(1) }]);
    return Response.json([]);
  };
  try {
    assert.equal(await visitUrl(), 'https://api.github.com/repos/a/b/commits/abc/comments');
    const M = await cloudSync(clean({})); assert.deepEqual(M.visits.map(v => [v.id, v.out]), [['gh900', undefined], ['gh901', 1]]);
    broken = true; assert.equal((await cloudSync(M)).visits.length, 2);
  } finally { globalThis.fetch = realFetch; Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: oldLs }); }
});
test('Körperwerte: eigene Messung geht vor, Gelöschtes bleibt auf beiden Geräten weg', async () => {
  const { merge } = await import('../js/cloud.js'), { hist } = await import('../js/data.js'), d = '2026-12-20';
  const A = clean({ google: { days: { [d]: { weight: 97, steps: 5 } }, at: 1 }, own: { days: { [d]: { weight: 96.4, fat: 15.2 } }, at: 10 }, set: { unit: { muscle: '%', x: 'Liter' } } });
  assert.deepEqual(merged(A)[d], { weight: 96.4, steps: 5, fat: 15.2 }); assert.deepEqual(A.set.unit, { muscle: '%' });
  const B = { ...structuredClone(A), own: { days: { [d]: { weight: null, fat: null } }, workouts: [], at: 20 } };
  for (const M of [merge(A, B), merge(B, A)]) { assert.deepEqual(merged(M)[d], { weight: 97, steps: 5 }); assert.deepEqual(hist(merged(M), 'fat'), []); }
});
test('Google: gelöschte Trainings verschwinden auf allen Geräten, wieder aufgetauchte kommen zurück', async () => {
  const { takeWorkouts } = await import('../js/data.js'), { merge } = await import('../js/cloud.js'), w = (id, d, min = 60) => ({ id, d, min, type: 'STRENGTH_TRAINING', start: +new Date(d + 'T12:00') + min });
  const t = new Date().toLocaleDateString('sv'), A = clean({ google: { at: 1, workouts: [w('alt', add(t, -60)), w('weg', add(t, -1), 30), w('da', add(t, -1))] } }), B = structuredClone(A);
  A.google = { ...takeWorkouts(A.google, [w('da', add(t, -1)), w('neu', t)], add(t, -30), t), at: 2 };
  const ids = S => S.google.workouts.map(x => x.id).sort().join(); assert.equal(ids(A), 'alt,da,neu');
  for (const M of [merge(A, B), merge(B, A), merge(clean(JSON.parse(JSON.stringify(A))), { ...B, google: { ...B.google, at: 9 } })]) { assert.equal(ids(M), 'alt,da,neu'); assert.ok(!sessions(M).some(x => x.id === 'weg')); }
  A.google.gone.weg -= 1000; const C = { ...A, google: { ...takeWorkouts(A.google, [w('weg', add(t, -1), 30), w('da', add(t, -1)), w('neu', t)], add(t, -30), t), at: 3 } }; assert.equal(ids(merge(A, C)), 'alt,da,neu,weg');
  assert.equal(sessions(clean({ google: { workouts: [w('kurz', t, 12), { ...w('rad', add(t, -1), 12), type: 'BIKING' }] } })).map(x => x.id).join(), 'rad');
});
const gym = await import('../js/gym.js');
test('Gym: Sätze, Rekorde und Unterschiede, alte und neue Einträge gemischt', () => {
  const x = (id, d, sets, foc = 'Push') => ({ id, d, t: 'k', foc, sets }), s = (ex, kg, reps, n = 1) => ({ ex, kg, reps, n });
  const log = [x('b', '2026-12-30', [s('butterfly', 82, 9), s('Butterfly ', 84, 6), s('Bauch', 0, 12)]), x('a', '2026-12-28', [s('Butterfly', 82, 8, 2), s('Bauch', 0, 10)]), x('c', '2027-01-02', [s('Butterfly', 82, 10)]), { id: 'f', d: '2027-01-01', t: 'f', sets: [] }];
  const h = gym.history(log, 'Butterfly'); assert.deepEqual(h.map(q => [q.id, q.top.kg, q.top.reps, q.rec]), [['a', 82, 8, false], ['b', 84, 6, true], ['c', 82, 10, false]]);
  assert.equal(gym.showSets(h[0].sets), '82 kg × 8, 8'); assert.equal(gym.showSets(h[1].sets), '82 kg × 9, 84 kg × 6'); assert.equal(gym.showSets(gym.history(log, 'Bauch')[1].sets), '12 Wdh.');
  assert.deepEqual([gym.delta(h[0].top, h[1].top), gym.delta(h[0].top, h[2].top), gym.delta(h[1].top, h[0].top).t, gym.delta(h[0].top, h[0].top).t], [{ n: 1, t: '+2 kg' }, { n: 1, t: '+2 Wdh.' }, '−2 kg', 'gleich']);
  assert.equal(gym.moved(log[1]), 1312); assert.deepEqual(gym.exOfLog(log[0]), ['butterfly', 'Bauch']); assert.deepEqual(['82,5', ' 40 ', '', 'x', '-3'].map(gym.parse), [82.5, 40, null, null, null]);
});
test('Gym: geschätzte Dauer übernimmt die von Fitbit, eine eigene bleibt', () => {
  const w = { id: 'g1', d: '2026-12-28', type: 'STRENGTH_TRAINING', min: 106, hr: 102, start: 1 }, e = { id: 'x', d: '2026-12-28', t: 'k', foc: 'Push', min: 70, sets: [] };
  assert.deepEqual(sessions(clean({ log: [{ ...e, am: 1 }], google: { workouts: [w] } })).map(q => [q.id, q.min, q.hr]), [['x', 106, 102]]); assert.equal(sessions(clean({ log: [e], google: { workouts: [w] } }))[0].min, 70); assert.equal(sessions(clean({ log: [{ ...e, am: 1 }] }))[0].min, 70);
  assert.equal('feel' in clean({ set: { feel: { d: 'x', v: 2 } } }).set, false);
});
