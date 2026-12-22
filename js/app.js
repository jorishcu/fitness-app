import { WD, WL, N, MIN, iso, dt, add, diff, wd, mon, fmt, phase, plan, lab, why } from './plan.js';
import { load, save, clean, merged, sessions, readiness, val, span, mean, e1rm } from './data.js';
import { chart, spark, night, clock, esc, STG } from './charts.js';
import { login, takeLogin, token, forget, sync, home } from './google.js';
import { readApple } from './apple.js';
import { link, unlink, connect, cloudSync, merge } from './cloud.js';
import { demo } from './demo.js';

const $ = q => document.querySelector(q), now = () => iso(new Date());
let S = load(), isDemo = false, view = 'heute', metric = 'steps', range = 30, sel = null, exSel = null, busy = '', edit = null, t0, tc, syncing = false;
const FOC = ['Unterkörper', 'Oberkörper', 'Ganzkörper'], PH = ['Winterpause', 'Vorbereitung', 'Saison'];
const EX = {
  Unterkörper: [['Kniebeuge', 4, 6], ['Rumänisches Kreuzheben', 3, 8], ['Bulgarische Kniebeuge', 3, 8], ['Nordic Curls', 3, 5], ['Wadenheben', 3, 12]],
  Oberkörper: [['Bankdrücken', 4, 6], ['Klimmzüge', 4, 8], ['Schulterdrücken', 3, 8], ['Rudern', 3, 10], ['Rumpf', 3, 12]],
  Ganzkörper: [['Kniebeuge', 3, 6], ['Bankdrücken', 3, 6], ['Rudern', 3, 10]] };
const hm = m => m == null ? '' : Math.round(m) < 60 ? Math.round(m) + ' min' : Math.floor(Math.round(m) / 60) + ' h ' + String(Math.round(m) % 60).padStart(2, '0'), de = (v, n = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: n });
const M = {
  steps: ['Schritte', 'var(--a)', v => de(v), 'bar'], sleep: ['Schlaf', 'var(--s)', hm, 'bar'], rhr: ['Ruhepuls', 'var(--h)', v => de(v) + ' bpm', 'line'], hrv: ['HRV', 'var(--h)', v => de(v) + ' ms', 'line'],
  azm: ['Aktivzonen', 'var(--a)', v => de(v) + ' min', 'bar'], kcal: ['Aktive Kalorien', 'var(--a)', v => de(v) + ' kcal', 'bar'], km: ['Strecke', 'var(--a)', v => de(v, 1) + ' km', 'bar'], weight: ['Gewicht', 'var(--ink)', v => de(v, 1) + ' kg', 'line'],
  vo2: ['VO2max', 'var(--h)', v => de(v, 1), 'line'], spo2: ['Sauerstoff', 'var(--h)', v => de(v, 1) + ' %', 'line'], resp: ['Atemfrequenz', 'var(--h)', v => de(v, 1) + '/min', 'line'] };
const TY = [['z', 'Zone 2'], ['k', 'Kraft'], ['f', 'Fußball'], ['i', 'Intervalle']], cls = t => t === 's' ? 'f' : t;

const say = (t, undo) => { const e = $('#stat'); clearTimeout(t0); e.textContent = t; if (undo) { const b = document.createElement('button'); b.textContent = 'Rückgängig'; b.onclick = () => { e.textContent = ''; undo(); }; e.append(b); } if (t) t0 = setTimeout(() => e.textContent = '', 8000); };
const put = f => { f(S); if (!isDemo) try { save(S); } catch { say('Der Speicher ist voll. Das wurde nicht gesichert.'); } draw(); later(); };
const setS = f => put(s => { f(s.set); s.set.u = Date.now(); });
const later = () => { clearTimeout(tc); if (link() && !isDemo) tc = setTimeout(cloud, 3000); };
async function cloud(loud) {
  if (!link() || isDemo || syncing) return; clearTimeout(tc); syncing = true;
  try {
    const sent = JSON.stringify(S), M = await cloudSync(structuredClone(S)); if (isDemo) return;
    const changed = JSON.stringify(S) !== sent; S = merge(S, M); save(S); if (changed) later();
    if (!$('#sheet').open && !document.activeElement?.closest('main form')) draw(); if (loud) say('Abgeglichen.');
  } catch (e) { say('Abgleich fehlgeschlagen. ' + (e.status || e instanceof SyntaxError ? e.message : 'Prüf dein Internet. Deine Einträge sind auf diesem Gerät gesichert.')); }
  finally { syncing = false; }
}

