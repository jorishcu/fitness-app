import { DEF, N, add, ball, iso } from './plan.js';
import { cleanCal, sport } from './calendar.js';

const KEY = 'fit.v1';
export const empty = () => ({ set: structuredClone(DEF), log: [], del: {}, seen: '', visits: [], own: { days: {}, workouts: [], at: null }, cal: { ev: [], at: null }, google: { days: {}, workouts: [], at: null } });
const isDay = s => /^\d{4}-\d\d-\d\d$/.test(s);

// Einstellungen prüfen. Alles aus der alten Saison-Logik fällt dabei weg.
function cleanSet(raw) {
  const s = { ...structuredClone(DEF), ...(raw || {}) }, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, n = (v, a, b, d) => v >= a && v <= b ? +v : d;
  for (const k of ['start', 'fb', 'sp', 'days', 'match', 't', 'off', 'feel']) delete s[k];
  if (!Array.isArray(s.gym)) s.gym = structuredClone(DEF.gym);
  s.gym = s.gym.filter(g => g?.id && g.n).map(g => ({ id: String(g.id), n: String(g.n), ex: (Array.isArray(g.ex) ? g.ex : []).filter(e => e?.ex).map(e => ({ ex: String(e.ex), n: n(e.n, 1, 20, 3), reps: n(e.reps, 1, 100, 10), ...(e.to > 0 && { to: +e.to }), ...(e.kg > 0 && { kg: +e.kg }) })) }));
  const w = obj(s.week), ok = c => ['k', 'z', 'i', 'f'].includes(c) || s.gym.some(g => g.id === c); s.week = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(d => [d, (Array.isArray(w[d]) ? w[d] : []).filter(ok)]));
  s.alt = Object.fromEntries(Object.entries(obj(s.alt)).filter(x => x[1] === '' || isDay(x[1]))); s.kinds = Object.fromEntries(Object.entries(obj(s.kinds)).filter(x => N[x[1]] || x[1] === '-')); s.zmin = n(s.zmin, 5, 300, DEF.zmin); s.unit = Object.fromEntries(Object.entries(obj(s.unit)).filter(x => ['kg', '%'].includes(x[1])));
  return s;
}
// Gilt für den Speicher und für importierte Sicherungen, die auch kaputt oder fremd sein können.
export function clean(raw) {
  const e = empty(), src = s => ({
    days: Object.fromEntries(Object.entries(s?.days || {}).filter(([d, v]) => isDay(d) && v && typeof v === 'object')),
    workouts: (Array.isArray(s?.workouts) ? s.workouts : []).filter(w => w && isDay(w.d) && w.id), at: +s?.at || null, ...(s?.gone && typeof s.gone === 'object' && { gone: Object.fromEntries(Object.entries(s.gone).filter(x => Number.isFinite(x[1]))) }) });
  return {
    set: cleanSet(raw?.set), cal: cleanCal(raw?.cal),
    log: (Array.isArray(raw?.log) ? raw.log : []).filter(x => x?.id && isDay(x.d) && N[x.t]).map(x => ({ ...x, min: +x.min || 0, sets: Array.isArray(x.sets) ? x.sets : [] })),
    seen: String(raw?.seen || ''), own: src(raw?.own),
    visits: (Array.isArray(raw?.visits) ? raw.visits : []).filter(v => v?.id && v.at > 0).map(v => ({ id: String(v.id), at: +v.at, ...(v.out && { out: 1 }) })),
    del: Object.fromEntries([...(Array.isArray(raw?.hidden) ? raw.hidden : []).map(id => [id, 1]), ...Object.entries(raw?.del || {}).filter(x => Number.isFinite(x[1]))]), google: src(raw?.google) };
}
export function load() {
  const s = localStorage.getItem(KEY);
  if (!s) return empty();
  try { return clean(JSON.parse(s)); } catch { localStorage.setItem(KEY + '.defekt', s); return empty(); }
}
export const KEEP = 14 * 864e5;
export function prune(S) {
  // Der minutengenaue Schlafverlauf wird nur für die letzten zwei Wochen angezeigt.
  const old = add(iso(new Date()), -14);
  for (const d in S.google.days) if (d < old && S.google.days[d].sleep?.seg) delete S.google.days[d].sleep.seg;
  if (S.google.gone) for (const k in S.google.gone) if (Math.abs(S.google.gone[k]) < Date.now() - 120 * 864e5) delete S.google.gone[k];
  S.cal.ev = S.cal.ev.filter(e => e.d >= add(old, -14)); S.visits = S.visits.filter(v => v.at > Date.now() - KEEP);
  return S;
}
export const save = S => localStorage.setItem(KEY, JSON.stringify(prune(S)));

