// Liest den Export aus Apple Health (Export.zip oder Export.xml) direkt auf dem Gerät, Stück für Stück, weil die Datei sehr groß sein kann.
const Q = 'HKQuantityTypeIdentifier', attr = l => { const o = {}; for (const m of l.matchAll(/(\w+)="([^"]*)"/g)) o[m[1]] = m[2]; return o; };
const time = s => +new Date(s.replace(' ', 'T').replace(' ', '').replace(/(\d\d)(\d\d)$/, '$1:$2'));
const STAGE = { Core: 'light', Deep: 'deep', REM: 'rem', Unspecified: 'light', '': 'light' };
// Herzfrequenzvariabilität fehlt absichtlich: Apple misst SDNN, Fitbit RMSSD, die Werte sind nicht vergleichbar.
const SUMS = { StepCount: ['steps', () => 1], DistanceWalkingRunning: ['km', u => u === 'mi' ? 1.609344 : u === 'm' ? .001 : 1], ActiveEnergyBurned: ['kcal', u => u === 'kJ' ? 1 / 4.184 : 1] };
const LAST = { RestingHeartRate: ['rhr', () => 1], BodyMass: ['weight', u => u === 'lb' ? .45359237 : 1], VO2Max: ['vo2', () => 1] };
const AVG = { OxygenSaturation: ['spo2', 100], RespiratoryRate: ['resp', 1] };

export function collector() {
  const sums = {}, days = {}, avg = {}, sleep = {}, workouts = []; let w = null;
  const D = d => days[d] ??= {};
  function line(l) {
    if (l.includes('<WorkoutStatistics') && w) { const a = attr(l); if (a.type === Q + 'HeartRate') w.hr = Math.round(+a.average) || null; if (a.type === Q + 'ActiveEnergyBurned') w.kcal = Math.round(+a.sum) || null; return; }
    if (l.includes('<Workout ')) { const a = attr(l), s = time(a.startDate); w = { id: 'a' + s, start: s, d: a.startDate.slice(0, 10), type: a.workoutActivityType.replace('HKWorkoutActivityType', ''), min: Math.round(+a.duration || (time(a.endDate) - s) / 6e4), hr: null, kcal: null }; workouts.push(w); return; }
    if (!l.includes('<Record ')) return;
    const a = attr(l), k = a.type?.replace(Q, ''), d = a.startDate?.slice(0, 10), v = +a.value;
    if (SUMS[k] && v) { const [n, f] = SUMS[k], o = ((sums[n] ??= {})[d] ??= {}); o[a.sourceName] = (o[a.sourceName] || 0) + v * f(a.unit); }
    else if (LAST[k] && v) { const [n, f] = LAST[k]; D(d)[n] = Math.round(v * f(a.unit) * 10) / 10; }
    else if (AVG[k] && v) { const [n, f] = AVG[k], o = ((avg[n] ??= {})[d] ??= [0, 0]); o[0] += v * f; o[1]++; }
    else if (k === 'HKCategoryTypeIdentifierSleepAnalysis') {
      const s = a.value.replace('HKCategoryValueSleepAnalysis', ''), st = s === 'Awake' ? 'awake' : s.startsWith('Asleep') ? STAGE[s.slice(6)] : null;
      if (st) (sleep[a.sourceName] ??= []).push([st, time(a.startDate), time(a.endDate), a.endDate.slice(0, 10)]);
    }
  }
  function done() {
    // iPhone und Armband zählen dieselben Schritte. shortcut: pro Tag zählt nur die stärkste Quelle; genauer erst mit Abgleich nach Uhrzeit.
    for (const n in sums) for (const d in sums[n]) { const m = Math.max(...Object.values(sums[n][d])); D(d)[n] = n === 'km' ? Math.round(m * 100) / 100 : Math.round(m); }
    for (const n in avg) for (const d in avg[n]) D(d)[n] = Math.round(avg[n][d][0] / avg[n][d][1] * 10) / 10;
    for (const src in sleep) {
      const nights = []; let end = -1e15;
      for (const x of sleep[src].sort((a, b) => a[1] - b[1])) { if (x[1] - end > 2 * 36e5) nights.push([]); nights.at(-1).push(x); end = Math.max(end, x[2]); }
      for (const g of nights) {
        const d = g.at(-1)[3], zero = +new Date(d + 'T00:00'), o = { deep: 0, light: 0, rem: 0, awake: 0 }, rel = t => Math.round((t - zero) / 6e4);
        for (const [s, a, b] of g) o[s] += (b - a) / 6e4;
        for (const s in o) o[s] = Math.round(o[s]);
        const asleep = o.deep + o.light + o.rem;
        if (asleep > (D(d).sleep?.asleep || 0)) D(d).sleep = { asleep, ...o, bed: rel(g[0][1]), up: rel(end = Math.max(...g.map(x => x[2]))), seg: g.map(([s, a, b]) => [s, rel(a), Math.max(1, Math.round((b - a) / 6e4))]) };
      }
    }
    return { days, workouts };
  }
  return { line, done };
}

async function xmlStream(file) {
  if (/\.xml$/i.test(file.name)) return file.stream();
  const bad = () => new Error('Das ist kein Apple-Health-Export. Wähle die Datei Export.zip.');
  const from = Math.max(0, file.size - 65557), tail = new DataView(await file.slice(from).arrayBuffer());
  let e = tail.byteLength - 22; while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw bad();
  const off = tail.getUint32(e + 16, true);
  if (off === 0xffffffff) throw new Error('Die Datei ist zu groß zum Entpacken. Entpacke sie in „Dateien“ und wähle dann Export.xml.');
  const cd = new DataView(await file.slice(off, off + tail.getUint32(e + 12, true)).arrayBuffer());
  let best = null;
  for (let p = 0; p + 46 <= cd.byteLength && cd.getUint32(p, true) === 0x02014b50;) {
    const nl = cd.getUint16(p + 28, true), name = new TextDecoder().decode(new Uint8Array(cd.buffer, p + 46, nl)), f = { m: cd.getUint16(p + 10, true), c: cd.getUint32(p + 20, true), u: cd.getUint32(p + 24, true), o: cd.getUint32(p + 42, true) };
    // Der Name hängt von der Sprache des iPhones ab, die Hauptdatei ist immer die größte.
    if (/\.xml$/i.test(name) && !/cda/i.test(name) && (!best || f.u > best.u)) best = f;
    p += 46 + nl + cd.getUint16(p + 30, true) + cd.getUint16(p + 32, true);
  }
  if (!best) throw bad();
  const h = new DataView(await file.slice(best.o, best.o + 30).arrayBuffer()), at = best.o + 30 + h.getUint16(26, true) + h.getUint16(28, true), body = file.slice(at, at + best.c).stream();
  return best.m === 0 ? body : body.pipeThrough(new DecompressionStream('deflate-raw'));
}
export async function readApple(file, tick = () => {}) {
  const c = collector(), r = (await xmlStream(file)).pipeThrough(new TextDecoderStream()).getReader(); let rest = '', n = 0;
  for (;;) {
    const { value, done } = await r.read(); if (done) break;
    const ls = (rest + value).split('\n'); rest = ls.pop(); for (const l of ls) c.line(l);
    n += value.length; tick(Math.round(n / 1e6));
  }
  c.line(rest); const o = c.done();
  if (!Object.keys(o.days).length && !o.workouts.length) throw new Error('In der Datei waren keine Gesundheitsdaten.');
  return o;
}