/* ---------- Heute ---------- */
const pulse = (a, b) => `Puls ${Math.round(S.set.hf * a)} bis ${Math.round(S.set.hf * b)}`;
const how = x => x.t === 'k' ? EX[x.foc || 'Ganzkörper'].map(e => `${e[0]}, ${e[1]} × ${e[2]}`) : x.t === 'z' ? [pulse(.6, .7), 'Rad, Crosstrainer, Laufband mit Steigung oder locker laufen', 'Du kannst dabei noch in ganzen Sätzen reden'] : x.t === 'i' ? ['8 min locker einlaufen', '4 × 4 min hart, dazwischen 3 min locker', pulse(.85, .95) + ' in den harten Minuten', '5 min auslaufen'] : x.t === 'f' ? ['Zählt für die Woche wie ein Intervalltraining mit'] : ['Danach locker auslaufen, gut essen und schlafen'];
function ctx() {
  const t = now(), D = merged(S), L = sessions(S), r = readiness(D, t), f = S.set.feel, own = f?.d === t, v = own ? f.v : r.v ?? 1;
  return { t, D, L, r, own, v, R: plan(t, S.set, L, v), src: own ? 'du' : 'fitbit' };
}
const agoTxt = ms => { const m = Math.round((Date.now() - ms) / 6e4); return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} min` : m < 1440 ? `vor ${Math.round(m / 60)} h` : 'am ' + fmt(iso(new Date(ms))); };
const syncBar = () => `<div class="sync"><span>${busy || (S.google.at ? 'Fitbit aktualisiert ' + agoTxt(S.google.at) : S.apple.at ? 'Apple Health eingelesen ' + agoTxt(S.apple.at) : 'Noch keine Daten verbunden')}</span>${busy ? '' : S.set.client ? '<button data-a="sync">Aktualisieren</button>' : isDemo ? '' : '<button data-a="go" data-v="mehr">Verbinden</button>'}</div>`;

function week(c) {
  const { R, D, t, L } = c, W = R.W, mins = d => L.filter(x => x.d === d).reduce((a, x) => a + x.min, 0) + R.P[d].reduce((a, x) => a + (x.min || 90), 0), top = Math.max(120, ...W.map(mins)), low = 600, s = sel && W.includes(sel) ? sel : t;
  const words = d => [...L.filter(x => x.d === d).map(x => `${lab(x)}, ${x.min} min geschafft`), ...R.P[d].map(x => `${lab(x)} geplant`)];
  const line = d => { const a = words(d), z = val(D[d], 'sleep'); return `<b>${WL[wd(d)]}</b> ${esc(a.length ? a.join('; ') : d < t ? 'Kein Training' : 'Trainingsfrei')}. ${z ? hm(z) + ' geschlafen.' : ''}`; };
  return `<section><h2>Belastung und Erholung</h2><div class="wk">${W.map(d => { const z = val(D[d], 'sleep');
    return `<button data-a="day" data-v="${d}" aria-pressed="${d === s}" aria-label="${esc(line(d).replace(/<[^>]+>/g, ''))}" class="${d === t ? 'now' : ''}"><span class="up">${[...L.filter(x => x.d === d).map(x => `<i class="${cls(x.t)}" style="height:${x.min / top * 100}%"></i>`), ...R.P[d].map(x => `<i class="${cls(x.t)} plan" style="height:${(x.min || 90) / top * 100}%"></i>`)].join('')}</span><b>${WD[wd(d)]}</b><span class="dn"><i style="height:${Math.min(1, (z || 0) / low) * 100}%"></i><em style="top:${S.set.sleep / low * 100}%"></em></span></button>`; }).join('')}</div>
    <p class="wkt" aria-live="polite">${line(s)}</p><ul class="leg">${TY.filter(([k]) => W.some(d => [...R.P[d], ...L.filter(x => x.d === d)].some(x => cls(x.t) === k))).map(([k, n]) => `<li><i class="${k}"></i>${n}</li>`).join('')}<li><i class="pl"></i>geplant</li><li><i class="s"></i>Schlaf, Strich = Ziel</li></ul></section>`;
}
function rows(c, keys) {
  return `<div class="rows">${keys.map(k => { const [n, col, f] = M[k], a = span(c.D, k, c.t, 14), i = a.findLastIndex(v => v != null); if (i < 0) return ''; const m = mean(a.slice(0, i)), day = add(c.t, i - 13), d = m == null ? '' : a[i] > m * 1.02 ? 'über deinem Schnitt' : a[i] < m * .98 ? 'unter deinem Schnitt' : 'wie immer';
    return `<button data-a="metric" data-v="${k}"><span><b>${n}</b><small>${i === 13 ? (k === 'steps' || k === 'kcal' || k === 'km' || k === 'azm' ? 'bis jetzt' : d || 'heute') : fmt(day)}</small></span>${spark(a, col)}<strong>${f(a[i])}</strong></button>`; }).join('')}</div>`;
}
function heute(c) {
  const { t, R, L, r, own, v } = c, td = R.P[t], dn = L.filter(x => x.d === t), P = phase(t, S.set), reasons = why(t, S.set, L, v, R, c.src), has = Object.keys(c.D).length;
  if (!own && r.v != null) reasons.unshift(...r.why);
  const main = td[0]?.t || 'rest', slab = (x, i) => `<article class="slab ${cls(x.t)}">${i ? '' : `<p>${dt(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}, ${PH[P]}</p>`}<h1>${lab(x)}</h1>${i ? '' : `<ul>${reasons.map(y => `<li>${esc(y)}</li>`).join('')}</ul>`}<details><summary>So geht’s</summary><ul>${how(x).map(y => `<li>${y}</li>`).join('')}</ul></details><div class="act"><button class="fill" data-a="done" data-v="${i}">Erledigt</button><button data-a="log" data-v="${i}">${x.t === 'k' ? 'Mit Gewichten eintragen' : 'Eintragen'}</button></div></article>`;
  const cd = [[S.set.fb, 'Fußballtraining'], [S.set.sp, 'Spielbetrieb']].filter(x => x[0] > t).map(x => `<div><strong>${diff(t, x[0])}</strong> Tage bis ${x[1]}<small>${fmt(x[0])}</small></div>`).join('');
  return `<div class="slabs">${td.length ? td.map(slab).join('') : `<article class="slab rest"><p>${dt(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}, ${PH[P]}</p><h1>${dn.length ? 'Geschafft für heute' : 'Pause'}</h1><ul>${[...dn.map(x => `${lab(x)}, ${x.min} min`), ...reasons].map(y => `<li>${esc(y)}</li>`).join('')}</ul></article>`}</div>
  ${syncBar()}<div class="two">${week(c)}
  <section><h2>Deine Werte</h2>${has ? rows(c, ['steps', 'sleep', 'rhr', 'hrv', 'azm', 'weight']) : `<p>Hier stehen Schritte, Schlaf, Ruhepuls und mehr, sobald du dein Fitbit verbindest oder einen Apple-Health-Export einliest.</p><div class="act"><button class="fill" data-a="go" data-v="mehr">Daten verbinden</button><button data-a="demo">Mit Beispieldaten ansehen</button></div>`}</section>
  <section><fieldset class="seg"><legend>Wie fühlst du dich heute?</legend>${[[2, 'Frisch'], [1, 'Normal'], [0, 'Platt']].map(([n, l]) => `<label><input type="radio" name="feel" value="${n}" ${own && S.set.feel.v === n ? 'checked' : ''}><span>${l}</span></label>`).join('')}</fieldset><p class="mut">Deine Antwort zählt mehr als die Messwerte und passt den Plan sofort an.</p></section>
  ${cd ? `<section class="cd">${cd}</section>` : ''}</div>`;
}

/* ---------- Training ---------- */
function training(c) {
  const { t, R, L } = c, C = R.c, T = R.t, meter = (k, n, a, b, u = '') => b || a ? `<div class="met"><span>${n}</span><p><i class="${k}" style="width:${Math.min(100, a / Math.max(b, 1) * 100)}%"></i></p><b>${a} von ${b}${u}</b></div>` : '';
  const ws = Array.from({ length: 10 }, (_, i) => add(mon(t), (i - 9) * 7)), sum = TY.map(([k, name]) => ({ name, c: `var(--${k})`, v: ws.map(m => L.filter(x => cls(x.t) === k && x.d >= m && x.d <= add(m, 6)).reduce((a, x) => a + x.min, 0)) }));
  const best = {}; for (const x of S.log) for (const s of x.sets) if (s.kg > 0 && s.reps > 0) { const o = best[s.ex] ??= {}; o[x.d] = Math.max(o[x.d] || 0, e1rm(s)); }
  const exs = Object.keys(best).sort((a, b) => Object.keys(best[b]).length - Object.keys(best[a]).length), ex = exs.includes(exSel) ? exSel : exs[0], ds = ex ? Object.keys(best[ex]).sort().slice(-20) : [];
  const hs = [...L].sort((a, b) => a.d === b.d ? (a.id < b.id ? 1 : -1) : a.d < b.d ? 1 : -1);
  return `<header class="top"><h1>Training</h1><button class="fill" data-a="log">Eintragen</button></header><div class="two">
  <section><h2>Diese Woche</h2>${meter('k', 'Kraft', C.k, T.k)}${meter('z', 'Zone 2', C.z, T.z, ' min')}${meter('i', 'Intervalle', C.i, T.i)}${meter('f', 'Fußball', C.f, T.f)}</section>
  <section><h2>Wochenplan</h2><div class="days">${R.W.map(d => `<div class="${d === t ? 'now' : ''}"><b>${WD[wd(d)]} ${dt(d).getDate()}.</b><p>${L.filter(x => x.d === d).map(x => `<span class="chip ${cls(x.t)}">${esc(lab(x))}</span>`).join('')}${R.P[d].map(x => `<span class="chip pl ${cls(x.t)}">${lab(x)}</span>`).join('') || (L.some(x => x.d === d) ? '' : '<span class="mut">frei</span>')}</p>${d >= t ? `<button data-a="off" data-v="${d}" aria-pressed="${!!S.set.off[d]}">Kein Gym</button>` : ''}</div>`).join('')}</div><p class="mut">Gefüllt ist erledigt, umrandet ist der Vorschlag. Er rechnet sich nach jedem Eintrag neu.</p></section>
  <section>${chart({ title: 'Minuten pro Woche', x: ws.map(m => dt(m).getDate() + '.' + (dt(m).getMonth() + 1) + '.'), series: sum, mins: true, fmt: v => de(v), tips: ws.map((m, i) => `Ab ${fmt(m)}: ` + (sum.filter(s => s.v[i]).map(s => `${s.name} ${s.v[i]} min`).join(', ') || 'nichts eingetragen')) })}</section>
  <section>${ex ? `<label class="fld">Übung<select data-c="ex">${exs.map(e => `<option ${e === ex ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></label>` + chart({ title: 'Kraftwert', type: 'line', x: ds.map(d => dt(d).getDate() + '.' + (dt(d).getMonth() + 1) + '.'), series: [{ c: 'var(--k)', v: ds.map(d => best[ex][d]) }], fmt: v => de(v) + ' kg', tips: ds.map(d => `${fmt(d)}: ${de(best[ex][d], 1)} kg`), note: 'Geschätztes Gewicht, das du genau einmal schaffst, berechnet aus deinem besten Satz.' }) : '<h2>Kraftwerte</h2><p>Trag beim Krafttraining Gewicht und Wiederholungen ein. Dann siehst du hier, wie du bei jeder Übung stärker wirst.</p>'}</section>
  <section class="wide"><h2>Letzte Einheiten</h2>${hs.length ? `<ul class="hist">${hs.slice(0, 12).map(x => `<li><i class="${cls(x.t)}"></i><div><b>${esc(x.t === 'z' ? 'Zone 2' : lab(x))}</b>, ${x.min} min${x.hr ? `, Puls ${esc(x.hr)}` : ''}<small>${WD[wd(x.d)]}, ${fmt(x.d)}${x.from ? `, erkannt von ${x.from}` : ''}${x.note ? ', ' + esc(x.note) : ''}</small>${x.sets.length ? `<small>${x.sets.map(s => `${esc(s.ex)} ${esc(s.n)} × ${esc(s.reps)}${s.kg ? ` mit ${de(+s.kg, 1)} kg` : ''}`).join('; ')}</small>` : ''}</div><button data-a="edit" data-v="${esc(x.id)}">Ändern</button></li>`).join('')}</ul>` : '<p>Noch nichts eingetragen. Trag dein letztes Training ein, dann passt der Vorschlag gleich besser.</p>'}</section></div>`;
}

/* ---------- Schlaf ---------- */
function schlaf(c) {
  const ds = Array.from({ length: 14 }, (_, i) => add(c.t, i - 13)), last = ds.findLast(d => c.D[d]?.sleep), x = ds.map(d => WD[wd(d)]);
  if (!last) return `<header class="top"><h1>Schlaf</h1></header><section><p>Noch keine Nächte. Trag dein Fitbit im Schlaf und verbinde es hier, dann siehst du Dauer, Phasen und Schlafzeiten.</p><div class="act"><button class="fill" data-a="go" data-v="mehr">Daten verbinden</button><button data-a="demo">Mit Beispieldaten ansehen</button></div></section>`;
  const s = c.D[last].sleep, tot = s.asleep + s.awake, nights = ds.map(d => c.D[d]?.sleep), have = nights.filter(Boolean), dif = s.asleep - S.set.sleep, a = Math.min(...have.map(n => n.bed)) - 15, b = Math.max(...have.map(n => n.up)) + 15;
  const avgBed = mean(have.map(n => n.bed)), avgUp = mean(have.map(n => n.up)), sway = mean(have.map(n => Math.abs(n.bed - avgBed)));
  return `<article class="slab rest"><p>${last === c.t ? 'Letzte Nacht' : 'Nacht auf ' + WL[wd(last)] + ', ' + fmt(last)}</p><h1>${hm(s.asleep)}</h1><ul><li>${Math.abs(dif) < 10 ? 'Genau dein Ziel.' : hm(Math.abs(dif)) + (dif < 0 ? ' unter' : ' über') + ' deinem Ziel von ' + hm(S.set.sleep) + '.'}</li><li>Von ${clock(s.bed)} bis ${clock(s.up)} Uhr, davon ${Math.round(s.asleep / tot * 100)} % geschlafen.</li></ul></article>
  <div class="two"><section><h2>Phasen der Nacht</h2>${night(s)}<ul class="stg">${STG.slice().reverse().map(([k, n]) => `<li><i style="background:var(--${k})"></i>${n}<b>${hm(s[k])}</b><span>${Math.round(s[k] / tot * 100)} %</span></li>`).join('')}</ul></section>
  <section>${chart({ title: 'Letzte 14 Nächte', x, mins: true, goal: S.set.sleep, fmt: v => de(v / 60, 1) + ' h', series: STG.slice(1).reverse().map(([k, name]) => ({ name, c: `var(--${k})`, v: nights.map(n => n ? n[k] : null) })), tips: ds.map((d, i) => `${WD[wd(d)]}, ${fmt(d)}: ${nights[i] ? hm(nights[i].asleep) + ` (${nights[i].deep} min tief, ${nights[i].rem} min REM)` : 'keine Daten'}`), note: `Im Schnitt ${hm(mean(have.map(n => n.asleep)))} pro Nacht. Die gestrichelte Linie ist dein Ziel.` })}</section>
  <section><h2>Schlafzeiten</h2><div class="bed">${ds.map((d, i) => `<div><b>${x[i]}</b><p>${nights[i] ? `<i style="left:${(nights[i].bed - a) / (b - a) * 100}%;width:${(nights[i].up - nights[i].bed) / (b - a) * 100}%"></i>` : ''}</p><span>${nights[i] ? clock(nights[i].bed) + ' bis ' + clock(nights[i].up) : ''}</span></div>`).join('')}</div><p class="mut">Du schläfst meist gegen ${clock(avgBed)} ein und stehst gegen ${clock(avgUp)} auf. Deine Einschlafzeit schwankt im Schnitt um ${Math.round(sway)} min.</p></section>
  <section><h2>Im Schlaf gemessen</h2>${rows(c, ['hrv', 'rhr', 'resp', 'spo2']) }</section></div>`;
}

/* ---------- Verlauf ---------- */
function verlauf(c) {
  const [n, col, f, type] = M[metric], a = span(c.D, metric, c.t, range), prev = mean(span(c.D, metric, add(c.t, -range), range)), m = mean(a), have = a.filter(v => v != null), g = metric === 'steps' ? S.set.steps : metric === 'sleep' ? S.set.sleep : null;
  let v = a, x, tips; const D0 = i => add(c.t, i - range + 1);
  if (range > 90) { const k = Math.floor(range / 7); v = Array.from({ length: k }, (_, i) => mean(a.slice(range - (k - i) * 7, range - (k - i - 1) * 7))); const w = i => D0(range - (k - i) * 7); x = v.map((_, i) => dt(w(i)).toLocaleDateString('de-DE', { month: 'short' })); tips = v.map((q, i) => `Woche ab ${fmt(w(i))}: ${q == null ? 'keine Daten' : f(q)}`); }
  else { x = a.map((_, i) => range === 7 ? WD[wd(D0(i))] : dt(D0(i)).getDate() + '.' + (dt(D0(i)).getMonth() + 1) + '.'); tips = a.map((q, i) => `${WD[wd(D0(i))]}, ${fmt(D0(i))}: ${q == null ? 'keine Daten' : f(q)}`); }
  const full = f(1).includes('bpm') ? q => de(q) : metric === 'sleep' ? q => de(q / 60, 1) + ' h' : q => de(q, 1);
  return `<header class="top"><h1>Verlauf</h1></header><nav class="chips" aria-label="Messwert">${Object.keys(M).map(k => `<button data-a="metric" data-v="${k}" aria-pressed="${k === metric}">${M[k][0]}</button>`).join('')}</nav>
  <fieldset class="seg"><legend class="vh">Zeitraum</legend>${[[7, 'Woche'], [30, 'Monat'], [90, '3 Monate'], [364, 'Jahr']].map(([r, l]) => `<label><input type="radio" name="range" value="${r}" ${r === range ? 'checked' : ''}><span>${l}</span></label>`).join('')}</fieldset>
  <section class="wide">${chart({ title: n, type, x, tips, h: 230, goal: g, mins: metric === 'sleep', series: [{ c: col, v }], fmt: full, note: g ? 'Die gestrichelte Linie ist dein Ziel.' : '' })}</section>
  ${have.length ? `<section class="wide"><dl class="sum"><div><dt>Schnitt pro Tag</dt><dd>${f(m)}</dd></div><div><dt>Niedrigster Wert</dt><dd>${f(Math.min(...have))}</dd></div><div><dt>Höchster Wert</dt><dd>${f(Math.max(...have))}</dd></div><div><dt>Zum Zeitraum davor</dt><dd>${prev == null ? 'noch offen' : (m >= prev ? '+' : '−') + f(Math.abs(m - prev))}</dd></div>${g ? `<div><dt>Ziel erreicht</dt><dd>${have.filter(q => q >= g).length} von ${have.length} Tagen</dd></div>` : ''}</dl></section>` : ''}`;
}

/* ---------- Mehr ---------- */
function mehr() {
  const s = S.set, gl = link(), num = (id, l, v, a, b) => `<label class="fld">${l}<input type="number" inputmode="numeric" name="${id}" value="${esc(v)}" min="${a}" max="${b}" required></label>`, date = (id, l, v) => `<label class="fld">${l}<input type="date" name="${id}" value="${esc(v)}" required></label>`, C = 'https://console.cloud.google.com/', a = (h, l) => `<a href="${C}${h}" target="_blank" rel="noopener">${l}</a>`;
  return `<header class="top"><h1>Mehr</h1></header><div class="two">
  <section><h2>Fitbit über Google Health</h2><p>${S.google.at && !isDemo ? `Zuletzt aktualisiert ${agoTxt(S.google.at)}. ` : ''}Google lässt dich pro Anmeldung etwa eine Stunde lang neue Werte laden. Deine geladenen Daten bleiben danach gespeichert.</p>
    <form id="gform"><label class="fld">Client-ID von Google<input name="client" value="${esc(s.client)}" placeholder="123-abc.apps.googleusercontent.com" autocapitalize="off" autocomplete="off" spellcheck="false" required pattern="\\s*[\\w\\-]+\\.apps\\.googleusercontent\\.com\\s*"></label><button class="fill">${S.google.at && !isDemo ? 'Neu anmelden und laden' : 'Mit Google anmelden'}</button></form>
    <details ${s.client ? '' : 'open'}><summary>Client-ID anlegen (nur einmal nötig)</summary><ol><li>Öffne die ${a('projectcreate', 'Google Cloud Console')} mit dem Google-Konto deines Fitbits und leg ein Projekt an.</li><li>Schalte die ${a('apis/library/health.googleapis.com', 'Google Health API')} ein.</li><li>Richte unter ${a('auth/overview', 'Google Auth Platform')} die App ein, Zielgruppe „Extern“, und trag dich unter ${a('auth/audience', 'Zielgruppe')} als Testnutzer ein.</li><li>Füge unter ${a('auth/scopes', 'Datenzugriff')} die drei Google-Health-Rechte zum Lesen hinzu: activity_and_fitness, sleep und health_metrics_and_measurements.</li><li>Erstelle unter ${a('auth/clients', 'Clients')} einen Client vom Typ „Webanwendung“.<br>JavaScript-Quelle: <code>${esc(location.origin)}</code><br>Weiterleitungs-URI: <code>${esc(home())}</code></li><li>Kopier die Client-ID hier hinein. Das Client-Secret brauchst du nicht.</li></ol><p class="mut">Beim ersten Anmelden warnt Google, dass die App nicht geprüft ist. Das ist normal, weil es deine eigene App ist.</p></details></section>
  <section><h2>Apple Health</h2><p>Apple lässt Web-Apps nicht direkt an die Health-Daten. Du kannst aber deinen Export einlesen. Darin sind auch deine Fitbit-Werte außer HRV, wenn du in der Google-Health-App die Verbindung zu Apple Health einschaltest.</p><ol><li>Öffne auf dem iPhone die App Health und tippe oben rechts auf dein Profilbild.</li><li>Tippe ganz unten auf „Alle Gesundheitsdaten exportieren“ und sichere die Datei in „Dateien“.</li><li>Wähle hier die Datei Export.zip.</li></ol><label class="file"><input type="file" data-c="apple" accept=".zip,.xml"><span>Export auswählen</span></label><p class="mut">${busy || (S.apple.at ? `Eingelesen ${agoTxt(S.apple.at)}, Tage mit Werten: ${Object.keys(S.apple.days).length}. ` : '') + 'Die Datei verlässt dein Gerät nicht.'}</p>
    <details><summary>Automatisch mit einem Kurzbefehl</summary>${gl ? `<ol><li>Öffne auf dem iPhone „Kurzbefehle“ und leg einen neuen an.</li><li>Füge „Health-Messungen suchen“ hinzu: Typ Schritte, Startdatum in den letzten 7 Tagen, Gruppieren nach Tag, Fehlende ausfüllen aus. Dasselbe noch mal für Ruhepuls und, ohne Gruppieren, für Gewicht.</li><li>Füge „Text“ hinzu. Schreib in die erste Zeile <code>Schritte</code>. Setz darunter die Schritte-Messungen als Variable mit „Startdatum“ (Datumsformat ISO 8601) ein und in die Zeile danach noch mal mit „Wert“. Genauso mit <code>Ruhepuls</code> und <code>Gewicht</code>.</li><li>Füge „Base64-codieren“ hinzu, Zeilenumbrüche: keine.</li><li>Füge „Inhalte von URL abrufen“ hinzu. URL: <code>https://api.github.com/repos/${esc(gl.repo)}/contents/apple/DATUM.txt</code><br>Ersetz DATUM durch die Variable „Aktuelles Datum“ im eigenen Format <code>yyyy-MM-dd-HHmmss</code>. Methode PUT. Header <code>Authorization</code> mit deinem kopierten Schlüssel. Haupttext JSON mit zwei Textfeldern: <code>message</code> mit dem Inhalt Health und <code>content</code> mit dem Base64-Ergebnis.</li><li>Starte ihn einmal von Hand und erlaub den Zugriff. Danach kannst du ihn unter „Automation“ täglich starten lassen. Das iPhone muss dabei entsperrt sein.</li></ol><div class="act"><button data-a="key">Schlüssel kopieren</button></div>` : '<p>Richte zuerst den Abgleich ein. Der Kurzbefehl legt deine Werte dort ab.</p>'}</details></section>
  <section><h2>Handy und iPad abgleichen</h2>${gl ? `<p>Verbunden mit ${esc(gl.repo)}. Die App gleicht beim Öffnen und nach jeder Änderung ab.</p><div class="act"><button class="fill" data-a="cloud">Jetzt abgleichen</button><button data-a="unlink">Auf diesem Gerät beenden</button></div>` : `<p>Deine Daten liegen dann in einem privaten Repository, das nur du sehen kannst. Kostenlos und ohne neues Konto.</p><ol><li>Leg ein <a href="https://github.com/new?name=fitness-daten&visibility=private&description=Private+Daten+der+Fitness-App" target="_blank" rel="noopener">neues Repository</a> an, Name „fitness-daten“, Sichtbarkeit „Private“.</li><li>Erstelle einen <a href="https://github.com/settings/personal-access-tokens/new?name=Fitness-App&description=Abgleich+der+Fitness-App&contents=write&expires_in=365" target="_blank" rel="noopener">Schlüssel</a>. Wähle bei „Repository access“ nur dieses eine Repository. Bei „Contents“ muss „Read and write“ stehen.</li><li>Füg den Schlüssel hier ein, auf dem iPad genauso.</li></ol><form id="cform"><label class="fld">Repository<input name="repo" value="${esc(location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] + '/fitness-daten' : '')}" pattern="[\\w.\\-]+/[\\w.\\-]+" autocapitalize="off" spellcheck="false" required></label><label class="fld">Schlüssel<input name="token" type="password" autocomplete="off" placeholder="github_pat_…" required></label><button class="fill">Abgleich starten</button></form>`}</section>
  <section class="wide"><h2>Ziele und Saison</h2><form id="sform"><div class="g">${num('sleep', 'Schlafziel in Stunden', s.sleep / 60, 4, 12).replace('type="number"', 'type="number" step="0.25"')}${num('steps', 'Schritte pro Tag', s.steps, 1000, 50000)}${num('hf', 'Maximalpuls', s.hf, 150, 230)}${date('fb', 'Fußballtraining ab', s.fb)}${date('sp', 'Spielbetrieb ab', s.sp)}<label class="fld">Spieltag<select name="match">${[1, 2, 3, 4, 5, 6, 0].map(n => `<option value="${n}" ${n === s.match ? 'selected' : ''}>${WL[n]}</option>`).join('')}</select></label></div>
    <fieldset class="seg"><legend>Trainingstage Fußball</legend>${[1, 2, 3, 4, 5, 6, 0].map(n => `<label><input type="checkbox" name="days" value="${n}" ${s.days.includes(n) ? 'checked' : ''}><span>${WD[n]}</span></label>`).join('')}</fieldset>
    <table class="goals"><thead><tr><th>Pro Woche</th><th>Kraft</th><th>Zone 2 (min)</th><th>Intervalle</th></tr></thead><tbody>${PH.map((p, i) => `<tr><th>${p}</th>${[['k', 7], ['z', 400], ['i', 3]].map(([k, m]) => `<td><input type="number" inputmode="numeric" name="t${i}${k}" value="${esc(s.t[i][k])}" min="0" max="${m}" required aria-label="${p}, ${N[k]}"></td>`).join('')}</tr>`).join('')}</tbody></table>
    <p class="mut">In der Winterpause steigt das Zone-2-Ziel jede Woche um 10 Minuten, bis höchstens 120. Faustformel für den Maximalpuls: 208 minus 0,7 mal Alter. Sie kann um 10 Schläge oder mehr danebenliegen.</p><button class="fill">Ziele speichern</button></form></section>
  <section class="wide"><h2>Deine Daten</h2><p>${gl ? 'Alles liegt auf diesem Gerät und in deinem privaten Repository.' : 'Alles liegt nur in diesem Browser. Mit einer Sicherung nimmst du es auf ein anderes Gerät mit.'}</p><div class="act"><button data-a="backup">Sicherung speichern</button><label class="file"><input type="file" data-c="restore" accept=".json"><span>Sicherung laden</span></label><button data-a="demo">Mit Beispieldaten ansehen</button><button data-a="wipe">Auf diesem Gerät löschen</button></div></section></div>`;
}

/* ---------- Eintragen ---------- */
const setRow = (s = {}) => `<div class="set"><input list="exs" name="ex" value="${esc(s.ex)}" placeholder="Übung" aria-label="Übung"><button type="button" data-a="rmset" aria-label="Übung entfernen">×</button>${[['n', 'Sätze', 20, 1], ['reps', 'Wdh.', 100, 1], ['kg', 'kg', 600, 'any']].map(([k, l, m, st]) => `<label><input type="number" inputmode="${k === 'kg' ? 'decimal' : 'numeric'}" step="${st}" name="${k}" min="${k === 'kg' ? 0 : 1}" max="${m}" value="${esc(s[k] || '')}">${l}</label>`).join('')}</div>`;
const lastSet = ex => [...S.log].sort((a, b) => a.d < b.d ? 1 : -1).flatMap(x => x.sets).find(s => s.ex === ex);
const suggest = foc => EX[foc].map(([ex, n, reps]) => setRow({ ex, n, reps, kg: lastSet(ex)?.kg })).join('');
function sheet(x, old) {
  edit = old || null; const foc = x.foc || 'Unterkörper';
  $('#sheet').innerHTML = `<form id="lform" method="dialog"><header><h2>${old ? 'Eintrag ändern' : 'Training eintragen'}</h2><button type="button" data-a="close">Abbrechen</button></header>
  <fieldset class="seg"><legend>Was?</legend>${Object.keys(N).map(k => `<label><input type="radio" name="t" value="${k}" ${k === x.t ? 'checked' : ''}><span>${N[k]}</span></label>`).join('')}</fieldset>
  <div class="g"><label class="fld">Tag<input type="date" name="d" value="${x.d}" max="${now()}" required></label><label class="fld">Minuten<input type="number" inputmode="numeric" name="min" min="1" max="400" value="${esc(x.min)}" required></label><label class="fld">Anstrengung<select name="rpe">${[['', 'Keine Angabe'], [2, 'Leicht'], [4, 'Mittel'], [6, 'Anstrengend'], [8, 'Sehr hart'], [10, 'Alles gegeben']].map(([v, l]) => `<option value="${v}" ${v === (x.rpe || '') ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
  <div class="gym"><fieldset class="seg"><legend>Schwerpunkt</legend>${FOC.map(f => `<label><input type="radio" name="foc" value="${f}" ${f === foc ? 'checked' : ''}><span>${f}</span></label>`).join('')}</fieldset><p class="mut">Entferne mit ×, was du nicht gemacht hast. Ohne Gewicht bleibt kg leer.</p><div id="sets">${old ? x.sets.map(setRow).join('') : suggest(foc)}</div><button type="button" data-a="addset">Übung hinzufügen</button></div>
  <label class="fld">Notiz<input name="note" maxlength="200" value="${esc(x.note)}"></label><div class="act"><button class="fill">Speichern</button>${old ? '<button type="button" data-a="del">Löschen</button>' : ''}</div></form><datalist id="exs">${[...new Set([...Object.values(EX).flat().map(e => e[0]), ...S.log.flatMap(y => y.sets.map(s => s.ex))])].map(e => `<option>${esc(e)}</option>`).join('')}</datalist>`;
  gym(); $('#sheet').showModal();
}
const gym = () => { $('.gym').hidden = $('#lform').t.value !== 'k'; };
const nid = () => crypto.randomUUID();
const addLog = x => { const y = { id: nid(), note: '', rpe: null, foc: null, sets: [], ...x, u: Date.now() }; put(s => s.log.push(y)); say(`${lab(y)} eingetragen.`, () => put(s => { s.log = s.log.filter(z => z.id !== y.id); s.del[y.id] = Date.now(); })); };

/* ---------- Daten laden ---------- */
async function loadGoogle() {
  if (busy) return; if (!token()) return login(S.set.client);
  busy = 'Lade Fitbit-Daten …'; draw();
  const to = now(), from = S.google.at ? add(iso(new Date(S.google.at)), -7) : add(to, -89);
  try {
    const r = await sync(from, to); busy = '';
    put(s => { for (const d in r.days) s.google.days[d] = { ...s.google.days[d], ...r.days[d] }; const ids = new Set(r.workouts.map(w => w.id)); s.google.workouts = [...s.google.workouts.filter(w => !ids.has(w.id)), ...r.workouts]; if (!r.failed.length) s.google.at = Date.now(); });
    say(r.failed.length ? `Nicht geladen: ${r.failed.join(', ')}. Hast du bei Google alle drei Häkchen gesetzt?` : Object.keys(r.days).length ? 'Fitbit-Daten geladen.' : 'Verbunden, aber Google hat noch keine Werte. Öffne die Google-Health-App und synchronisiere dein Fitbit.');
  } catch (e) { busy = ''; draw(); say(e.status === 401 ? 'Die Anmeldung ist abgelaufen. Tippe noch mal auf Aktualisieren.' : e.status ? 'Google hat abgelehnt: ' + e.message : 'Keine Verbindung zu Google. Prüf dein Internet und versuch es noch mal.'); }
}
async function loadApple(file) {
  busy = 'Lese Export …'; draw();
  try { const r = await readApple(file, n => { document.querySelectorAll('.sync span').forEach(e => e.textContent = `Lese Export … ${n} MB`); }); busy = ''; put(s => s.apple = { ...r, at: Date.now() }); say(`Apple Health eingelesen, Tage mit Werten: ${Object.keys(r.days).length}.`); }
  catch (e) { busy = ''; draw(); say(e.message); }
}
const leaveDemo = () => { isDemo = false; S = load(); draw(); };
const real = () => { if (isDemo) { say('In den Beispieldaten geht das nicht. Tippe oben auf Beenden.'); return false; } return true; };

/* ---------- Bedienung ---------- */
const A = {
  go: v => { view = v; sel = null; draw(); scrollTo(0, 0); }, metric: v => { const same = view === 'verlauf'; metric = v; view = 'verlauf'; draw(); if (!same) scrollTo(0, 0); }, day: v => { sel = v; draw(); },
  sync: () => real() && loadGoogle(), demo: () => { S = demo(now()); isDemo = true; view = 'heute'; draw(); scrollTo(0, 0); }, undemo: leaveDemo,
  done: v => { const x = ctx().R.P[now()][+v]; addLog({ t: x.t, min: x.min || MIN[x.t], foc: x.foc || null, d: now() }); },
  log: v => { const x = v !== undefined ? ctx().R.P[now()][+v] : { t: 'k' }; sheet({ t: x.t, foc: x.foc, min: x.min || MIN[x.t], d: now(), sets: [] }); },
  edit: v => { const x = sessions(S).find(y => y.id === v); if (x) sheet(x, x); },
  off: v => setS(s => { const o = s.off; for (const k in o) if (k < now()) delete o[k]; o[v] ? delete o[v] : o[v] = 1; }),
  close: () => $('#sheet').close(), addset: () => { $('#sets').insertAdjacentHTML('beforeend', setRow()); $('#sets').lastElementChild.firstElementChild.focus(); }, rmset: (_, b) => b.parentElement.remove(),
  del: () => { const x = edit; $('#sheet').close(); const ids = [x.id, x.wid].filter(Boolean); put(s => { s.log = s.log.filter(y => y.id !== x.id); for (const i of ids) s.del[i] = Date.now(); }); say('Gelöscht.', () => put(s => { for (const i of ids) s.del[i] = -Date.now(); if (!x.from) s.log.push({ ...x, u: Date.now() }); })); },
  backup: async () => { const f = new File([JSON.stringify(S)], `fitness-sicherung-${now()}.json`, { type: 'application/json' }); if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) return navigator.share({ files: [f] }).catch(() => {}); const l = document.createElement('a'); l.href = URL.createObjectURL(f); l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 6e4); },
  unlink: () => { unlink(); draw(); say('Abgleich auf diesem Gerät beendet.'); }, cloud: () => real() && cloud(true), key: () => navigator.clipboard.writeText('Bearer ' + link().token).then(() => say('Schlüssel kopiert.'), () => say('Kopieren ging nicht.')),
  wipe: () => { if (!real()) return; const old = S; unlink(); forget(); put(() => S = clean({})); say('Auf diesem Gerät gelöscht.', () => put(() => S = old)); } };
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset.v, b); });
document.addEventListener('change', async e => {
  const t = e.target, c = t.dataset.c, f = t.files?.[0];
  if (t.name === 'feel') setS(s => s.feel = { d: now(), v: +t.value });
  else if (t.name === 'range') { range = +t.value; draw(); }
  else if (c === 'ex') { exSel = t.value; draw(); }
  else if (c === 'apple' && f && real()) loadApple(f);
  else if (c === 'restore' && f && real()) { const old = S; try { const j = JSON.parse(await f.text()); if (!j.set || !j.log) throw 0; S = clean(j); ['heute', 'training', 'schlaf', 'verlauf', 'mehr'].forEach(v => V[v](ctx())); put(() => {}); say('Sicherung geladen.', () => put(() => S = old)); } catch { S = old; draw(); say('Diese Datei ist keine Sicherung aus dieser App.'); } }
  else if (t.form?.id === 'lform' && t.name === 't') { gym(); if (!edit) t.form.min.value = MIN[t.value]; }
  else if (t.form?.id === 'lform' && t.name === 'foc' && !edit) $('#sets').innerHTML = suggest(t.value);
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, d = new FormData(f), g = k => d.get(k);
  if (f.id === 'gform') { if (!real()) return; setS(s => s.client = g('client').trim()); loadGoogle(); }
  if (f.id === 'cform') { if (!real()) return; const b = f.querySelector('button'); b.disabled = true; connect(g('repo').trim(), g('token').trim()).then(() => { document.activeElement.blur(); draw(); cloud(true); }, x => { b.disabled = false; say(x.status || x.message.startsWith('Dieses') ? x.message : 'Keine Verbindung zu GitHub.'); }); }
  if (f.id === 'sform') {
    if (g('sp') < g('fb')) return say('Der Spielbetrieb muss nach dem ersten Fußballtraining starten.');
    setS(s => Object.assign(s, { sleep: g('sleep') * 60, steps: +g('steps'), hf: +g('hf'), fb: g('fb'), sp: g('sp'), match: +g('match'), days: d.getAll('days').map(Number).filter(n => n !== +g('match')), t: [0, 1, 2].map(i => ({ k: +g(`t${i}k`), z: +g(`t${i}z`), i: +g(`t${i}i`) })) })); say('Ziele gespeichert.');
  }
  if (f.id === 'lform') {
    const k = g('t') === 'k', sets = k ? [...f.querySelectorAll('.set')].map(r => Object.fromEntries([...r.querySelectorAll('input')].map(i => [i.name, i.name === 'ex' ? i.value.trim() : +i.value || 0]))).filter(s => s.ex && s.reps) : [];
    const o = { t: g('t'), d: g('d'), min: +g('min'), rpe: +g('rpe') || null, foc: k ? g('foc') : null, note: g('note').trim(), sets }, old = edit; $('#sheet').close();
    if (!old) return addLog(o);
    if (old.from) return addLog({ ...o, wid: old.id, hr: old.hr });
    put(s => s.log = s.log.map(x => x.id === old.id ? { ...x, ...o, u: Date.now() } : x)); say('Geändert.', () => put(s => s.log = s.log.map(x => x.id === old.id ? { ...old, u: Date.now() } : x)));
  }
});
const scrub = e => { const p = e.target.closest?.('.plot'); if (!p) return; const g = p.closest('.ch'), a = p.querySelector('.area').getBoundingClientRect(), t = JSON.parse(g.dataset.tips), i = Math.max(0, Math.min(t.length - 1, Math.floor((e.clientX - a.left) / a.width * t.length))); g.querySelector('output').textContent = t[i]; p.querySelector('u').style.left = (i + .5) / t.length * 100 + '%'; p.querySelector('u').classList.add('on'); };
document.addEventListener('pointermove', scrub); document.addEventListener('pointerdown', scrub);
document.addEventListener('visibilitychange', () => { if (!document.hidden) cloud(); if (!document.hidden && !$('#sheet').open && view !== 'mehr') draw(); });

const V = { heute, training, schlaf, verlauf, mehr };
function draw() {
  const k = document.activeElement?.dataset, a = k?.a && [k.a, k.v];
  $('main').innerHTML = (isDemo ? '<div class="demo"><span>Du siehst Beispieldaten.</span><button data-a="undemo">Beenden</button></div>' : '') + V[view](ctx());
  $('main').className = view;
  document.querySelectorAll('.tabs button').forEach(b => b.dataset.v === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (a) [...document.querySelectorAll('main [data-a]')].find(b => b.dataset.a === a[0] && b.dataset.v === a[1])?.focus({ preventScroll: true });
}

const back = takeLogin();
draw(); cloud();
if (back === 'ok') loadGoogle(); else if (back) say(back); else if (S.set.client && token()) loadGoogle();
if (new URLSearchParams(location.search).has('demo')) A.demo();
navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js').catch(() => {});
