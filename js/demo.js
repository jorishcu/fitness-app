// Erfundene Beispieldaten, damit man die App ohne Fitbit ansehen kann. Werden nie gespeichert.
import { empty } from './data.js';
import { add, mon, wd } from './plan.js';
export function demo(today) {
  let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, g = (m, d) => m + (r() + r() + r() - 1.5) * d, S = empty(), D = S.google.days;
  S.google.at = Date.now() - 12 * 6e4;
  for (let i = 119; i >= 0; i--) {
    const d = add(today, -i), w = wd(d), p = (120 - i) / 120, soccer = i > 34 && [2, 4, 0].includes(w), gym = [1, 3, 5, 6].includes(w) && r() > .12, cardio = i <= 34 && w === 2 && i;
    const awake = Math.round(g(38, 14)), asleep = Math.round(g(w === 0 || w === 6 ? 500 : 436, 60)), up = w === 0 || w === 6 ? Math.round(g(560, 50)) : Math.round(g(410, 20)), bed = up - asleep - awake;
    const seg = []; let t = bed; const o = { deep: 0, light: 0, rem: 0, awake: 0 };
    for (let c = 0; t < up; c++) for (const [k, m] of [['light', 26], ['deep', Math.max(4, 34 - c * 8)], ['light', 18], ['rem', 8 + c * 7], ['awake', 5]]) { const m2 = Math.min(Math.max(2, Math.round(g(m, 8))), up - t); if (m2 > 0) { seg.push([k, t, m2]); o[k] += m2; t += m2; } }
    D[d] = { steps: Math.round((soccer ? 13200 : 8200) + g(0, 3600)) * (i ? 1 : .55) | 0, km: Math.round(g(soccer ? 9.8 : 6.1, 2) * 10) / 10, kcal: Math.round(g(soccer ? 980 : 620, 200)), azm: Math.round(Math.max(4, g(soccer ? 88 : gym ? 34 : 18, 18))), rhr: Math.round(g(57 - p * 3, 4)), hrv: Math.round(g(62 + p * 7, 14)), spo2: Math.round(g(96.8, .9) * 10) / 10, resp: Math.round(g(14.6, .9) * 10) / 10, temp: Math.round((33.9 + Math.sin(i * 1.7) * .25) * 100) / 100, sleep: { asleep: o.deep + o.light + o.rem, ...o, bed, up, seg } };
    if (w === 1) Object.assign(D[d], { weight: Math.round(g(90 - p * 1.4, .8) * 10) / 10, vo2: Math.round(g(47 + p * 2, .6) * 10) / 10 });
    if (i % 21 === 4) S.own.days[d] = { fat: Math.round(g(17.4 - p * 1.6, .5) * 10) / 10, muscle: Math.round(g(70.2 + p * 1.5, .5) * 10) / 10, water: Math.round(g(58.6 + p, .5) * 10) / 10, bone: 3.7 };
    const b = { id: 'd' + i, d, note: '', rpe: null, foc: null, sets: [] };
    if (gym && i) { const up2 = w === 1 || w === 5, q = x => Math.round(x / 2.5) * 2.5; S.log.push({ ...b, t: 'k', min: Math.round(g(72, 14)), foc: up2 ? 'Unterkörper' : 'Oberkörper', sets: up2 ? [{ ex: 'Kniebeuge', n: 4, reps: 6, kg: q(82 + p * 20) }, { ex: 'Rumänisches Kreuzheben', n: 3, reps: 8, kg: q(70 + p * 16) }] : [{ ex: 'Bankdrücken', n: 4, reps: 6, kg: q(62 + p * 13) }, { ex: 'Schulterdrücken', n: 3, reps: 8, kg: q(36 + p * 7) }] }); }
    if (soccer) S.log.push({ ...b, id: 'f' + i, t: w === 0 ? 's' : 'f', min: 90 });
    if (cardio) S.google.workouts.push({ id: 'g' + i, start: +new Date(d + 'T18:00'), d, type: 'BIKING', min: Math.round(g(45, 8)), hr: 131, kcal: 420 });
  }
  S.own.at = S.google.at; S.visits = [{ id: 'gh1', at: Date.now() - 95 * 6e4 }];
  // Erfundener Kalender: Sport und anderes gemischt, damit man die Erkennung sieht
  const m = mon(today), ev = [], put = (d, s, m, n) => ev.push({ id: 'k' + ev.length, d, s, m, n, c: 'Beispiel' });
  for (let w = 0; w < 8; w++) { const a = n => add(m, w * 7 + n); put(a(1), 1110, 90, 'Mannschaftstraining'); put(a(3), 1110, 90, 'Mannschaftstraining'); put(a(2), 1140, 60, 'Mannschaftsbesprechung'); if (w % 2) put(a(6), 840, 180, 'Testspiel gegen SV Beispielstadt'); }
  put(add(m, 5), 600, 360, 'Hallenturnier'); put(add(m, 8), 930, 45, 'Zahnarzt'); put(add(m, 12), null, 1440, 'Geburtstag Oma');
  S.cal = { ev, at: Date.now() - 36e5 };
  return S;
}