// Selbst Eingetragenes gewinnt vor Fitbit. null heißt: eigener Wert gelöscht.
export function merged(S) {
  const o = {};
  for (const d in S.google.days) o[d] = { ...S.google.days[d] };
  for (const d in S.own.days) for (const k in S.own.days[d]) if (S.own.days[d][k] != null) (o[d] ??= {})[k] = S.own.days[d][k];
  return o;
}

const KIND = [[/SOCCER|FOOTBALL/i, 'f'], [/STRENGTH|WEIGHT|POWERLIFT|CORE/i, 'k'], [/HIIT|INTERVAL|TABATA/i, 'i'], [/RUN|TREADMILL|BIK|CYCL|ELLIPT|ROW|SWIM|STAIR/i, 'z']];
export function kindOf(w, set, cal = []) {
  if (/WALK/i.test(w.type)) return null;
  const t = KIND.find(([r]) => r.test(w.type))?.[1] || null;
  if (t === 'z' && w.hr > set.hf * .8) return 'i';
  // Ob es ein Spiel oder ein Training war, weiß nur der Kalender.
  return t === 'f' ? cal.find(e => e.d === w.d && ball(e.t))?.t || 'f' : t;
}
// Google ist die Quelle: Was dort im geladenen Zeitraum fehlt, hat man gelöscht. gone merkt sich das (negativ: wieder da), damit es von keinem anderen Gerät zurückkommt.
export function takeWorkouts(G, list, from, to) {
  const ids = new Set(list.map(w => w.id)), gone = { ...G.gone }, t = Date.now();
  for (const w of G.workouts) if (w.d >= from && w.d <= to && !ids.has(w.id)) gone[w.id] = t;
  for (const id of ids) if (gone[id] > 0) gone[id] = -t;
  return { ...G, gone, workouts: [...G.workouts.filter(w => !ids.has(w.id) && !(gone[w.id] > 0)), ...list] };
}
// Eigene Einträge plus aufgezeichnete Workouts, ohne Doppelte.
export function sessions(S) {
  const cal = sport(S), one = t => ball(t) ? 'f' : t, used = new Set([...Object.keys(S.del).filter(k => S.del[k] > 0), ...S.log.map(x => x.wid).filter(Boolean)]);
  const auto = S.google.workouts.filter(w => !used.has(w.id)).map(w => ({ id: w.id, d: w.d, t: kindOf(w, S.set, cal), min: w.min, hr: w.hr, kcal: w.kcal, foc: null, sets: [], from: 'Fitbit' }))
    // Kurze Bewegung hält Fitbit gern für Krafttraining, deshalb zählt das erst ab 20 Minuten
    .filter(x => x.t && x.min >= (x.t === 'k' ? 20 : 10) && !S.log.some(y => y.d === x.d && one(y.t) === one(x.t)));
  // am: Dauer nur geschätzt. Hat Fitbit das Training aufgezeichnet, gilt dessen Dauer.
  const log = S.log.map(x => { if (!x.am) return x; const w = S.google.workouts.filter(w => w.d === x.d && w.min >= 20 && kindOf(w, S.set, cal) === 'k').sort((a, b) => b.min - a.min)[0]; return w ? { ...x, min: w.min, hr: w.hr } : x; });
  return [...log, ...auto];
}

// Gym-Besuche, die das iPhone gemeldet hat und zu denen noch keine Einheit eingetragen ist. Einer pro Tag, der neueste zuerst.
export function visits(S) {
  const L = sessions(S), o = {};
  for (const v of S.visits) if (!(S.del[v.id] > 0)) (o[iso(new Date(v.at))] ??= []).push(v);
  return Object.entries(o).filter(([d]) => !L.some(x => x.d === d && x.t === 'k')).map(([d, a]) => {
    const at = Math.min(...a.filter(v => !v.out).map(v => v.at)), min = Math.round((Math.max(...a.filter(v => v.out && v.at > at).map(v => v.at)) - at) / 6e4);
    return { d, at, min: min >= 10 && min <= 300 ? min : null, ids: a.map(v => v.id) };
  }).filter(v => Number.isFinite(v.at)).sort((a, b) => b.at - a.at);
}

