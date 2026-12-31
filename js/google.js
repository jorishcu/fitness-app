// Fitbit-Daten direkt aus der Google Health API. Kein Server, kein Passwort: Google gibt nach dem Login einen Zugang für eine Stunde.
import { iso, add } from './plan.js';

const API = 'https://health.googleapis.com/v4/users/me/dataTypes/', TOK = 'fit.token', ST = 'fit.oauth';
const SCOPES = ['activity_and_fitness', 'sleep', 'health_metrics_and_measurements'].map(s => `https://www.googleapis.com/auth/googlehealth.${s}.readonly`);
export const home = () => location.origin + location.pathname.replace(/index\.html$/, '');

export function login(client) {
  const state = crypto.randomUUID();
  localStorage.setItem(ST, state);
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: client, redirect_uri: home(), response_type: 'token', scope: SCOPES.join(' '), state });
}
// Nach der Rückkehr von Google steht das Ergebnis hinter dem # in der Adresse.
export function takeLogin() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (!h.has('access_token') && !h.has('error')) return null;
  history.replaceState(null, '', location.pathname + location.search);
  const ok = h.get('state') && h.get('state') === localStorage.getItem(ST);
  localStorage.removeItem(ST);
  if (!ok) return 'Die Anmeldung passte nicht zu dieser App. Versuch es noch mal.';
  if (h.has('error')) return h.get('error') === 'access_denied' ? 'Du hast den Zugriff bei Google abgelehnt.' : 'Google meldet einen Fehler: ' + h.get('error');
  localStorage.setItem(TOK, JSON.stringify({ t: h.get('access_token'), exp: Date.now() + (+h.get('expires_in') - 60) * 1000 }));
  return 'ok';
}
export function token() { try { const t = JSON.parse(localStorage.getItem(TOK)); return t.exp > Date.now() ? t.t : null; } catch { return null; } }
export const forget = () => localStorage.removeItem(TOK);

async function call(path, body) {
  const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer ' + token(), ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) });
  if (r.ok) return r.json();
  if (r.status === 401) forget();
  const j = await r.json().catch(() => ({}));
  throw Object.assign(new Error(j.error?.message || 'HTTP ' + r.status), { status: r.status });
}
const civ = s => { const [year, month, day] = s.split('-').map(Number); return { date: { year, month, day } }; };
export const day = c => { const d = c?.date || c; return d?.year ? `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}` : null; };

// 14 Tage sind für alle Datentypen erlaubt, größere Fenster nur für manche.
async function rollup(type, from, to) {
  const out = [];
  for (let a = from; a <= to; a = add(a, 14)) {
    const end = add(a, 14) > to ? add(to, 1) : add(a, 14);
    out.push(...((await call(type + '/dataPoints:dailyRollUp', { range: { start: civ(a), end: civ(end) }, windowSizeDays: 1 })).rollupDataPoints || []));
  }
  return out;
}
async function list(type, field, from, size, verb = '') {
  const get = async filter => {
    const out = []; let page = '';
    do {
      const q = new URLSearchParams({ pageSize: size, ...(filter && { filter }), ...(page && { pageToken: page }) });
      const j = await call(`${type}/dataPoints${verb}?${q}`);
      out.push(...(j.dataPoints || [])); page = j.nextPageToken;
    } while (page && out.length < 5000);
    return out;
  };
  // Lehnt Google den Filter ab, kommen alle Werte; sync() schneidet dann selbst zu.
  try { return await get(`${type.replaceAll('-', '_')}.${field} >= "${from}"`); } catch (e) { if (e.status === 400) return get(''); throw e; }
}

