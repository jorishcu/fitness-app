// Kalender lesen (.ics oder Text aus dem Kurzbefehl) und erkennen, was davon Sport ist.
import { add, diff, dt, iso, mon, wd, MIN } from './plan.js';

const BACK = 28, AHEAD = 180;
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = h * 33 ^ s.charCodeAt(i); return (h >>> 0).toString(36); };

/* ---------- Erkennen ---------- */
const plain = s => s.toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue');
const CLUB = '(?:fc|sv|tsv|vfb|vfl|vfr|sc|ssv|tus|tura|spvgg|sg|jsg|jfg|bsc|djk|fsv|msv|rsv|esv|tsg|bv|asv|ksv|hsv|sportfreunde|eintracht|borussia|viktoria|germania)';
const OFF = /abgesagt|faellt aus|entfaellt|\bausfall\b|cancell?ed|abgebrochen/;
const NONE = new RegExp(['besprechung', 'sitzung', 'meeting', 'versammlung', '(?:mannschafts|team|kabinen|spiele|eltern)abend', 'feier', 'party', '(?:mannschafts|team|abend|mittag)essen', 'foto(?:termin|shooting)|(?:mannschafts|team)foto', 'video', 'analyse', 'physio', '\\barzt', 'massage', 'theorie', 'geburtstag',
  'schauen|gucken|zuschau|public viewing|stadionbesuch|ticket', 'fahrstunde|fahrschule|unterricht|klausur|pruefung', 'brettspiel|spielplatz|schauspiel', '^(?:treffpunkt|abfahrt|anreise|rueckfahrt)', 'trikot|waesche', '(?:gedaechtnis|fahr|sprach|bewerbungs|hunde|verkaufs|sicherheits)\\w*training'].join('|'));
const KINDS = [
  ['k', /\bgym\b|\bkraft(?:training|raum|sport|einheit)?\b|fitness|mcfit|\bstudio\b|\bpush\b|\bpull\b|\blegs?\b|legday|(?:ober|unter|ganz)koerper|\b(?:bein|brust|ruecken|arm|schulter)tag\b|workout|bankdruecken/],
  ['t', /turnier|\bcup\b|\bmasters\b/],
  ['s', new RegExp(`\\b(?:heim|auswaerts|punkt|pokal|test|freundschafts|liga|hin|rueck|nachhol|entscheidungs|relegations|trainings|hallen|fussball)?spiel(?:tag)?\\b|\\b(?:vs|gg)\\b|\\bmatch\\b|derby|\\bgegen .*\\b${CLUB}\\b|\\b${CLUB}\\b.* (?:-|–|:|gegen) \\S`)],
  ['i', /intervall|\bhiit\b|sprint/],
  ['z', /\b(?:laufen|joggen|lauf(?:training|einheit|treff)?|(?:dauer|wald)lauf|radfahren|radtour|rennrad|fahrradtour|schwimmen|cardio|crosstrainer|ergometer)\b|zone ?2/],
  ['f', /training|fussball/]];
const RANK = 'tsifkz';
export const keyOf = n => plain(n).replace(/[^a-z]+/g, ' ').trim() || plain(n).trim();
// t Turnier, s Spiel, f Fußballtraining, k Kraft, z Ausdauer, i Intervalle, - kein Sport
export function kind(name, S) {
  const id = keyOf(name); if (S.kinds && Object.hasOwn(S.kinds, id)) return S.kinds[id];
  const all = plain(name); if (OFF.test(all)) return '-';
  const text = all.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').trim() || all, mine = (S.gym || []).map(g => plain(g.n)).filter(n => n.length > 3);
  // „Training und Besprechung“ ist Training, „Besprechung vor dem Spiel“ nicht: Jeder Teil zählt für sich, der anstrengendste gewinnt.
  const got = text.split(/\s*(?:[+&;|,/]|\bund\b|\bmit\b|\bdanach\b|\banschl\S*|\binkl\S*)\s*/).filter(Boolean).map(p => NONE.test(p) ? '-' : mine.some(n => p.includes(n)) ? 'k' : KINDS.find(([, r]) => r.test(p))?.[0]).filter(t => t && t !== '-');
  return got.sort((a, b) => RANK.indexOf(a) - RANK.indexOf(b))[0] || '-';
}
// Ein Spieltermin dauert im Kalender oft drei Stunden mit Treffpunkt. Gezählt wird, was du dich wirklich bewegst.
const minutes = (t, m) => t === 's' || t === 't' ? MIN[t] : m >= 15 && m <= 180 ? m : MIN[t];
// Alle Termine mit erkannter Art, sport() nur die mit Bewegung
export const events = S => S.cal.ev.map(e => { const t = kind(e.n, S.set); return { ...e, t, min: t === '-' ? 0 : minutes(t, e.m) }; });
export const sport = S => events(S).filter(e => e.t !== '-');

