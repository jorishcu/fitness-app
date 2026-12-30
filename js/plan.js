// Trainingswoche: der eigene Gym-Plan, die selbst gebaute Woche und Termine aus dem Kalender. Reine Funktionen.
export const DAY = 864e5, WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], WL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const dt = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c, 12); };
export const add = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
export const diff = (a, b) => Math.round((dt(b) - dt(a)) / DAY), wd = s => dt(s).getDay(), mon = s => add(s, -((wd(s) + 6) % 7));
export const fmt = s => dt(s).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });

const ex = (...a) => a.map(([ex, n, reps]) => ({ ex, n, reps }));
// gym: eigene Einheiten. week: Wochentag (0 = Sonntag) zu Einheiten, dazu z, i, f. k steht für Gym, egal welche Einheit. alt: einzelne Termine verschoben (Datum) oder ausgelassen (''). kinds: gemerkte Korrekturen am Kalender.
export const DEF = { hf: 195, sleep: 480, steps: 10000, client: '', zmin: 45, alt: {}, kinds: {},
  gym: [{ id: 'g1', n: 'Unterkörper', ex: ex(['Kniebeuge', 4, 6], ['Rumänisches Kreuzheben', 3, 8], ['Bulgarische Kniebeuge', 3, 8], ['Nordic Curls', 3, 5], ['Wadenheben', 3, 12]) },
    { id: 'g2', n: 'Oberkörper', ex: ex(['Bankdrücken', 4, 6], ['Klimmzüge', 4, 8], ['Schulterdrücken', 3, 8], ['Rudern', 3, 10], ['Rumpf', 3, 12]) }],
  week: { 0: ['g2'], 1: ['g1', 'z'], 2: [], 3: ['g2', 'i'], 4: [], 5: ['g1', 'z'], 6: [] } };
export const N = { k: 'Gym', z: 'Zone 2', i: 'Intervalle', f: 'Fußballtraining', s: 'Spiel', t: 'Turnier' }, MIN = { k: 70, z: 45, i: 40, f: 90, s: 90, t: 120 };
// Anstrengung von 1 bis 10. Minuten mal Anstrengung ergibt die Belastung, so zählt ein Spiel mehr als ein Training.
export const RPE = { k: 5, z: 3, i: 8, f: 6, s: 8, t: 8 }, load = x => x.min * (x.rpe || RPE[x.t]);
export const hard = x => { const r = x.rpe || RPE[x.t]; return r <= 3 ? 'leicht' : r <= 5 ? 'mittel' : r <= 7 ? 'anstrengend' : 'sehr hart'; };
export const ball = t => t === 'f' || t === 's' || t === 't', cls = t => ball(t) ? 'f' : t;
export const lab = x => x.t === 'k' ? x.foc || 'Gym' : x.t === 'z' ? x.min + ' min Zone 2' : N[x.t];

