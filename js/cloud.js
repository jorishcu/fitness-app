// Abgleich zwischen Geräten über ein eigenes, privates GitHub-Repository. Dort legt auch der Kurzbefehl die Apple-Health-Werte ab.
import { clean, prune, KEEP } from './data.js';
import { mergeCal, readCal, readIcs } from './calendar.js';
import { iso } from './plan.js';

const KEY = 'fit.gh', FILE = 'daten.json';
export const link = () => { try { const c = JSON.parse(localStorage.getItem(KEY)); return c?.repo && c.token ? c : null; } catch { return null; } };
export const unlink = () => localStorage.removeItem(KEY);

async function gh(c, path, { raw, body } = {}) {
  const r = await fetch(`https://api.github.com/repos/${c.repo}${path}`, { method: body ? 'PUT' : 'GET', cache: 'no-store', headers: { Authorization: 'Bearer ' + c.token, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' }, body: body && JSON.stringify(body) });
  if (r.ok) return raw ? r.text() : r.json();
  throw Object.assign(new Error({ 401: 'Der Schlüssel ist ungültig oder abgelaufen.', 403: 'Der Schlüssel darf in diesem Repository nicht schreiben.', 404: 'Repository nicht gefunden. Prüf den Namen und ob der Schlüssel dafür gilt.' }[r.status] || 'GitHub antwortet mit Fehler ' + r.status + '.'), { status: r.status });
}
export async function connect(repo, token) {
  const c = { repo, token }, info = await gh(c, '');
  if (!info.private) throw new Error('Dieses Repository ist öffentlich. Deine Gesundheitsdaten brauchen ein privates.');
  localStorage.setItem(KEY, JSON.stringify(c));
}

// Abo-Link für den Kalender ablegen. Ein kleiner Dienst im Daten-Repository holt ihn dann ab, der Browser selbst darf das nicht.
export async function saveFeed(url) {
  const c = link(), miss = e => { if (e.status === 404) return null; throw e; };
  if (url && !await gh(c, '/contents/.github/workflows/kalender.yml').catch(miss)) throw new Error('In deinem Daten-Repository fehlt noch der Dienst, der den Kalender abholt.');
  const old = await gh(c, '/contents/kalender.url').catch(miss);
  await gh(c, '/contents/kalender.url', { body: { message: 'Kalender-Abo', content: b64(url + '\n'), ...(old && { sha: old.sha }) } });
}
// Gym-Ankunft: Der Kurzbefehl schreibt nur das Wort „Gym“ als Kommentar an einen Stand im Daten-Repository. Die Uhrzeit setzt GitHub.
export async function visitUrl() {
  const c = link(), [h] = await gh(c, '/commits?per_page=1');
  return `https://api.github.com/repos/${c.repo}/commits/${h.sha}/comments`;
}
export async function fetchVisits(c = link()) {
  const all = []; for (let p = 1, n = 100; n === 100; p++) { const l = await gh(c, `/comments?per_page=100&page=${p}`); n = l.length; all.push(...l); }
  return all.filter(x => /^\s*gym/i.test(x.body)).map(x => ({ id: 'gh' + x.id, at: Date.parse(x.created_at), ...(/ende|verlass/i.test(x.body) && { out: 1 }) })).filter(v => v.at > Date.now() - KEEP);
}
// Bei jedem Eintrag gewinnt die neuere Fassung. del: Zeitpunkt des Löschens, negativ heißt wiederhergestellt.
export function merge(a, b) {
  const del = { ...a.del }, log = new Map(), u = x => x.u || 0;
  for (const k in b.del) if (Math.abs(b.del[k]) > Math.abs(del[k] || 0)) del[k] = b.del[k];
  for (const x of [...a.log, ...b.log]) if (!log.has(x.id) || u(x) > u(log.get(x.id))) log.set(x.id, x);
  const src = (p, q) => { const [o, n] = (q.at || 0) > (p.at || 0) ? [p, q] : [q, p], days = { ...o.days }; for (const d in n.days) days[d] = { ...days[d], ...n.days[d] }; const gone = { ...p.gone }; for (const k in q.gone) if (Math.abs(q.gone[k]) > Math.abs(gone[k] || 0)) gone[k] = q.gone[k];
    return { days, workouts: [...new Map([...o.workouts, ...n.workouts].map(w => [w.id, w])).values()].filter(w => !(gone[w.id] > 0)), at: n.at, ...(Object.keys(gone).length && { gone }) }; };
  return { set: u(b.set) > u(a.set) ? b.set : a.set, log: [...log.values()].filter(x => !(del[x.id] > 0 && del[x.id] >= u(x))), del, seen: a.seen > b.seen ? a.seen : b.seen, cal: (b.cal.at || 0) > (a.cal.at || 0) ? b.cal : a.cal, google: src(a.google, b.google), apple: src(a.apple, b.apple), own: src(a.own, b.own), visits: [...new Map([...a.visits, ...b.visits].map(v => [v.id, v])).values()] };
}
// Feste Reihenfolge, sonst sähen gleiche Stände verschieden aus und die Geräte würden endlos hin und her schreiben.
const sorted = v => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
export const canon = S => { const by = (a, b) => a.id < b.id ? -1 : 1, w = s => ({ ...s, workouts: [...s.workouts].sort(by) }); return JSON.stringify(sorted({ ...S, log: [...S.log].sort(by), cal: { ...S.cal, ev: [...S.cal.ev].sort(by) }, google: w(S.google), apple: w(S.apple), visits: [...S.visits].sort(by) })); };
const b64 = s => { const b = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < b.length; i += 32768) o += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(o); };

const KEYS = { schritte: 'steps', strecke: 'km', energie: 'kcal', ruhepuls: 'rhr', gewicht: 'weight' }, MON = ['jan', 'feb', 'mär', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez'];
function dayIn(l) {
  let m = l.match(/^(\d{4})-(\d\d)-(\d\d)/); if (m) return m[0];
  m = l.match(/^(\d{1,2})\.\s?(\d{1,2}|[a-zä]+)\.?\s?(\d{4})\b/i); if (!m) return null;
  const mo = +m[2] || MON.indexOf(m[2].slice(0, 3).toLowerCase()) + 1; return mo ? `${m[3]}-${String(mo).padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
}
const number = l => { const s = l.match(/^[\d.,]+/)?.[0]; return s ? +(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s) : NaN; };
// Text aus dem Kurzbefehl: Name des Werts, darunter alle Tage, darunter alle Zahlen in derselben Reihenfolge.
export function readShortcut(text) {
  const days = {}; let k = null, ds = [], vs = [];
  const flush = () => { if (k && ds.length === vs.length) ds.forEach((d, i) => { if (vs[i] > 0) (days[d] ??= {})[k] = k === 'steps' || k === 'kcal' ? Math.round(vs[i]) : Math.round(vs[i] * 100) / 100; }); ds = []; vs = []; };
  for (const l of text.split(/\r?\n/).map(x => x.trim()).filter(Boolean)) {
    const key = KEYS[l.toLowerCase().replace(/[^a-z]/g, '')], d = dayIn(l), v = number(l);
    if (key) { flush(); k = key; } else if (d) ds.push(d); else if (Number.isFinite(v)) vs.push(v);
  }
  flush(); return days;
}

export async function cloudSync(S, again = true) {
  const c = link(), list = p => gh(c, p).catch(e => { if (e.status === 404) return []; throw e; });
  const root = await list('/contents/'), file = root.find(f => f.name === FILE), text = file ? await gh(c, '/contents/' + FILE, { raw: true }) : null;
  const M = text ? merge(S, clean(JSON.parse(text))) : structuredClone(S);
  if (root.some(f => f.name === 'apple' && f.type === 'dir')) {
    const neu = (await list('/contents/apple')).map(f => f.name).filter(n => n > M.seen).sort().slice(-30);
    for (const n of neu) {
      const txt = await gh(c, '/contents/apple/' + encodeURIComponent(n), { raw: true });
      // Ein kaputter Kalender darf den Abgleich der übrigen Daten nicht aufhalten
      let cal = null; try { cal = readCal(txt, iso(new Date())); } catch (e) { console.warn('Kalender', e); } if (cal) { M.cal = mergeCal(M.cal, cal); M.seen = n; continue; }
      const days = readShortcut(txt); for (const d in days) M.apple.days[d] = { ...M.apple.days[d], ...days[d] }; if (Object.keys(days).length) M.apple.at = Date.now(); M.seen = n; }
  }
  // Fehlt hier etwas, bleibt der alte Stand. Der übrige Abgleich soll daran nicht hängen.
  M.visits = await fetchVisits(c).catch(() => M.visits);
  if (!M.set.abo && M.cal.abo) { const { abo, err, ...k } = M.cal; M.cal = { ...k, ev: k.ev.filter(e => e.c !== 'Abo'), at: Date.now() }; }
  if (M.set.abo && root.some(f => f.name === 'kalender' && f.type === 'dir')) {
    const l = await list('/contents/kalender'), f = l.find(x => x.name === 'abo.ics'), err = l.some(x => x.name === 'fehler.txt');
    // Auch ohne Änderung einmal pro Woche neu lesen, sonst laufen wöchentliche Trainings irgendwann aus
    if (f && (f.sha !== M.cal.abo || Date.now() - M.cal.at > 6048e5)) { const r = readIcs(await gh(c, '/contents/kalender/abo.ics', { raw: true }), iso(new Date())); if (r) M.cal = { ...mergeCal(M.cal, { ...r, c: 'Abo', ev: r.ev.map(e => ({ ...e, c: 'Abo' })) }), abo: f.sha }; }
    if (err !== !!M.cal.err) { const { err: _, ...k } = M.cal; M.cal = { ...k, ...(err && { err }), at: Date.now() }; }
  }
  const out = canon(prune(M));
  if (out !== text) try { await gh(c, '/contents/' + FILE, { body: { message: 'Abgleich', content: b64(out), ...(file && { sha: file.sha }) } }); } catch (e) { if (again && (e.status === 409 || e.status === 422)) return cloudSync(M, false); throw e; }
  return M;
}