/* ---------- Lesen ---------- */
const unesc = s => s.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').replace(/\s+/g, ' ').trim();
// Zeiten mit Zeitzone gelten so, wie sie dastehen. Nur Weltzeit (Z) wird umgerechnet.
function when(v) {
  const m = v?.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/); if (!m) return null;
  if (m[7]) { const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5])); return { d: iso(d), s: d.getHours() * 60 + d.getMinutes() }; }
  return { d: `${m[1]}-${m[2]}-${m[3]}`, s: m[4] ? m[4] * 60 + +m[5] : null };
}
const lasts = v => { const m = v?.match(/^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/); return m ? (m[1] || 0) * 10080 + (m[2] || 0) * 1440 + (m[3] || 0) * 60 + +(m[4] || 0) : null; };
const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
// Trifft die Wiederholung auf diesen Tag?
function hits(r, a, d) {
  const by = r.BYDAY?.split(','), n = +r.INTERVAL || 1, A = dt(a), D = dt(d), w = DAYS[D.getDay()], months = (D.getFullYear() - A.getFullYear()) * 12 + D.getMonth() - A.getMonth();
  if (r.FREQ === 'DAILY') return diff(a, d) % n === 0 && (!by || by.includes(w));
  if (r.FREQ === 'WEEKLY') return diff(mon(a), mon(d)) / 7 % n === 0 && (by || [DAYS[A.getDay()]]).includes(w);
  const day = () => { if (!by) return (r.BYMONTHDAY ? r.BYMONTHDAY.split(',').map(Number) : [A.getDate()]).includes(D.getDate()); const nth = Math.ceil(D.getDate() / 7), end = -Math.ceil((new Date(D.getFullYear(), D.getMonth() + 1, 0).getDate() - D.getDate() + 1) / 7); return by.some(b => { const [, k, x] = b.match(/^([+-]?\d+)?(\w\w)$/) || [], p = +(k || r.BYSETPOS || 0); return x === w && (!p || p === nth || p === end); }); };
  if (r.FREQ === 'MONTHLY') return months % n === 0 && day();
  return r.FREQ === 'YEARLY' && D.getMonth() === A.getMonth() && (D.getFullYear() - A.getFullYear()) % n === 0 && day();
}
export function readIcs(text, today, file = 'Kalender') {
  if (!/BEGIN:VCALENDAR/i.test(text)) return null;
  const from = add(today, -BACK), to = add(today, AHEAD), lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/), raw = []; let cur = null, deep = 0, c = file.replace(/\.(ics|ical|txt)$/i, '');
  for (const l of lines) {
    const m = l.match(/^([A-Z-]+)((?:;[^:"]*(?:"[^"]*")?[^:"]*)*):(.*)$/i); if (!m) continue; const k = m[1].toUpperCase(), v = m[3];
    if (k === 'BEGIN') { if (v === 'VEVENT') cur = { ex: [] }; else if (cur) deep++; continue; }
    if (k === 'END') { if (v === 'VEVENT') { if (cur) raw.push(cur); cur = null; deep = 0; } else if (cur) deep--; continue; }
    if (k === 'X-WR-CALNAME' && v.trim()) c = unesc(v); if (!cur || deep) continue;
    if (k === 'EXDATE') cur.ex.push(...v.split(',').map(x => when(x)?.d)); else cur[k] ??= v;
  }
  const out = new Map(), moved = new Set(raw.filter(e => e['RECURRENCE-ID']).map(e => e.UID + '|' + when(e['RECURRENCE-ID'])?.d));
  for (const e of raw) {
    const a = when(e.DTSTART), b = when(e.DTEND), n = unesc(e.SUMMARY || ''); if (!a || !n || /^CANCELLED$/i.test(e.STATUS || '')) continue;
    const m = b ? diff(a.d, b.d) * 1440 + (b.s || 0) - (a.s || 0) : lasts(e.DURATION) ?? (a.s == null ? 1440 : 60), uid = e.UID || n + a.d;
    const push = d => { if (d >= from && d <= to) { const id = hash(uid + '|' + d); out.set(id, { id, d, s: a.s, m, n: n.slice(0, 120), c: c.slice(0, 60) }); } };
    const put = d => { if (a.s == null) for (let i = 0; i < Math.min(14, Math.max(1, Math.round(m / 1440))); i++) push(add(d, i)); else push(d); };
    if (!e.RRULE || e['RECURRENCE-ID']) { put(a.d); continue; }
    const r = Object.fromEntries(e.RRULE.toUpperCase().split(';').map(x => x.split('='))), until = when(r.UNTIL)?.d, last = until && until < to ? until : to; let left = +r.COUNT || Infinity;
    for (let d = a.d, i = 0; d <= last && left > 0 && i < 15000; d = add(d, 1), i++) if (d === a.d || hits(r, a.d, d)) { left--; if (!e.ex.includes(d) && !moved.has(e.UID + '|' + d)) put(d); }
  }
  return { c: c.slice(0, 60), ev: [...out.values()] };
}
// Kurzbefehl: „Kalender“, alle Anfänge, „Ende“, alle Enden, „Titel“, alle Titel. Immer in derselben Reihenfolge.
export function readShort(text, today) {
  const m = text.trim().match(/^Kalender[ \t]*\r?\n([\s\S]*?)(?<=\n)[ \t]*Ende[ \t]*\r?\n([\s\S]*?)(?<=\n)[ \t]*Titel[ \t]*(?:\r?\n([\s\S]*))?$/i); if (!m) return null;
  const rows = s => s.split(/\r?\n/).map(x => x.trim()).filter(Boolean), [A, B, T] = m.slice(1).map(x => rows(x || '')); if (A.length !== T.length || B.length !== T.length) throw new Error('Der Kurzbefehl hat Anfänge, Enden und Titel in verschiedener Anzahl geschickt.');
  const from = add(today, -BACK), to = add(today, AHEAD), ev = [];
  T.forEach((n, i) => { const a = new Date(A[i]), b = new Date(B[i]); if (isNaN(a) || isNaN(b)) throw new Error('Die Datumsangaben im Kurzbefehl brauchen das Format ISO 8601 mit Uhrzeit.'); const d = iso(a), m = Math.round((b - a) / 6e4), s = a.getHours() * 60 + a.getMinutes(), whole = !s && m >= 1380; if (d >= from && d <= to) ev.push({ id: hash(n + A[i]), d, s: whole ? null : s, m, n: n.slice(0, 120), c: 'iPhone' }); });
  return { c: 'iPhone', ev };
}
export const readCal = (text, today, file) => readIcs(text, today, file) || readShort(text, today);
// Ein neuer Stand ersetzt denselben Kalender, andere bleiben.
export const mergeCal = (cal, neu) => ({ ...cal, ev: [...cal.ev.filter(e => e.c !== neu.c), ...neu.ev].slice(-4000), at: Date.now() });
export const cleanCal = c => ({ ev: (Array.isArray(c?.ev) ? c.ev : []).filter(e => e?.id && typeof e.n === 'string' && /^\d{4}-\d\d-\d\d$/.test(e.d)).map(e => ({ id: String(e.id), d: e.d, s: Number.isFinite(e.s) ? e.s : null, m: +e.m || 0, n: e.n, c: String(e.c || '') })), at: +c?.at || null, ...(c?.abo && { abo: String(c.abo) }), ...(c?.err && { err: true }) });