/* Gym-Plan als Text: Überschrift, darunter eine Übung pro Zeile, Leerzeile vor der nächsten Einheit */
const num = s => +String(s).replace(',', '.');
export function exercise(line) {
  let s = line.replace(/^\s*(?:[-–•*·]|\d+[.)](?=\s))\s*/, ''), n = 3, reps = 10, to = null, kg = null, known = false;
  s = s.replace(/(\d+(?:[.,]\d+)?)\s*(?:kg|kilo)\b/i, (_, v) => { kg = num(v); known = true; return ' '; });
  s = s.replace(/(\d+)\s*(?:x|×|\*|sätze?(?:\s*(?:à|a|mit|x|×|je|von))?)\s*(\d+)?(?:\s*(?:-|–|bis)\s*(\d+))?\s*(?:wiederholungen|wdh\.?|reps?\b)?/i, (_, a, b, c) => { n = +a; if (b) reps = +b; if (c > reps) to = +c; known = true; return ' '; });
  s = s.replace(/[@:,;()]+/g, ' ').replace(/\s+[-–]\s*$|^\s*[-–]\s+/g, ' ').replace(/\s+/g, ' ').trim();
  return s ? { x: { ex: s.slice(0, 60), n: Math.min(20, Math.max(1, n)), reps: Math.min(100, Math.max(1, reps)), ...(to && { to: Math.min(100, to) }), ...(kg && { kg }) }, known } : null;
}
export function readGym(text, old = []) {
  const out = []; let gap = true;
  for (const l of text.split(/\r?\n/)) {
    if (!l.trim()) { gap = true; continue; }
    const e = exercise(l); if (!e) continue;
    if (!e.known && (gap || /:\s*$/.test(l))) out.push({ n: l.replace(/:\s*$/, '').replace(/^\s*[#*•-]+\s*/, '').trim().slice(0, 40), ex: [] });
    else { if (!out.length) out.push({ n: 'Gym', ex: [] }); out.at(-1).ex.push(e.x); }
    gap = false;
  }
  // Gleicher Name behält seinen Platz in der Woche, eine umbenannte Einheit auch
  const used = new Set(), by = f => { const o = old.find(o => !used.has(o.id) && f(o)); if (o) used.add(o.id); return o?.id; }, list = out.filter(x => x.n).slice(0, 12), ids = list.map(x => by(o => o.n.toLowerCase() === x.n.toLowerCase()));
  return list.map((x, i) => ({ id: ids[i] || by(o => old.indexOf(o) === i) || 'g' + Math.random().toString(36).slice(2, 8), ...x }));
}
export const exText = e => `${e.ex} ${e.n}x${e.reps}${e.to ? '-' + e.to : ''}${e.kg ? ` ${String(e.kg).replace('.', ',')} kg` : ''}`;
export const gymText = gym => gym.map(g => [g.n, ...g.ex.map(exText)].join('\n')).join('\n\n');

/* Was steht in dieser Woche an? cal: Sporttermine aus dem Kalender */
export function plan(today, S, log, cal = []) {
  const m = mon(today), W = [0, 1, 2, 3, 4, 5, 6].map(n => add(m, n)), by = d => log.filter(x => x.d === d), all = [];
  const item = (x, d) => { const to = S.alt[x.key]; if (to !== '') all.push({ ...x, d: W.includes(to) ? to : d }); };
  for (const d of W) {
    const codes = S.week[wd(d)] || [], ev = cal.filter(e => e.d === d), isGym = c => c === 'k' || S.gym.some(g => g.id === c), gym = codes.some(isGym);
    for (const c of codes) {
      if (!isGym(c) && (!N[c] || c === 'f' && ev.some(e => ball(e.t)))) continue;
      item({ ...(isGym(c) ? { t: 'k', foc: null, min: MIN.k, at: ev.find(e => e.t === 'k')?.s } : { t: c, min: c === 'z' ? S.zmin : MIN[c] }), key: d + '|' + c }, d);
    }
    // Ob Push oder Pull entscheidet sich erst im Gym. „Gym“ im Kalender meint die Einheit, die an dem Tag ohnehin im Plan steht.
    for (const e of ev) if (e.t !== 'k' || !gym) item({ t: e.t, min: e.min, at: e.s, name: e.n, cal: true, ...(e.t === 'k' && { foc: null }), key: d + '|c' + e.id }, d);
  }
  // Erledigtes am selben Tag abhaken
  const open = new Set(all), wk = log.filter(x => x.d >= m && x.d <= W[6]), take = f => y => { const x = [...open].find(x => cls(x.t) === cls(y.t) && f(x, y)); open.delete(x); return !x; };
  wk.filter(take((x, y) => x.d === y.d));
  const P = Object.fromEntries(W.map(d => [d, [...open].filter(x => x.d === d && (d >= today || x.cal)).sort((a, b) => (a.at ?? 1e4) - (b.at ?? 1e4))]));
  const cnt = (l, k) => l.filter(x => cls(x.t) === k).length, min = l => l.filter(x => x.t === 'z').reduce((a, x) => a + x.min, 0), c = { k: cnt(wk, 'k'), i: cnt(wk, 'i'), f: cnt(wk, 'f'), z: min(wk) };
  return { m, W, P, c, t: { k: Math.max(c.k, cnt(all, 'k')), i: Math.max(c.i, cnt(all, 'i')), f: Math.max(c.f, cnt(all, 'f')), z: Math.max(c.z, min(all)) }, by, moved: Object.keys(S.alt).some(k => W.includes(k.slice(0, 10))) };
}

const LEG = /knie|squat|bein|kreuzheb|deadlift|ausfallschritt|lunge|waden|nordic|curls? liegend|leg|unterkörper/i;
export function why(today, S, log, cal, ready, R) {
  const a = [], { t, c, P } = R, td = P[today], tom = add(today, 1), yes = add(today, -1), has = ty => td.some(x => x.t === ty), big = l => l.find(x => x.t === 's' || x.t === 't');
  const legs = has('k') && S.gym.some(g => LEG.test(g.n) || g.ex.some(e => LEG.test(e.ex))), next = big(cal.filter(e => e.d === tom)), last = big([...log, ...cal].filter(e => e.d === yes));
  if (ready === 0) a.push('Deine Erholungswerte sprechen für Pause, deshalb heute höchstens locker.');
  if (next) a.push(`Morgen ist ${N[next.t]}. ${legs ? 'Lass schwere Beinübungen heute weg oder verschieb die Einheit.' : 'Halt dir die Beine frisch.'}`);
  if (last) a.push(`Gestern war ${N[last.t]}. ${legs || has('i') ? 'Deine Beine brauchen vielleicht noch einen Tag.' : 'Lockere Bewegung reicht heute.'}`);
  if (has('k') && td.some(x => ball(x.t))) a.push(`Gym und ${N[td.find(x => ball(x.t)).t]} fallen heute zusammen. Du kannst Gym im Wochenplan verschieben.`);
  if (has('k')) a.push(`Gym: ${c.k} von ${t.k} Einheiten geschafft.`);
  if (has('z')) a.push(`Zone 2: diese Woche noch ${t.z - c.z} min offen.`);
  const z = R.W.find(d => d > today && P[d].length);
  if (!td.length) a.push(z ? `Weiter geht es am ${WL[wd(z)]} mit ${P[z].map(lab).join(' und ')}.` : t.k + t.i + t.f + t.z ? 'Für diese Woche steht nichts mehr an.' : 'Für diese Woche ist nichts geplant. Unter „Training“ baust du dir deine Woche.');
  return a;
}