const n = v => v == null || v === '' || !Number.isFinite(+v) ? null : +v, r1 = v => v == null ? null : Math.round(v * 10) / 10;
const STAGE = { DEEP: 'deep', LIGHT: 'light', REM: 'rem', AWAKE: 'awake', RESTLESS: 'awake', ASLEEP: 'light' };
export function sleepOf(p) {
  const s = p.sleep; if (!s?.interval?.endTime) return null;
  const a = +new Date(s.interval.startTime), b = +new Date(s.interval.endTime), d = day(s.interval.civilEndTime) || iso(new Date(b)), zero = +new Date(d + 'T00:00');
  const o = { deep: 0, light: 0, rem: 0, awake: 0 }, rel = t => Math.round((t - zero) / 6e4);
  for (const x of s.summary?.stagesSummary || []) if (STAGE[x.type]) o[STAGE[x.type]] += n(x.minutes) || 0;
  const asleep = n(s.summary?.minutesAsleep) ?? o.deep + o.light + o.rem;
  if (!asleep) return null;
  return { d, v: { asleep, ...o, awake: o.awake || n(s.summary?.minutesAwake) || 0, bed: rel(a), up: rel(b),
    seg: (s.stages || []).filter(x => STAGE[x.type]).map(x => [STAGE[x.type], rel(+new Date(x.startTime)), Math.max(1, Math.round((new Date(x.endTime) - new Date(x.startTime)) / 6e4))]) } };
}
export function workoutOf(p) {
  const e = p.exercise; if (!e?.interval?.startTime) return null;
  const a = +new Date(e.interval.startTime), b = +new Date(e.interval.endTime), m = e.metricsSummary || {};
  return { id: 'g' + a, start: a, d: day(e.interval.civilStartTime) || iso(new Date(a)), type: e.exerciseType || '', min: Math.round((parseFloat(e.activeDuration) || (b - a) / 1000) / 60), hr: n(m.averageHeartRateBeatsPerMinute), kcal: n(m.caloriesKcal) };
}
// Pulsmessungen der letzten Stunden, neueste zuletzt. So frisch wie der letzte Abgleich zwischen Armband und Google-Health-App.
export async function recentPulse(hours = 3) {
  const from = new Date(Date.now() - hours * 36e5), out = []; let page = '';
  do {
    const q = new URLSearchParams({ pageSize: 10000, filter: `heart_rate.sample_time.physical_time >= "${from.toISOString()}"`, ...(page && { pageToken: page }) }), j = await call('heart-rate/dataPoints?' + q);
    for (const p of j.dataPoints || []) { const t = +new Date(p.heartRate?.sampleTime?.physicalTime), b = n(p.heartRate?.beatsPerMinute); if (t >= +from && b) out.push([t, b]); }
    page = j.nextPageToken;
  } while (page && out.length < 20000);
  return out.sort((a, b) => a[0] - b[0]);
}
const sum = v => Object.values(v || {}).reduce((a, x) => a + (n(x) || 0), 0);

// Workouts werden immer 30 Tage zurück geladen, damit auch später Gelöschtes auffällt.
export async function sync(from, to) {
  const back = add(to, -30) < from ? add(to, -30) : from;
  const days = {}, workouts = [], failed = [], put = (d, o) => { if (d && d >= from && d <= to) days[d] = { ...days[d], ...o }; };
  const roll = (name, type, key, k, f) => [name, async () => { for (const p of await rollup(type, from, to)) if (p[key]) put(day(p.civilStartTime), { [k]: f(p[key]) }); }];
  const daily = (name, type, key, k, field, f = r1) => [name, async () => { for (const p of await list(type, 'date', from, 1000)) { const v = n(p[key]?.[field]); if (v != null) put(day(p[key].date), { [k]: f(v) }); } }];
  const jobs = [
    roll('Schritte', 'steps', 'steps', 'steps', v => n(v.countSum)),
    roll('Strecke', 'distance', 'distance', 'km', v => Math.round(n(v.millimetersSum) / 1e4) / 100),
    roll('Aktive Kalorien', 'active-energy-burned', 'activeEnergyBurned', 'kcal', v => Math.round(n(v.kcalSum))),
    roll('Aktivzonenminuten', 'active-zone-minutes', 'activeZoneMinutes', 'azm', sum),
    daily('Ruhepuls', 'daily-resting-heart-rate', 'dailyRestingHeartRate', 'rhr', 'beatsPerMinute'),
    daily('HRV', 'daily-heart-rate-variability', 'dailyHeartRateVariability', 'hrv', 'averageHeartRateVariabilityMilliseconds'),
    daily('Sauerstoffsättigung', 'daily-oxygen-saturation', 'dailyOxygenSaturation', 'spo2', 'averagePercentage'),
    daily('Atemfrequenz', 'daily-respiratory-rate', 'dailyRespiratoryRate', 'resp', 'breathsPerMinute'),
    daily('Hauttemperatur', 'daily-sleep-temperature-derivations', 'dailySleepTemperatureDerivations', 'temp', 'nightlyTemperatureCelsius', v => Math.round(v * 100) / 100),
    daily('VO2max', 'daily-vo2-max', 'dailyVo2Max', 'vo2', 'vo2Max'),
    ['Gewicht', async () => { for (const p of await list('weight', 'sample_time.civil_time', from + 'T00:00:00', 1000)) { const w = p.weight, t = w?.sampleTime; if (n(w?.weightGrams)) put(day(t?.civilTime) || t?.physicalTime?.slice(0, 10), { weight: r1(w.weightGrams / 1000) }); } }],
    // reconcile führt doppelte Nächte und Workouts aus mehreren Quellen zusammen
    ['Schlaf', async () => { for (const p of await list('sleep', 'interval.civil_end_time', from + 'T00:00:00', 25, ':reconcile')) { const s = sleepOf(p); if (s && s.v.asleep > (days[s.d]?.sleep?.asleep || 0)) put(s.d, { sleep: s.v }); } }],
    ['Workouts', async () => { for (const p of await list('exercise', 'interval.civil_start_time', back + 'T00:00:00', 25, ':reconcile')) { const w = workoutOf(p); if (w && w.d >= back && w.d <= to) workouts.push(w); } }]];
  const res = await Promise.allSettled(jobs.map(j => j[1]()));
  res.forEach((r, i) => { if (r.status === 'rejected') { console.warn(jobs[i][0], r.reason); failed.push(jobs[i][0]); } });
  if (failed.length === jobs.length) throw res[0].reason;
  return { days, workouts, failed, back };
}
