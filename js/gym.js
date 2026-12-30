// Auswertung fürs Gym. Reine Funktionen, gerechnet wird immer mit einzelnen Sätzen.
const key = s => String(s).trim().toLowerCase().replace(/\s+/g, ' ');
export const same = (a, b) => key(a) === key(b);
// Alte Einträge stehen als „2 Sätze mit 8 Wiederholungen“ da, neue Satz für Satz
export const setsOf = (x, ex) => x.sets.filter(s => same(s.ex, ex) && s.reps > 0).flatMap(s => Array.from({ length: s.n || 1 }, () => ({ kg: +s.kg || 0, reps: +s.reps })));
export const exOfLog = x => { const o = []; for (const s of x.sets) if (s.reps > 0 && !o.some(e => same(e, s.ex))) o.push(s.ex); return o; };
const better = (a, b) => a.kg - b.kg || a.reps - b.reps;
export const top = l => l.reduce((a, s) => !a || better(s, a) > 0 ? s : a, null);
// Alle Trainings mit dieser Übung, das älteste zuerst. rec: besser als jedes Mal davor.
export function history(log, ex) {
  let best = null;
  return log.filter(x => x.t === 'k').map(x => ({ id: x.id, d: x.d, foc: x.foc, sets: setsOf(x, ex) })).filter(x => x.sets.length).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0)
    .map(x => { const t = top(x.sets), rec = !!best && better(t, best) > 0; if (!best || rec) best = t; return { ...x, top: t, rec }; });
}
const num = v => v.toLocaleString('de-DE', { maximumFractionDigits: 2 });
export const show = s => s.kg ? `${num(s.kg)} kg × ${s.reps}` : `${s.reps} Wdh.`;
// „82 kg × 8, 8“ und bei wechselndem Gewicht „82 kg × 8, 84 kg × 6“
export const showSets = l => { let kg = null; const t = l.map(s => { const r = s.kg === kg ? `${s.reps}` : s.kg ? show(s) : `${s.reps}`; kg = s.kg; return r; }).join(', '); return l.some(s => s.kg) ? t : t + ' Wdh.'; };
// Unterschied zwischen zwei besten Sätzen. n: Vorzeichen für die Farbe.
export function delta(a, b) {
  const kg = Math.round((b.kg - a.kg) * 100) / 100, r = b.reps - a.reps, v = kg || r, sign = v > 0 ? '+' : '−';
  return v ? { n: Math.sign(v), t: `${sign}${num(Math.abs(v))} ${kg ? 'kg' : 'Wdh.'}` } : { n: 0, t: 'gleich' };
}
export const moved = x => x.sets.reduce((a, s) => a + (s.n || 1) * (s.reps || 0) * (+s.kg || 0), 0);
export const parse = s => { const v = parseFloat(String(s ?? '').trim().replace(',', '.')); return Number.isFinite(v) && v >= 0 ? v : null; };