export const val = (day, k) => { const v = k === 'sleep' ? day?.sleep?.asleep : day?.[k]; return Number.isFinite(v) ? v : null; };
export const span = (days, k, end, n) => Array.from({ length: n }, (_, i) => val(days[add(end, i - n + 1)], k));
// Alle Messungen eines Werts, der nur alle paar Wochen kommt
export const hist = (days, k) => Object.keys(days).sort().map(d => [d, val(days[d], k)]).filter(x => x[1] != null);
export const mean = a => { const b = a.filter(v => v != null); return b.length ? b.reduce((x, y) => x + y, 0) / b.length : null; };

// Erholung von 0 bis 100: die letzte Nacht gegen den eigenen Schnitt der 28 Tage davor. Gewicht in Prozent, w: Richtung, in der es schlecht ist (-1 zu niedrig, 1 zu hoch),
// min: kleinste Streuung, damit ein sehr gleichmäßiger Verlauf nicht jede Kleinigkeit aufbläst. free: So viel Abweichung ist normal und kostet nichts.
const REC = { hrv: { g: 35, w: -1, min: m => m * .1 }, sleep: { g: 30 }, rhr: { g: 20, w: 1, min: () => 2 }, resp: { g: 10, w: 1, min: () => .6, free: 1 }, temp: { g: 5, w: 1, min: () => .3, free: 1 } };
export const RECMIN = 3, RECSAFE = 7;
const lim = v => Math.round(Math.max(0, Math.min(100, v)));
export function recovery(days, d, goal = 480) {
  const y = add(d, -1), now = k => val(days[d], k), f = [], old = k => span(days, k, y, 28).filter(v => v != null), n = Math.max(old('hrv').length, old('rhr').length);
  for (const k in REC) {
    const x = now(k), r = REC[k]; if (x == null) continue;
    // Schlaf zählt gegen das eigene Ziel: vor allem die letzte Nacht, etwas auch die ganze Woche
    if (k === 'sleep') { const p = v => Math.max(0, Math.min(1, v / goal * 2 - 1)) * 100; f.push({ k, g: r.g, x, m: mean(old(k)), s: lim(p(x) * .7 + p(mean(span(days, k, d, 7))) * .3) }); continue; }
    const h = old(k); if (h.length < RECMIN) continue;
    const m = mean(h), z = (x - m) * r.w / Math.max(r.min(m), Math.sqrt(mean(h.map(v => (v - m) ** 2))));
    f.push({ k, g: r.g, x, m, s: lim(r.free ? 100 - 35 * Math.max(0, z - .5) : 65 - 25 * z) });
  }
  if (!f.some(q => q.k === 'sleep') || !f.some(q => q.k === 'hrv' || q.k === 'rhr')) return { score: null, n, f, v: null, why: [] };
  // Weit aus dem Rahmen gefallene Werte sollen nicht im Durchschnitt untergehen
  const low = f.filter(q => q.s < 25), score = lim(f.reduce((a, q) => a + q.s * q.g, 0) / f.reduce((a, q) => a + q.g, 0) - low.length * 8), T = { hrv: 'Deine HRV liegt deutlich unter deinem Schnitt.', rhr: 'Dein Ruhepuls ist höher als sonst.', sleep: 'Du hast zu wenig geschlafen.', resp: 'Du atmest im Schlaf schneller als sonst.', temp: 'Deine Haut war nachts wärmer als sonst.' };
  // v lenkt die Trainingshinweise, deshalb erst mit genug Nächten: 1 = hart geht, .5 = normal, 0 = Pause
  return { score, n, f, v: n < RECSAFE ? null : score >= 65 ? 1 : score >= 30 ? .5 : 0, why: [`Erholung: ${score} %.`, ...f.filter(q => q.s < 40).map(q => T[q.k])] };
}
// Geschätztes Maximum für eine Wiederholung (Epley).
export const e1rm = x => x.kg * (x.reps > 1 ? 1 + x.reps / 30 : 1);
