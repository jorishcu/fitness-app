import { WD, WL, N, MIN, iso, dt, add, wd, mon, fmt, plan, lab, why, cls, load as strain, hard, readGym, gymText } from './plan.js';
import { same, setsOf, exOfLog, top, history as past, show as showSet, showSets, delta, moved, parse } from './gym.js';
import { events, sport, keyOf, readCal, mergeCal } from './calendar.js';
import { load, save, clean, merged, sessions, takeWorkouts, visits, recovery, RECMIN, RECSAFE, RECGOOD, RECMID, val, span, hist, mean, e1rm } from './data.js';
import { chart, spark, night, clock, esc, STG } from './charts.js';
import { login, takeLogin, token, forget, sync, home, recentPulse } from './google.js';
import { canLive, known, recall, start, search, resume, stop, zoneOf, perMinute, ZONES } from './pulse.js';
import { link, unlink, connect, cloudSync, merge, saveFeed, visitUrl, fetchVisits } from './cloud.js';
import { SIZES, TILES, layout } from './tiles.js';
import { enableDrag, dragging, slide } from './drag.js';
import { demo } from './demo.js';
import { TINTS, look, paintLook, enableGlass, place, enter } from './glass.js';

const $ = q => document.querySelector(q), now = () => iso(new Date());
let S = load(), isDemo = false, view = 'heute', metric = 'steps', range = 30, sel = null, busy = '', edit = null, t0, tc, syncing = false, editing = false;
const VERSION = '31.12.2026, Nr. 18';
const hm = m => m == null ? '' : Math.round(m) < 60 ? Math.round(m) + ' min' : Math.floor(Math.round(m) / 60) + ' h ' + String(Math.round(m) % 60).padStart(2, '0'), de = (v, n = 0) => v.toLocaleString('de-DE', { maximumFractionDigits: n });
const M = {
  steps: ['Schritte', 'var(--a)', v => de(v), 'bar'], sleep: ['Schlaf', 'var(--s)', hm, 'bar'], rhr: ['Ruhepuls', 'var(--h)', v => de(v) + ' bpm', 'line'], hrv: ['HRV', 'var(--h)', v => de(v) + ' ms', 'line'],
  azm: ['Aktivzonen', 'var(--a)', v => de(v) + ' min', 'bar'], kcal: ['Aktive Kalorien', 'var(--a)', v => de(v) + ' kcal', 'bar'], km: ['Strecke', 'var(--a)', v => de(v, 1) + ' km', 'bar'], weight: ['Gewicht', 'var(--ink)', v => de(v, 1) + ' kg', 'line'],
  vo2: ['VO2max', 'var(--h)', v => de(v, 1), 'line'], spo2: ['Sauerstoff', 'var(--h)', v => de(v, 1) + ' %', 'line'], resp: ['Atemfrequenz', 'var(--h)', v => de(v, 1) + '/min', 'line'], temp: ['Hauttemperatur', 'var(--h)', v => de(v, 1) + ' °C', 'line'],
  fat: ['Körperfett', 'var(--a)', v => de(v, 1) + ' %', 'line'], ...Object.fromEntries([['muscle', 'Muskeln'], ['water', 'Wasser'], ['bone', 'Knochen']].map(([k, n]) => [k, [n, 'var(--h)', v => `${de(v, 1)} ${unit(k)}`, 'line']])) };
// Körperwerte vom Body Analyzer: erlaubter Bereich und Einheit. Manche Geräte zeigen Prozent, manche Kilogramm.
const BODY = { weight: [30, 300], fat: [2, 70], muscle: [5, 200], water: [5, 200], bone: [.5, 30] }, UNIT = { muscle: 'kg', water: '%', bone: 'kg' }, unit = k => S.set.unit?.[k] || UNIT[k];
const TY = [['z', 'Zone 2'], ['k', 'Gym'], ['f', 'Fußball'], ['i', 'Intervalle']];

const say = (t, undo) => { const e = $('#stat'); clearTimeout(t0); e.textContent = t; if (undo) { const b = document.createElement('button'); b.textContent = 'Rückgängig'; b.onclick = () => { e.textContent = ''; undo(); }; e.append(b); } if (t) t0 = setTimeout(() => e.textContent = '', 8000); };
const put = f => { f(S); if (!isDemo) try { save(S); } catch { say('Der Speicher ist voll. Das wurde nicht gesichert.'); } draw(); later(); };
const setS = f => put(s => { f(s.set); s.set.u = Date.now(); });
const later = (ms = 3000) => { clearTimeout(tc); if (link() && !isDemo) tc = setTimeout(cloud, ms); };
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
const exShow = e => `${e.ex}, ${e.n} × ${e.reps}${e.to ? ' bis ' + e.to : ''}${e.kg ? `, ${de(e.kg, 1)} kg` : ''}`;
const names = () => S.set.gym.map(g => g.n);
const how = x => x.t === 'k' ? [] : x.t === 'z' ? [pulse(.6, .7), 'Rad, Crosstrainer, Laufband mit Steigung oder locker laufen', 'Du kannst dabei noch in ganzen Sätzen reden'] : x.t === 'i' ? ['8 min locker einlaufen', '4 × 4 min hart, dazwischen 3 min locker', pulse(.85, .95) + ' in den harten Minuten', '5 min auslaufen'] : x.t === 'f' ? [] : ['Danach locker auslaufen, gut essen und schlafen'];
const oclock = s => !s ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} Uhr`;
function ctx() {
  const t = now(), D = merged(S), L = sessions(S), r = recovery(D, t, S.set.sleep), C = sport(S);
  return { t, D, L, C, r, v: r.v ?? 1, R: plan(t, S.set, L, C) };
}
const agoTxt = ms => { const m = Math.round((Date.now() - ms) / 6e4); return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} min` : m < 1440 ? `vor ${Math.round(m / 60)} h` : 'am ' + fmt(iso(new Date(ms))); };
const RING = { k: 'Gym', z: 'Ausdauer', i: 'Ausdauer', f: 'Fußball', s: 'Fußball', t: 'Fußball' }, INFO = {
  steps: 'Alle Schritte des Tages.', sleep: 'Zeit, die du wirklich geschlafen hast, ohne Wachphasen.', rhr: 'Herzschläge pro Minute in völliger Ruhe. Bei guter Ausdauer sinkt er über Monate. Liegt er plötzlich 3 oder mehr über deinem Schnitt, bist du oft müde oder wirst krank.',
  hrv: 'Herzfrequenzvariabilität: wie stark die Abstände zwischen deinen Herzschlägen schwanken, im Schlaf gemessen. Liegt sie bei deinem Normalwert oder darüber, bist du meist gut erholt. Vergleich sie nur mit dir selbst.',
  azm: 'Minuten mit deutlich erhöhtem Puls. Anstrengende Minuten zählen doppelt.', kcal: 'Kalorien, die du durch Bewegung verbraucht hast.', km: 'Zurückgelegte Strecke.', weight: 'Dein eingetragenes oder gewogenes Gewicht.', vo2: 'Geschätzte Ausdauer: wie viel Sauerstoff dein Körper bei voller Belastung nutzen kann. Ändert sich nur langsam.', spo2: 'Sauerstoffsättigung im Blut, im Schlaf gemessen.', resp: 'Atemzüge pro Minute im Schlaf. Der Wert bleibt meist sehr gleich. Steigt er deutlich, steckt oft Anstrengung, Alkohol oder ein Infekt dahinter.', temp: 'Temperatur deiner Haut am Handgelenk im Schlaf. Das ist nicht deine Körpertemperatur. Ein warmes Zimmer oder eine dicke Decke verändern sie auch, achte deshalb auf mehrere Nächte.',
  fat: 'Anteil von Fett an deinem Gewicht. Trinken, Essen und Training verändern die Messung. Miss deshalb immer zur gleichen Tageszeit und achte auf den Trend.', muscle: 'Muskelmasse aus deiner Messung. Kleine Sprünge von Mal zu Mal sind normal.', water: 'Wasser in deinem Körper. Der Wert hängt stark davon ab, wie viel du vorher getrunken hast.', bone: 'Geschätzte Knochenmasse. Sie ändert sich kaum.' };
const soft = s => esc(s).replace(/(Unter|Ober|Ganz)körper/, '$1&shy;körper').replace('Fußballtraining', 'Fußball&shy;training');

/* Kleine Grafiken in den Kacheln: nur Vordergrundfarbe, damit jede Kachelfarbe passt. */
const bars = (v, goal) => { const m = Math.max(goal || 0, ...v.map(q => q || 0)); return `<div class="vb" aria-hidden="true">${v.map((q, i) => `<i class="${i === v.length - 1 ? 'on' : ''}" style="height:${q ? Math.max(8, q / m * 100) : 4}%"></i>`).join('')}</div>`; };
const pills = p => `<div class="vp" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="${p * 10 >= i + .95 ? 'on' : ''}"></i>`).join('')}</div>`;
const line = (v, attr = '') => { const b = v.filter(q => q != null); if (b.length < 2) return `<div class="vl" ${attr}></div>`; const lo = Math.min(...b), d = Math.max(...b) - lo || 1, p = v.map((q, i) => q == null ? null : [i / (v.length - 1) * 100, 92 - (q - lo) / d * 84]).filter(Boolean); return `<svg class="vl" ${attr} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M${p.map((q, i) => i ? `C${(p[i - 1][0] + q[0]) / 2} ${p[i - 1][1]} ${(p[i - 1][0] + q[0]) / 2} ${q[1]} ${q[0]} ${q[1]}` : q.join(' ')).join('')}"/></svg>`; };
const big = s => { const m = s.match(/^([\d.,]+)\s?(.*)$/); return m && !/^h /.test(m[2]) ? `<strong>${m[1]}${m[2] ? `<small>${m[2]}</small>` : ''}</strong>` : `<strong>${s}</strong>`; };

/* Puls: live per Bluetooth, sonst der letzte Stand von Google. Wird direkt in die Seite geschrieben, ohne alles neu zu zeichnen. */
const P = { pts: [], live: [], state: 'aus' }; let demoBeat = 0;
try { P.pts = JSON.parse(localStorage.getItem('fit.pulse')).filter(x => x[0] > 0 && x[1] > 0); } catch {}
const isLive = () => P.state !== 'aus';
const pulseNow = () => { const l = isLive() ? P.live : isDemo ? [] : P.pts; return l.at(-1); };
const pulseVals = n => isLive() ? P.live.filter(x => x[0] > Date.now() - 12e4).map(x => x[1]) : isDemo ? [] : P.pts.slice(-n).map(x => x[1]);
const pulseSrc = () => { const p = pulseNow(); return P.state === 'live' ? 'Live' : P.state === 'sucht' ? 'Verbinde …' : P.state === 'weg' ? 'Kein Signal' : p ? agoTxt(p[0]) : ''; };
const HEART = '<svg class="heart" data-p="heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500C5 15.500 2.500 12 2.500 8.300A4.800 4.800 0 0 1 12 6.500a4.800 4.800 0 0 1 9.500 1.800c0 3.700-2.500 7.200-9.500 12.200z"/></svg>';
function paintPulse() {
  const p = pulseNow(), on = P.state === 'live', put1 = (k, f) => document.querySelectorAll(`[data-p="${k}"]`).forEach(f);
  put1('bpm', e => e.textContent = p ? p[1] : '–'); put1('src', e => { e.textContent = pulseSrc(); e.classList.toggle('live', on); });
  put1('heart', e => { e.classList.toggle('beat', on); if (on && p) e.style.setProperty('--beat', (60 / p[1]).toFixed(2) + 's'); });
  put1('line', e => { e.outerHTML = line(pulseVals(60), 'data-p="line"'); });
  const z = p ? zoneOf(p[1], S.set.hf) : -1; put1('zone', e => e.textContent = p ? ZONES[z][1] : ''); put1('bar', e => [...e.children].forEach((q, i) => q.classList.toggle('on', i === z)));
  const l = P.live.map(x => x[1]); put1('sum', e => { e.innerHTML = l.length > 5 ? [['Dauer', clock((P.live.at(-1)[0] - P.live[0][0]) / 1000)], ['Schnitt', Math.round(mean(l))], ['Höchster', Math.max(...l)]].map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('') : ''; });
}
const onPulse = { beat: b => { P.live.push([Date.now(), b]); if (P.live.length > 2e4) P.live.shift(); P.state = 'live'; paintPulse(); }, state: s => { const was = isLive(); P.state = s; paintPulse(); if (was !== isLive() && $('#sheet').open && $('#sheet').classList.contains('pulse')) pulseSheet(); } };
async function pollPulse() {
  if (isDemo || document.hidden || isLive() || !token()) return;
  try { const m = perMinute(await recentPulse()); if (m.length) { P.pts = m; localStorage.setItem('fit.pulse', JSON.stringify(m)); paintPulse(); } } catch (e) { console.warn('Puls', e); }
}
setInterval(() => { pollPulse(); if (!isLive()) document.querySelectorAll('[data-p=src]').forEach(e => e.textContent = pulseSrc()); }, 6e4);
const SHARE = 'Öffne die Google-Health-App, tippe auf Verbindungen, Fitbit Air, „Herzfrequenz teilen“ und schalte dort „Immer sichtbar“ („Always visible“) ein.';
const IOS = /iPhone|iPad/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
function liveHelp() {
  const last = '<p class="mut">Hier siehst du den letzten Wert von Google Health. Er ist meist ein paar Minuten alt.</p>';
  if (!IOS) return `<section><h2>Sekundengenau live</h2><p>Dieser Browser kann kein Bluetooth. Öffne die App in Chrome oder Edge.</p></section>${last}`;
  if (navigator.standalone) return `<section><h2>Sekundengenau live</h2><p>Das geht nur in Safari, nicht über das Symbol auf dem Homescreen.</p><div class="act"><a class="fill" href="x-safari-${home()}#puls">In Safari öffnen</a><button data-a="plurl">Adresse kopieren</button></div></section>${last}`;
  return `<section><h2>Einmal einrichten</h2><ol><li>${SHARE}</li><li>Lade die kostenlose App <a href="https://apps.apple.com/app/id6761301368" target="_blank" rel="noopener">beacio</a>. Sie bringt Safari Bluetooth bei.</li><li>Tippe neben der Adresse auf das Seitenmenü (iPad: Puzzle-Symbol), dann auf „Erweiterungen verwalten“, und schalte beacio ein. Ist der Schalter grau, schalte erst in den Einstellungen unter Bildschirmzeit die Beschränkungen aus.</li><li>Tippe im selben Menü direkt auf beacio und erlaube es immer für diese Website. Der Schalter allein reicht nicht.</li><li>Lade die Seite neu. Dann steht hier „Live verbinden“.</li></ol><div class="act"><button class="fill" data-a="plreload">Seite neu laden</button></div></section>${last}`;
}
// Im Puls-Fenster melden, denn die normale Meldung läge dahinter
const tell = t => { const e = $('#sheet').open && $('#sheet .tell'); e ? e.textContent = t : say(t); };
const liveError = e => /not enabled/i.test(e.message) ? tell('Tippe neben der Adresse auf das Seitenmenü, dann auf beacio und „Enable Web Bluetooth“.') : /reload this page|activation timed out/i.test(e.message) ? tell('Lade die Seite neu und tippe noch einmal auf „Live verbinden“.') : e.name === 'NotFoundError' ? 0 : tell('Das Fitbit antwortet nicht. Schalte in Google Health „Herzfrequenz teilen“ kurz aus und wieder ein. Prüf auch, ob gerade ein anderes Gerät verbunden ist.');
function pulseSheet() {
  $('#sheet').className = 'pulse';
  $('#sheet').innerHTML = `<div class="sheet"><header><h2>Puls</h2><button data-a="close">Schließen</button></header>
  <div class="now"><p><span data-p="src"></span></p><strong>${HEART}<span data-p="bpm"></span></strong><p data-p="zone"></p>${line([], 'data-p="line"')}<div class="zb" data-p="bar" aria-hidden="true">${ZONES.map(() => '<i></i>').join('')}</div></div><dl class="sum" data-p="sum"></dl><p class="tell" role="status"></p>
  ${isLive() ? '<div class="act"><button data-a="plstop">Live beenden</button></div>' : canLive() ? known() ? '<div class="act"><button class="fill" data-a="plstart">Live verbinden</button><button data-a="plsearch">Neu suchen</button></div><p class="mut">Verbindet direkt mit deinem Fitbit, ohne Suche.</p>'
    : `<div class="act"><button class="fill" data-a="plstart">Live verbinden</button></div><section><h2>Fitbit nicht in der Liste?</h2><ol><li>${SHARE}</li><li>Lass die Seite „Herzfrequenz teilen“ offen, wechsle hierher und such noch einmal.</li><li>Trenne es von anderen Geräten und Apps. Es teilt den Puls immer nur mit einem.</li></ol><p>Danach merkt sich die App dein Fitbit.</p></section>` : liveHelp()}</div>`;
  paintPulse(); if (!$('#sheet').open) $('#sheet').showModal();
}

/* Erholung: ein Wert aus der letzten Nacht, dahinter ein Fenster mit allem, was hineinspielt */
const RB = [[RECGOOD, 'gut', 'Gut erholt', 'Heute kannst du dich richtig fordern.'], [RECMID, 'mid', 'Mittel erholt', 'Normales Training passt, übertreib es nicht.'], [0, 'low', 'Wenig erholt', 'Heute lieber locker bewegen oder Pause machen.']], band = s => RB.find(x => s >= x[0]);
const rbar = s => `<div class="rb" role="img" aria-label="${s} von 100"><i style="left:${s}%"></i></div>`;
// Vor dem Aufstehen gibt es für heute noch nichts, dann gilt der Wert von gestern
const recNow = c => { if (c.r.score != null) return { d: c.t, r: c.r }; const d = add(c.t, -1), r = recovery(c.D, d, S.set.sleep); return r.score == null ? null : { d, r }; };
const recLeft = c => { const n = Math.max(1, RECMIN + 1 - Math.max(...['hrv', 'rhr'].map(k => span(c.D, k, c.t, 28).filter(v => v != null).length))); return `Trag dein Fitbit noch ${n === 1 ? 'eine Nacht' : n + ' Nächte'}`; };
const recDays = (c, n) => Array.from({ length: n }, (_, i) => recovery(c.D, add(c.t, i - n + 1), S.set.sleep).score);
function recSheet() {
  const c = ctx(), q = recNow(c), head = '<header><h2>Erholung</h2><button data-a="close">Schließen</button></header>';
  if (!q) return modal('erh', `<div class="sheet">${head}<p>${recLeft(c)} im Schlaf und tippe morgens auf Aktualisieren. Dann kennt die App deine Normalwerte und zeigt dir hier, wie erholt du bist.</p></div>`);
  const { d, r } = q, b = band(r.score), days = Array.from({ length: 14 }, (_, i) => add(c.t, i - 13)), v = recDays(c, 14), ox = val(c.D[d], 'spo2'), yes = c.L.filter(x => x.d === add(d, -1));
  const sub = f => f.k === 'sleep' ? `Ziel ${hm(S.set.sleep)}` : `Normal ${M[f.k][2](f.m)}`, outs = r.out.slice(-4).map(x => `${dt(x).getDate()}. ${dt(x).toLocaleDateString('de-DE', { month: 'short' })}`);
  modal('erh', `<div class="sheet">${head}
  <div class="now"><p>${d === c.t ? 'Letzte Nacht' : 'Stand gestern'}</p><strong>${r.score}<small>%</small></strong><p class="lbl">${b[2]}</p>${rbar(r.score)}<p>${b[3]}</p></div>
  ${r.n < RECSAFE ? `<p class="mut">Noch vorläufig: Die App kennt erst ${r.n} Nächte vor dieser. Ab ${RECSAFE} wird der Wert verlässlicher.</p>` : ''}
  <section><h2>Was hineinspielt</h2><div class="facs">${r.f.map(f => `<details><summary><span><b>${M[f.k][0]}</b><small>${sub(f)}</small></span><span class="fv"><b>${M[f.k][2](f.x)}</b><span class="fb ${band(f.s)[1]}" role="img" aria-label="${f.s} von 100"><i style="width:${Math.max(6, f.s)}%"></i></span></span></summary><p>${INFO[f.k]}</p><div class="act"><button data-a="recgo" data-v="${f.k}">Verlauf ansehen</button></div></details>`).join('')}</div><p class="mut">„Normal“ meint deine guten Nächte.${r.out.length ? ` Deutliche Ausreißer zählen dafür nicht: ${r.out.length > 4 ? 'zuletzt ' : ''}${outs.join(', ')}.` : ''}</p></section>
  ${ox != null || yes.length ? `<section><h2>Zählt nicht mit</h2><dl class="ctx">${ox != null ? `<div><dt>Sauerstoff</dt><dd>${M.spo2[2](ox)}</dd></div>` : ''}${yes.length ? `<div><dt>Training davor</dt><dd>${yes.map(x => `${esc(lab(x))}, ${x.min}&nbsp;min`).join('<br>')}</dd></div>` : ''}</dl><p class="mut">Sauerstoff schwankt am Handgelenk zu stark. Hartes Training steckt schon in Puls und HRV.</p></section>` : ''}
  <section>${chart({ title: 'Letzte 14 Tage', x: days.map(x => WD[wd(x)]), series: [{ c: 'var(--hi)', v }], fmt: x => de(x) + ' %', tips: days.map((x, i) => `${WD[wd(x)]}, ${fmt(x)}: ${v[i] == null ? 'keine Daten' : v[i] + ' %, ' + band(v[i])[2].toLowerCase()}`) })}</section>
  <details><summary>So wird gerechnet</summary><p>Die App sucht in den 28 Tagen davor deine guten Nächte und nimmt deren mittleren Wert als Normalwert. Nächte, die deutlich aus dem Rahmen fallen, lässt sie dafür weg. Bleibt etwas länger verändert, passt sich der Normalwert an.</p><p>HRV zählt 40 %, Schlaf 25 %, Ruhepuls 20 %, Atemfrequenz 10 % und Hauttemperatur 5 %. Kleine Schwankungen kosten nichts. Weicht etwas sehr stark ab, gibt es zusätzlich Abzug. Eine normale gute Nacht ergibt etwa 85 %.</p><p class="mut">Google Health hat einen eigenen Wert, gibt ihn aber nicht an andere Apps weiter. Er kann deshalb anders ausfallen. Der Wert ist eine Orientierung und keine medizinische Aussage. Fühlst du dich krank, mach Pause, egal was hier steht.</p></details></div>`);
}

function week(c) {
  const { R, D, t, L } = c, W = R.W, sum = d => [...L.filter(x => x.d === d), ...R.P[d]].reduce((a, x) => a + strain(x), 0), top = Math.max(600, ...W.map(sum)), s = sel && W.includes(sel) ? sel : t;
  const say1 = d => { const a = [...L.filter(x => x.d === d).map(x => `${lab(x)} geschafft`), ...R.P[d].map(x => `${lab(x)} geplant`)], z = val(D[d], 'sleep'); return `<b>${WL[wd(d)]}:</b> ${esc(a.length ? a.join(', ') : d < t ? 'kein Training' : 'frei')}${z ? `, ${hm(z)} Schlaf` : ''}`; };
  return `<h2>Belastung und Erholung</h2><div class="wk">${W.map(d => { const z = val(D[d], 'sleep'); return `<button data-a="day" data-v="${d}" aria-pressed="${d === s}" aria-label="${esc(say1(d).replace(/<[^>]+>/g, ''))}"><span class="up">${L.filter(x => x.d === d).map(x => `<i style="height:${strain(x) / top * 100}%"></i>`).join('')}${R.P[d].map(x => `<i class="plan" style="height:${strain(x) / top * 100}%"></i>`).join('')}</span><b>${WD[wd(d)]}</b><span class="dn"><i style="height:${Math.min(1, (z || 0) / 600) * 100}%"></i></span></button>`; }).join('')}</div><p class="wkt" aria-live="polite">${say1(s)}</p><p class="key">Belastung oben, Schlaf unten</p>`;
}
// Inhalt einer Kachel: [HTML, Aktion beim Antippen, Wert dazu]
function face(k, s, c) {
  const { t, R, D, L } = c;
  if (k === 'puls') return [`<h2>Puls<small data-p="src" class="${P.state === 'live' ? 'live' : ''}">${pulseSrc()}</small></h2>${s === 'flach' ? '' : line(pulseVals(60), 'data-p="line"')}<strong>${HEART}<span data-p="bpm">${pulseNow()?.[1] ?? '–'}</span></strong>${s === 'gross' ? '<p data-p="zone"></p>' : ''}`, 'puls'];
  if (k === 'erholung') {
    const q = recNow(c); if (!q) return [`<h2>Erholung</h2><p class="none">${recLeft(c)}</p>`, 'rec'];
    const s0 = q.r.score, b = band(s0), h = `<h2>Erholung${q.d === t ? '' : '<small>gestern</small>'}${s === 'flach' ? `<small>${b[2]}</small>` : ''}</h2>`, z = `<strong>${s0}<small>%</small></strong>`;
    return [s === 'flach' ? h + rbar(s0) + z : s === 'klein' ? h + `<div class="rt"><p>${b[2]}</p>${rbar(s0)}</div>` + z : s === 'breit' ? h + z + `<div class="rt"><p>${b[2]}</p>${rbar(s0)}</div>` : h + z + `<div class="rt"><p>${b[2]}. ${b[3]}</p>${rbar(s0)}</div>` + bars(recDays(c, 14), 100), 'rec'];
  }
  if (BODY[k]) {
    const [n, , f] = M[k], h = hist(D, k), l = h.at(-1); if (!l) return [`<h2>${n}</h2><p class="none">Noch keine Messung</p>`, 'body'];
    return [`<h2>${n}${l[0] === t ? '' : `<small>${l[0] === add(t, -1) ? 'gestern' : dt(l[0]).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' })}</small>`}</h2>${s === 'flach' ? '' : line(h.slice(s === 'klein' ? -8 : -16).map(x => x[1]))}${big(f(l[1]))}${s === 'gross' && h[1] ? `<p>Davor: ${f(h.at(-2)[1])}</p>` : ''}`, 'metric', k];
  }
  if (M[k]) {
    const [n, , f, type] = M[k], a = span(D, k, t, s === 'gross' ? 14 : 7), i = span(D, k, t, 14).findLastIndex(v => v != null), all = span(D, k, t, 14), v = all[i], goal = k === 'steps' ? S.set.steps : k === 'sleep' ? S.set.sleep : null;
    const go = k === 'sleep' ? ['go', 'schlaf'] : ['metric', k], when = i < 0 || i === 13 ? '' : i === 12 ? 'gestern' : dt(add(t, i - 13)).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric' });
    if (v == null) return [`<h2>${n}</h2><p class="none">Noch keine Werte</p>`, ...go];
    const viz = s === 'flach' ? '' : k === 'steps' && s === 'klein' ? pills(v / goal) : type === 'bar' ? bars(a, goal) : line(s === 'klein' ? all.slice(-10) : all), m = mean(all.slice(0, i));
    return [`<h2>${n}${when ? `<small>${when}</small>` : ''}</h2>${viz}${big(f(v))}${s === 'gross' ? `<p>${m == null ? '' : `Dein Schnitt: ${f(m)}`}${goal ? `. Ziel: ${f(goal)}` : ''}</p>` : ''}`, ...go];
  }
  if (k === 'training') {
    const td = R.P[t], x = td[0], dn = L.filter(y => y.d === t), rs = why(t, S.set, L, c.C, c.v, R);
    if (!x) return [`<h2>Heute</h2>${s === 'gross' ? `<ul>${rs.map(y => `<li>${esc(y)}</li>`).join('')}</ul>` : ''}<div class="ttl"><strong>${dn.length ? 'Geschafft' : 'Pause'}</strong><button class="rnd" data-a="log" aria-label="Training eintragen"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button></div>`, 'today'];
    const cnt = x.t === 'k' ? `${R.c.k} von ${R.t.k}` : x.t === 'z' ? `noch ${R.t.z - R.c.z} min` : x.t === 'i' ? `${R.c.i} von ${R.t.i}` : '', at = oclock(x.at);
    return [`<h2>${RING[x.t]}, ${x.min} min${s !== 'klein' ? `<small>${at || cnt}</small>` : ''}</h2>${s === 'gross' ? `<ul>${rs.map(y => `<li>${esc(y)}</li>`).join('')}</ul>` : ''}<div class="ttl"><strong>${soft(x.t === 'z' ? 'Zone 2' : lab(x))}</strong>${x.t === 'k' ? '<button class="rnd" data-a="go" data-v="gym" aria-label="Gym eintragen"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>' : `<button class="rnd" data-a="done" data-v="${esc(x.key)}" aria-label="${esc(lab(x))} erledigt"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>`}</div>${td[1] && s !== 'klein' ? `<p>Danach ${esc(lab(td[1]))}</p>` : ''}`, 'today'];
  }
  if (k === 'load') return [week(c)];
  // Zuletzt angesehene Übung, sonst die mit den meisten Einträgen
  const all = [...new Set(S.log.flatMap(x => x.t === 'k' ? exOfLog(x) : []))].map(e => [e, past(S.log, e)]).filter(x => x[1].length).sort((a, b) => b[1].length - a[1].length), p = all.find(x => same(x[0], G.ex || '')) || all[0];
  if (!p) return ['<h2>Gym-Fortschritt</h2><p class="none">Trag im Bereich „Gym“ deine Sätze ein, dann siehst du hier deinen Fortschritt</p>', 'go', 'gym'];
  const h = p[1], b = h.at(-1).top;
  return [`<h2>${esc(cap1(p[0]))}</h2>${s === 'flach' ? '' : line(h.slice(-12).map(x => b.kg ? x.top.kg : x.top.reps))}<strong>${b.kg ? de(b.kg, 1) : b.reps}<small>${b.kg ? 'kg' : 'Wdh.'}</small></strong>${s === 'gross' ? `<p>${h.length > 1 ? `${delta(h[0].top, b).t} seit ${fmt(h[0].d)}` : 'Zum ersten Mal eingetragen'}</p>` : ''}`, 'ex', p[0]];
}
/* Gym-Besuch vom iPhone: erst nachfragen, dann eintragen. Wer nur vorbeiläuft, sagt Nein. */
const when = d => d === now() ? 'heute' : d === add(now(), -1) ? 'gestern' : `am ${WL[wd(d)]}, ${fmt(d)}`, timeOf = ms => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';
function visitCard() {
  const v = visits(S)[0]; if (!v) return '';
  return `<article class="hero"><h2>Warst du im Gym?</h2><p>Dein iPhone war ${when(v.d)} um ${timeOf(v.at)} dort${v.min ? `, ${v.min} Minuten lang` : ''}. Was hast du trainiert?</p><div class="act">${(names().length ? names() : ['Gym']).map(n => `<button class="fill" data-a="vyes" data-v="${esc(n)}">${esc(n)}</button>`).join('')}<button data-a="vno">Nichts</button></div></article>`;
}
function visitSheet() {
  const v = lastVisit();
  modal('', `<div class="sheet"><header><h2>Gym-Besuche erkennen</h2><button data-a="close">Schließen</button></header>${link() && !isDemo ? `${v ? `<p>Letzte Meldung: ${when(iso(new Date(v.at)))} um ${timeOf(v.at)}. Beim nächsten Öffnen fragt die App nach, ob du trainiert hast.</p>` : `<p>Kommst du im Gym an, schickt dein iPhone das Wort „Gym“ in deinen privaten Speicher. Beim nächsten Öffnen fragt die App nach, ob du trainiert hast.</p>`}
  <details ${v ? '' : 'open'}><summary>Anleitung</summary><ol><li>Öffne die App „Kurzbefehle“ und leg eine Automation an: „Ankommen“, dein Gym als Ort, „Sofort ausführen“. Hast du sie schon, öffne sie.</li><li>Füg genau eine Aktion hinzu: „Inhalte von URL abrufen“.</li><li>Tippe in der Aktion auf „URL“ und füg die Adresse ein.<div class="act"><button data-a="copy" id="vurl" disabled>Adresse wird geladen …</button></div></li><li>Klapp die Aktion mit dem kleinen Pfeil oder „Mehr anzeigen“ auf. Stell die Methode von GET auf POST.</li><li>Füg bei „Header“ einen Eintrag hinzu. Links schreibst du <code>Authorization</code>, rechts fügst du deinen Schlüssel ein.<div class="act"><button data-a="copy" data-v="key">Schlüssel kopieren</button></div></li><li>Lass den Haupttext auf JSON und füg ein Feld vom Typ „Text“ hinzu. Links schreibst du <code>body</code>, ganz klein, rechts <code>Gym</code>.</li><li>Starte den Kurzbefehl einmal mit dem Play-Knopf. Fragt das iPhone nach api.github.com, wähl „Immer erlauben“.</li><li>Komm hierher zurück und tippe auf „Prüfen“.</li></ol></details>
  <p class="tell" role="status"></p><div class="act"><button class="fill" data-a="vcheck">Prüfen</button></div>
  <details><summary>Auch die Dauer erfassen</summary><p>Leg eine zweite Automation an: „Verlassen“, derselbe Ort, dieselbe Aktion. Nur rechts neben <code>body</code> steht <code>Gym Ende</code>.</p></details><p class="mut">Wenn du deinen Schlüssel später erneuerst, tausch ihn auch im Kurzbefehl aus.</p>` : `<p>${isDemo ? 'In den Beispieldaten geht das nicht. Tippe oben auf Beenden.' : 'Richte zuerst unter „Mehr“ und „Abgleich“ deinen Speicher ein. Dort legt dein iPhone den Besuch ab.'}</p>`}</div>`);
  if ($('#vurl')) visitUrl().then(u => { const b = $('#vurl'); if (b) { b.dataset.v = u; b.disabled = false; b.textContent = 'Adresse kopieren'; } }, e => { const b = $('#vurl'); if (b) b.textContent = 'Nicht geladen'; tell(e.status ? e.message : 'Keine Verbindung zu GitHub. Schließ das Fenster und versuch es noch mal.'); });
}
/* Körperwerte: was der Body Analyzer im Gym anzeigt */
function bodyBox(c) {
  const r = Object.keys(BODY).map(k => [k, hist(c.D, k)]).filter(x => x[1].length);
  return `<section class="wide"><h2>Körperwerte</h2>${r.length ? `<div class="rows">${r.map(([k, h]) => { const [d, v] = h.at(-1), p = h.at(-2), z = p && Math.round((v - p[1]) * 10) / 10; return `<button data-a="metric" data-v="${k}"><span><b>${M[k][0]}</b><small>${fmt(d)}${p ? `<br>${z ? (z > 0 ? '+' : '−') + de(Math.abs(z), 1) : 'gleich'}` : ''}</small></span>${spark(h.slice(-12).map(x => x[1]), 'currentColor')}<strong>${M[k][2](v)}</strong></button>`; }).join('')}</div>` : '<p>Trag ein, was der Body Analyzer im Gym anzeigt. Dann siehst du hier, wie sich die Werte entwickeln.</p>'}<div class="act"><button data-a="body">Messung eintragen</button></div></section>`;
}
function bodySheet(d = now()) {
  const o = S.own.days[d] || {}, has = x => Object.values(x).some(v => v != null), old = Object.keys(S.own.days).filter(x => x !== d && has(S.own.days[x])).sort().reverse().slice(0, 8);
  modal('', `<form id="bform" class="sheet" method="dialog"><header><h2>Messung eintragen</h2><button type="button" data-a="close">Abbrechen</button></header><p class="mut">Übernimm die Zahlen aus der Basic-Fit App. Was du nicht hast, lässt du leer. Die Einheit gilt für alle Messungen.</p><label class="fld">Tag<input type="date" name="d" value="${d}" max="${now()}" required></label>
  ${Object.entries(BODY).map(([k, [a, b]]) => `<div class="fld"><label for="b-${k}">${M[k][0]}</label><div class="duo"><input id="b-${k}" type="number" inputmode="decimal" step="any" name="${k}" min="${a}" max="${b}" value="${o[k] ?? ''}">${UNIT[k] ? `<select name="u-${k}" aria-label="Einheit für ${M[k][0]}">${['kg', '%'].map(u => `<option ${u === unit(k) ? 'selected' : ''}>${u}</option>`).join('')}</select>` : `<span>${k === 'fat' ? '%' : 'kg'}</span>`}</div></div>`).join('')}
  <p class="tell" role="status"></p><div class="act"><button class="fill">Speichern</button>${has(o) ? '<button type="button" data-a="bodydel">Messung löschen</button>' : ''}</div>${old.length ? `<section><h2>Ältere Messung ändern</h2><div class="chips wrap">${old.map(x => `<button type="button" data-a="body" data-v="${x}">${fmt(x)}</button>`).join('')}</div></section>` : ''}</form>`);
}
// Leere Felder werden als null gespeichert, damit das Löschen auch auf dem zweiten Gerät ankommt
function saveBody(d, v, msg, units) {
  const o = S.own.days[d] || {}, was = Object.fromEntries(Object.keys({ ...o, ...v }).map(k => [k, o[k] ?? null])), set = (x, u) => put(s => { s.own = { days: { ...s.own.days, [d]: x }, workouts: [], at: Date.now() }; if (u) { s.set.unit = u; s.set.u = Date.now(); } });
  set({ ...o, ...v }, units); say(msg, () => set(was));
}
const themeSeg = () => `<fieldset class="seg"><legend>Hell oder dunkel</legend>${[['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([v, l]) => `<label><input type="radio" name="theme" value="${v}" ${(S.set.theme || 'auto') === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}</fieldset>`;
const looks = () => { const { c, a } = look(S.set); return `${themeSeg()}<fieldset class="seg dots"><legend>Tönung: <output>${TINTS[c]}</output></legend>${Object.entries(TINTS).map(([k, n]) => `<label><input type="radio" name="tint" value="${k}" ${k === c ? 'checked' : ''}><span data-tint="${k}"><b class="vh">${n}</b></span></label>`).join('')}</fieldset><label class="range"><b>Glas</b><input type="range" name="glass" min="0" max="100" value="${a}"><span aria-hidden="true"><i>Klar</i><i>Getönt</i></span></label>`; };
function heute(c) {
  const T = layout(S.set.tiles), on = T.filter(x => x.on), off = T.filter(x => !x.on), has = Object.keys(c.D).length;
  const state = busy || (S.google.at ? 'Fitbit ' + agoTxt(S.google.at) : '');
  return `<header class="top"><div><h1>Heute</h1><p>${dt(c.t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}${state ? `<span class="state">${state}</span>` : ''}</p></div><div class="act">${S.set.client && !isDemo && !editing && !busy ? '<button class="ico" data-a="sync" aria-label="Fitbit aktualisieren"><svg viewBox="0 0 24 24"><path d="M19.5 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4v5h-5"/></svg></button>' : ''}${editing ? '' : '<button data-a="edittiles">Anpassen</button>'}</div></header>
  ${editing ? '<p class="hint">Halte eine Kachel gedrückt und zieh sie an ihren Platz. Tippe sie an, um die Größe zu ändern.</p>' : ''}
  ${editing ? '' : visitCard()}
  ${!has && !editing ? `<article class="hero"><h2>Fitbit verbinden</h2><p>Dann füllen sich die Kacheln mit Schlaf, Schritten und Puls.</p><div class="act"><button class="fill" data-a="sub" data-v="fitbit">Verbinden</button><button data-a="demo">Beispieldaten ansehen</button></div></article>` : ''}
  <div class="tiles ${editing ? 'edit' : ''}">${on.map((x, i) => { const [h, a, v] = face(x.k, x.s, c), n = TILES[x.k][0]; return `<article class="tile s-${x.s} t-${x.k}" style="order:${i}" data-k="${x.k}" data-s="${x.s}">${a && !editing ? `<button class="hit" data-a="${a}" ${v ? `data-v="${v}"` : ''} aria-label="${n} öffnen"></button>` : ''}<div class="in" ${editing ? 'inert' : ''}>${h}</div>${editing ? `<button class="hit" data-a="tile" data-v="${x.k}" aria-label="${n} anpassen, mit den Pfeiltasten verschieben"></button><button class="rm" data-a="hide" data-v="${x.k}" aria-label="${n} ausblenden"><svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg></button>` : ''}</article>`; }).join('')}</div>
  ${editing ? `<section><h2>Ausgeblendet</h2>${off.length ? `<div class="chips wrap">${off.map(x => `<button data-a="show" data-v="${x.k}">+ ${TILES[x.k][0]}</button>`).join('')}</div>` : '<p>Alle Kacheln sind sichtbar.</p>'}</section><section>${looks()}<div class="act"><button data-a="resettiles">Startanordnung wiederherstellen</button></div></section><div class="done"><button class="fill" data-a="edittiles">Fertig</button></div>` : ''}`;
}
const setTile = f => setS(s => { const T = layout(s.tiles); f(T); s.tiles = T; });
function tileSheet(k) {
  const x = layout(S.set.tiles).find(y => y.k === k), d = TILES[k], opt = (name, q, v, h) => `<label><input type="radio" name="${name}" value="${q}" data-k="${k}" ${q === v ? 'checked' : ''}>${h}</label>`;
  $('#sheet').className = 'cfg';
  $('#sheet').innerHTML = `<div class="sheet"><header><h2>${d[0]}</h2><button data-a="close">Fertig</button></header>${d[1].length > 1 ? `<fieldset class="seg szs"><legend>Größe</legend>${d[1].map(q => opt('tsize', q, x.s, `<span><i class="g-${q}"></i>${SIZES[q]}</span>`)).join('')}</fieldset>` : '<p>Diese Kachel gibt es nur in einer Größe.</p>'}</div>`;
  if (!$('#sheet').open) $('#sheet').showModal(); reveal(k);
}
// Holt die Kachel über das Menü, damit man die Änderung sofort sieht.
const reveal = k => { const e = $(`.tile[data-k="${k}"]`); if (e) scrollTo({ top: scrollY + e.parentElement.getBoundingClientRect().top + e.offsetTop - 40, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
const shift = (k, n) => setTile(T => { const v = T.filter(x => x.on), i = v.findIndex(x => x.k === k), o = v[i + n]; if (!o) return; const a = T.indexOf(v[i]), b = T.indexOf(o);[T[a], T[b]] = [T[b], T[a]]; });
const about = x => `<p class="mut">${[oclock(x.at), x.name && x.name !== lab(x) ? `„${esc(x.name)}“` : '', `${x.min} min, ${hard(x)}`].filter(Boolean).join(', ')}</p>${how(x).length ? `<ul class="dots">${how(x).map(y => `<li>${esc(y)}</li>`).join('')}</ul>` : ''}`;
const KIND = [['f', 'Fußballtraining'], ['s', 'Spiel'], ['t', 'Turnier'], ['k', 'Gym'], ['z', 'Ausdauer'], ['i', 'Intervalle'], ['-', 'Kein Sport']];
const kindSel = (n, t) => `<select data-c="kind" data-v="${esc(keyOf(n))}" aria-label="Art von ${esc(n)}">${KIND.map(([k, l]) => `<option value="${k}" ${k === t ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const acts = x => x.t === 'k' ? `<button class="fill" data-a="gymon" data-v="${x.d}">Im Gym eintragen</button>` : `<button class="fill" data-a="done" data-v="${esc(x.key)}">Erledigt</button><button data-a="log" data-v="${esc(x.key)}">Eintragen</button>`;
const modal = (cl, h) => { const e = $('#sheet'); e.className = cl; e.innerHTML = h; if (!e.open) e.showModal(); };
const find = k => Object.values(ctx().R.P).flat().find(x => x.key === k);
// Eine geplante Einheit: abhaken, verschieben oder auslassen
function itemSheet(k) {
  const x = find(k); if (!x) return; const t = now(), W = ctx().R.W.filter(d => d >= t && d !== x.d);
  modal('', `<div class="sheet"><header><h2>${esc(lab(x))}</h2><button data-a="close">Schließen</button></header><section><h2>${WL[wd(x.d)]}, ${fmt(x.d)}</h2>${about(x)}${x.d <= t ? `<div class="act">${acts(x)}</div>` : ''}</section>
  ${x.cal ? `<label class="fld">Das ist${kindSel(x.name, x.t)}</label><p class="mut">Gilt für alle Termine mit diesem Namen, auch in Zukunft.</p>` : W.length && x.d >= t ? `<fieldset class="seg"><legend>Diese Woche verschieben auf</legend>${W.map(d => `<button data-a="move" data-v="${esc(k)}" data-d="${d}">${WL[wd(d)]}</button>`).join('')}</fieldset>` : ''}
  <div class="act"><button data-a="move" data-v="${esc(k)}" data-d="">Diesmal auslassen</button></div></div>`);
}
// Früher stand an jedem Tag eine bestimmte Einheit, jetzt nur noch „Gym“
const weekOf = d => [...new Set(S.set.week[d].map(c => c.length > 1 ? 'k' : c))];
function weekSheet() {
  const s = S.set, opt = [['k', 'Gym'], ['z', 'Zone 2'], ['i', 'Intervalle'], ['f', 'Fußball']];
  modal('', `<div class="sheet"><header><h2>Deine Woche</h2><button data-a="close">Fertig</button></header><p class="mut">Tippe an, was du an welchem Tag machst. Das gilt für jede Woche.${S.cal.ev.length ? ' Fußball kommt aus deinem Kalender, das musst du hier nicht eintragen.' : ''}</p>${[1, 2, 3, 4, 5, 6, 0].map(d => `<fieldset class="seg"><legend>${WL[d]}</legend>${opt.map(([k, l]) => `<label><input type="checkbox" name="wk" value="${d}|${esc(k)}" ${weekOf(d).includes(k) ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</fieldset>`).join('')}<label class="fld">Minuten pro Zone-2-Einheit<input type="number" inputmode="numeric" name="zmin" min="5" max="300" value="${s.zmin}"></label></div>`);
}
const gymPrev = l => l.length ? l.map(g => `<li><b>${esc(g.n)}</b><small>${g.ex.length ? g.ex.map(e => esc(exShow(e))).join('<br>') : 'Noch keine Übungen'}</small></li>`).join('') : '<li>Noch nichts erkannt.</li>';
function gymSheet() {
  modal('', `<form id="pform" class="sheet" method="dialog"><header><h2>Dein Gym-Plan</h2><button type="button" data-a="close">Abbrechen</button></header><label class="fld">Plan<textarea name="gym" rows="13" spellcheck="false" autocapitalize="sentences">${esc(gymText(S.set.gym))}</textarea></label><p class="mut">Schreib den Namen der Einheit, darunter eine Übung pro Zeile, zum Beispiel <code>Bankdrücken 4x8 60 kg</code>. Vor der nächsten Einheit kommt eine Leerzeile. Du kannst deinen Plan auch einfügen oder abfotografieren: Tippe ins Feld und wähle „Text scannen“.</p><section><h2>So versteht es die App</h2><ul class="prev">${gymPrev(S.set.gym)}</ul></section><div class="act"><button class="fill">Plan speichern</button></div></form>`);
}
function today() {
  const c = ctx(), { t, R, L, r, v } = c, rs = why(t, S.set, L, c.C, v, R); if (r.v != null) rs.unshift(...r.why);
  $('#sheet').className = ''; $('#sheet').innerHTML = `<div class="sheet"><header><h2>Heute</h2><button data-a="close">Schließen</button></header><ul>${[...L.filter(x => x.d === t).map(x => `${lab(x)} geschafft, ${x.min} min`), ...rs].map(y => `<li>${esc(y)}</li>`).join('')}</ul>${R.P[t].map(x => `<section><h2>${esc(lab(x))}</h2>${about(x)}<div class="act">${acts(x)}</div></section>`).join('')}${R.P[t].length ? '' : '<div class="act"><button class="fill" data-a="log">Training eintragen</button></div>'}</div>`;
  if (!$('#sheet').open) $('#sheet').showModal();
}
function rows(c, keys) {
  return `<div class="rows">${keys.map(k => { const [n, , f] = M[k], a = span(c.D, k, c.t, 14), i = a.findLastIndex(v => v != null); if (i < 0) return ''; const m = mean(a.slice(0, i)), d = m == null ? '' : a[i] > m * 1.02 ? 'über deinem Schnitt' : a[i] < m * .98 ? 'unter deinem Schnitt' : 'wie immer';
    return `<button data-a="metric" data-v="${k}"><span><b>${n}</b><small>${i === 13 ? d || 'heute' : fmt(add(c.t, i - 13))}</small></span>${spark(a, 'currentColor')}<strong>${f(a[i])}</strong></button>`; }).join('')}</div>`;
}

/* ---------- Training ---------- */
function training(c) {
  const { t, R, L } = c, C = R.c, T = R.t, meter = (k, n, a, b, u = '') => b || a ? `<div class="met"><span>${n}</span><p><i class="${k}" style="width:${Math.min(100, a / Math.max(b, 1) * 100)}%"></i></p><b>${a} von ${b}${u}</b></div>` : '';
  const ws = Array.from({ length: 10 }, (_, i) => add(mon(t), (i - 9) * 7)), sum = TY.map(([k, name]) => ({ name, c: `var(--${k})`, v: ws.map(m => L.filter(x => cls(x.t) === k && x.d >= m && x.d <= add(m, 6)).reduce((a, x) => a + strain(x), 0)) }));
  const hs = [...L].sort((a, b) => a.d === b.d ? (a.id < b.id ? 1 : -1) : a.d < b.d ? 1 : -1);
  return `<header class="top"><h1>Plan</h1><button class="fill" data-a="log">Eintragen</button></header><div class="two">
  <section><h2>Diese Woche</h2>${meter('k', 'Gym', C.k, T.k)}${meter('z', 'Zone 2', C.z, T.z, ' min')}${meter('i', 'Intervalle', C.i, T.i)}${meter('f', 'Fußball', C.f, T.f)}</section>
  <section><h2>Wochenplan</h2><div class="days">${R.W.map(d => `<div class="${d === t ? 'now' : ''}"><b>${WD[wd(d)]} ${dt(d).getDate()}.</b><p>${L.filter(x => x.d === d).map(x => `<span class="chip">${esc(lab(x))}</span>`).join('')}${R.P[d].map(x => `<button class="chip pl" data-a="item" data-v="${esc(x.key)}">${esc(lab(x))}${x.at ? `, ${oclock(x.at).slice(0, -4)}` : ''}</button>`).join('') || (L.some(x => x.d === d) ? '' : '<span class="mut">frei</span>')}</p></div>`).join('')}</div><p class="mut">Gefüllt ist erledigt, umrandet ist geplant. Tippe Geplantes an, um es abzuhaken oder zu verschieben.</p><div class="act"><button data-a="week">Woche bauen</button>${R.moved ? '<button data-a="unmove">Änderungen dieser Woche zurücknehmen</button>' : ''}</div></section>
  ${calSection(c)}
  <section>${chart({ title: 'Belastung pro Woche', x: ws.map(m => dt(m).getDate() + '.' + (dt(m).getMonth() + 1) + '.'), series: sum, fmt: v => de(v), tips: ws.map((m, i) => `Ab ${fmt(m)}: ` + (sum.filter(s => s.v[i]).map(s => `${s.name} ${de(s.v[i])}`).join(', ') || 'nichts eingetragen')), note: 'Minuten mal Anstrengung von 1 bis 10. Ein Spiel zählt deshalb mehr als ein Training und Zone 2 weniger.' })}</section>
  <section class="wide"><h2>Letzte Einheiten</h2>${hs.length ? `<ul class="hist">${hs.slice(0, 12).map(x => `<li><i class="${cls(x.t)}"></i><div><b>${esc(x.t === 'z' ? 'Zone 2' : lab(x))}</b>, ${x.min} min${x.hr ? `, Puls ${esc(x.hr)}` : ''}<small>${WD[wd(x.d)]}, ${fmt(x.d)}${x.from ? `, erkannt von ${x.from}` : ''}${x.note ? ', ' + esc(x.note) : ''}</small>${x.sets.length ? `<small>${sum1(x)}</small>` : ''}</div><button data-a="edit" data-v="${esc(x.id)}">Ändern</button></li>`).join('')}</ul>` : '<p>Noch nichts eingetragen. Trag dein letztes Training ein, dann siehst du hier deinen Verlauf.</p>'}</section></div>`;
}

/* ---------- Kalender ---------- */
const aboForm = () => `<form id="aform"><label class="fld">Abo-Link<input name="abo" value="${esc(S.set.abo)}" inputmode="url" placeholder="webcal://…" autocapitalize="off" autocomplete="off" spellcheck="false" required pattern="\\s*([wW][eE][bB][cC][aA][lL][sS]?|[hH][tT][tT][pP][sS]?)://\\S+\\s*" title="Der Link beginnt mit webcal:// oder https://"></label><button class="fill">${S.set.abo ? 'Link speichern' : 'Abo starten'}</button></form>`;
function calSection(c) {
  const E = sport(S).filter(e => e.d >= c.t).sort((a, b) => a.d === b.d ? (a.s ?? 0) - (b.s ?? 0) : a.d < b.d ? -1 : 1), n = f => E.filter(e => f.includes(e.t)).length, many = (k, one, more) => k ? `${k} ${k === 1 ? one : more}` : '';
  if (!S.cal.ev.length) return `<section class="wide"><h2>Nächste Termine</h2><p>Verbinde deinen Kalender. Die App findet darin Trainings, Spiele und Turniere und lässt alles andere weg.</p><div class="act"><button data-a="sub" data-v="cal">Kalender verbinden</button></div></section>`;
  const row = e => `<li><b>${WD[wd(e.d)]}, ${dt(e.d).getDate()}.${dt(e.d).getMonth() + 1}.</b><span>${esc(e.n)}${e.s ? `<small>${oclock(e.s)}</small>` : ''}</span></li>`, M = Object.entries(E.slice(5).reduce((o, e) => { (o[e.d.slice(0, 7)] ??= []).push(e); return o; }, {}));
  return `<section class="wide"><h2>Nächste Termine</h2>${E.length ? `<ul class="dates">${E.slice(0, 5).map(row).join('')}</ul>${M.length ? `<details><summary>Alle ${E.length} Termine</summary>${M.map(([m, l]) => `<h3>${dt(m + '-01').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</h3><ul class="dates">${l.map(row).join('')}</ul>`).join('')}</details>` : ''}<p class="mut">Bis ${fmt(E.at(-1).d)}: ${[many(n('f'), 'Training', 'Trainings'), many(n('s'), 'Spiel', 'Spiele'), many(n('t'), 'Turnier', 'Turniere'), many(n('kzi'), 'andere Einheit', 'andere Einheiten')].filter(Boolean).join(', ')}.</p>` : '<p>In deinem Kalender steht gerade kein kommender Sporttermin.</p>'}<div class="act"><button data-a="sub" data-v="cal">Kalender einstellen</button></div></section>`;
}
function calPage(c) {
  // Gleiche Titel stehen hier nur einmal, weil die Art für den Namen gilt
  const G = new Map(), gl = link(), has = S.cal.ev.length; for (const e of events(S).filter(e => e.d >= c.t).sort((a, b) => a.d < b.d ? -1 : 1)) { const g = G.get(keyOf(e.n)); g ? g.c++ : G.set(keyOf(e.n), { ...e, c: 1 }); }
  const all = [...G.values()], yes = all.filter(e => e.t !== '-'), no = all.filter(e => e.t === '-'), row = e => `<li><span><b>${esc(e.n)}</b><small>${e.c === 1 ? `am ${fmt(e.d)}` : `${e.c} Termine`}</small></span>${kindSel(e.n, e.t)}</li>`;
  return `<section>${gl ? S.set.abo ? `<h2>Abo von ${esc(S.set.abo.replace(/^\w+:\/\//, '').split('/')[0])}</h2><p>Wird alle 6 Stunden geholt${S.cal.at ? `, Stand ${agoTxt(S.cal.at)}` : ''}.${S.cal.err ? ' <b>Der Link ließ sich zuletzt nicht laden. Prüf, ob er noch stimmt.</b>' : ''}</p><details><summary>Link ändern</summary>${aboForm()}</details>` : `<h2>Kalender abonnieren</h2>${aboForm()}` : '<h2>Kalender abonnieren</h2><p>Dafür brauchst du zuerst den Abgleich.</p><div class="act"><button data-a="sub" data-v="sync">Abgleich einrichten</button></div>'}
    <details><summary>So bekommst du den Link</summary><ol><li><b>Team-App:</b> Such dort „Kalender abonnieren“, kopier den Link und füg ihn oben ein.</li><li><b>Google Kalender:</b> Am Computer in den Einstellungen deines Kalenders steht die „Privatadresse im iCal-Format“. Füg sie oben ein.</li><li><b>iPhone-Kalender:</b> Der hat keinen eigenen Export. Nimm dafür den Kurzbefehl.</li><li><b>Datei:</b> Hast du eine Datei mit der Endung .ics, lade sie direkt hoch.</li></ol></details></section>
  <section><h2>Kalender-Datei</h2><div class="act"><label class="file"><input type="file" data-c="cal" accept=".ics,.ical,.txt,text/calendar,text/plain" multiple><span>Datei hochladen</span></label>${has ? '<button data-a="calwipe">Kalender entfernen</button>' : ''}</div>
    <details><summary>iPhone-Kalender automatisch mit einem Kurzbefehl</summary>${gl ? `<ol><li>Öffne „Kurzbefehle“ und tippe auf +.</li><li>Füge „Kalenderereignisse suchen“ hinzu. Filter: Startdatum ist in den nächsten 60 Tagen. Willst du nur bestimmte Kalender, füg den Filter „Kalender“ dazu.</li><li>Füge „Text“ hinzu, mit sechs Zeilen:<br>1. das Wort <code>Kalender</code><br>2. die Variable „Kalenderereignisse“, darin „Startdatum“, Datumsformat ISO 8601 mit Uhrzeit<br>3. das Wort <code>Ende</code><br>4. noch mal die Variable, darin „Enddatum“, gleiches Format<br>5. das Wort <code>Titel</code><br>6. noch mal die Variable, darin „Titel“</li><li>Füge „Base64-codieren“ hinzu. Zeilenumbrüche: keine.</li><li>Füge „Inhalte von URL abrufen“ hinzu und setz diese Adresse ein. Ersetz DATUM durch „Aktuelles Datum“ im eigenen Format <code>yyyy-MM-dd-HHmmss</code>.<br><code>https://api.github.com/repos/${esc(gl.repo)}/contents/apple/DATUM.txt</code></li><li>Methode: PUT. Neuer Header: <code>Authorization</code>, als Wert dein kopierter Schlüssel.</li><li>Haupttext: JSON, zwei Textfelder. <code>message</code> bekommt das Wort Kalender, <code>content</code> das Ergebnis von „Base64-codieren“.</li><li>Starte ihn und öffne diese App. Unter „Automation“ kannst du ihn täglich laufen lassen.</li></ol><div class="act"><button class="fill" data-a="key">Schlüssel kopieren</button><button data-a="url">Adresse kopieren</button></div>` : '<p>Richte zuerst unter „Mehr“ und „Abgleich“ deinen Speicher ein. Der Kurzbefehl legt deinen Kalender dort ab.</p>'}</details></section>
  ${all.length ? `<section><h2>Was zählt als Sport?</h2><p class="mut">Stimmt etwas nicht, wähl rechts die richtige Art. Sie gilt für alle Termine mit diesem Namen.</p><details><summary>Sport: ${yes.length}</summary><ul class="cal">${yes.slice(0, 80).map(row).join('')}</ul></details><details><summary>Kein Sport: ${no.length}</summary><ul class="cal">${no.slice(0, 80).map(row).join('')}</ul></details></section>` : ''}`;
}
async function loadCal(files) {
  const old = S.cal; let cal = S.cal, n = 0;
  try { for (const f of files) { const r = readCal(await f.text(), now(), f.name); if (!r) throw new Error(`„${f.name}“ ist keine Kalender-Datei. Sie muss auf .ics enden.`); cal = mergeCal(cal, r); n += r.ev.length; } } catch (e) { return say(e.message); }
  if (!n) return say('In der Datei sind keine Termine aus den letzten 4 Wochen oder den nächsten 6 Monaten.');
  const cnt = {}; put(s => s.cal = cal); for (const e of events(S)) if (e.d >= now()) cnt[e.t] = (cnt[e.t] || 0) + 1;
  const got = KIND.filter(([k]) => k !== '-' && cnt[k]).map(([k, l]) => `${cnt[k]}× ${l}`).join(', '); say(got ? `Erkannt: ${got}.` : 'Eingelesen, aber kein Sport erkannt. Unter „Kein Sport“ kannst du es zuordnen.', () => put(s => s.cal = old));
}

/* ---------- Schlaf ---------- */
function schlaf(c) {
  const ds = Array.from({ length: 14 }, (_, i) => add(c.t, i - 13)), last = ds.findLast(d => c.D[d]?.sleep), x = ds.map(d => WD[wd(d)]);
  if (!last) return `<header class="top"><h1>Schlaf</h1></header><section><p>Noch keine Nächte. Trag dein Fitbit im Schlaf und verbinde es hier, dann siehst du Dauer, Phasen und Schlafzeiten.</p><div class="act"><button class="fill" data-a="sub" data-v="fitbit">Daten verbinden</button><button data-a="demo">Mit Beispieldaten ansehen</button></div></section>`;
  const s = c.D[last].sleep, tot = s.asleep + s.awake, nights = ds.map(d => c.D[d]?.sleep), have = nights.filter(Boolean), dif = s.asleep - S.set.sleep, a = Math.min(...have.map(n => n.bed)) - 15, b = Math.max(...have.map(n => n.up)) + 15;
  const avgBed = mean(have.map(n => n.bed)), avgUp = mean(have.map(n => n.up)), sway = mean(have.map(n => Math.abs(n.bed - avgBed)));
  return `<header class="top"><h1>Schlaf</h1></header><article class="hero"><p>${last === c.t ? 'Letzte Nacht' : 'Nacht auf ' + WL[wd(last)] + ', ' + fmt(last)}</p><strong>${hm(s.asleep)}</strong><ul><li>${Math.abs(dif) < 10 ? 'Genau dein Ziel.' : hm(Math.abs(dif)) + (dif < 0 ? ' unter' : ' über') + ' deinem Ziel von ' + hm(S.set.sleep) + '.'}</li><li>Von ${clock(s.bed)} bis ${clock(s.up)} Uhr, davon ${Math.round(s.asleep / tot * 100)} % geschlafen.</li></ul></article>
  <div class="two"><section><h2>Phasen der Nacht</h2>${night(s)}<ul class="stg">${STG.slice().reverse().map(([k, n]) => `<li><i style="background:var(--${k})"></i>${n}<b>${hm(s[k])}</b><span>${Math.round(s[k] / tot * 100)} %</span></li>`).join('')}</ul></section>
  <section>${chart({ title: 'Letzte 14 Nächte', x, mins: true, goal: S.set.sleep, fmt: v => de(v / 60, 1) + ' h', series: STG.slice(1).reverse().map(([k, name]) => ({ name, c: `var(--${k})`, v: nights.map(n => n ? n[k] : null) })), tips: ds.map((d, i) => `${WD[wd(d)]}, ${fmt(d)}: ${nights[i] ? hm(nights[i].asleep) + ` (${nights[i].deep} min tief, ${nights[i].rem} min REM)` : 'keine Daten'}`), note: `Im Schnitt ${hm(mean(have.map(n => n.asleep)))} pro Nacht. Die gestrichelte Linie ist dein Ziel.` })}</section>
  <section><h2>Schlafzeiten</h2><div class="bed">${ds.map((d, i) => `<div><b>${x[i]}</b><p>${nights[i] ? `<i style="left:${(nights[i].bed - a) / (b - a) * 100}%;width:${(nights[i].up - nights[i].bed) / (b - a) * 100}%"></i>` : ''}</p><span>${nights[i] ? clock(nights[i].bed) + ' bis ' + clock(nights[i].up) : ''}</span></div>`).join('')}</div><p class="mut">Du schläfst meist gegen ${clock(avgBed)} ein und stehst gegen ${clock(avgUp)} auf. Deine Einschlafzeit schwankt im Schnitt um ${Math.round(sway)} min.</p></section>
  <section><h2>Im Schlaf gemessen</h2>${rows(c, ['hrv', 'rhr', 'resp', 'temp', 'spo2']) }</section></div>`;
}

/* ---------- Verlauf ---------- */
function verlauf(c) {
  const [n, , f, type] = M[metric], a = span(c.D, metric, c.t, range), prev = mean(span(c.D, metric, add(c.t, -range), range)), m = mean(a), have = a.filter(v => v != null), g = metric === 'steps' ? S.set.steps : metric === 'sleep' ? S.set.sleep : null;
  let v = a, x, tips; const D0 = i => add(c.t, i - range + 1);
  if (range > 90) { const k = Math.floor(range / 7); v = Array.from({ length: k }, (_, i) => mean(a.slice(range - (k - i) * 7, range - (k - i - 1) * 7))); const w = i => D0(range - (k - i) * 7); x = v.map((_, i) => dt(w(i)).toLocaleDateString('de-DE', { month: 'short' })); tips = v.map((q, i) => `Woche ab ${fmt(w(i))}: ${q == null ? 'keine Daten' : f(q)}`); }
  else { x = a.map((_, i) => range === 7 ? WD[wd(D0(i))] : dt(D0(i)).getDate() + '.' + (dt(D0(i)).getMonth() + 1) + '.'); tips = a.map((q, i) => `${WD[wd(D0(i))]}, ${fmt(D0(i))}: ${q == null ? 'keine Daten' : f(q)}`); }
  const full = f(1).includes('bpm') ? q => de(q) : metric === 'sleep' ? q => de(q / 60, 1) + ' h' : q => de(q, 1);
  return `<header class="top"><h1>Verlauf</h1></header><nav class="chips" aria-label="Messwert">${Object.keys(M).map(k => `<button data-a="metric" data-v="${k}" aria-pressed="${k === metric}">${M[k][0]}</button>`).join('')}</nav>
  <fieldset class="seg"><legend class="vh">Zeitraum</legend>${[[7, 'Woche'], [30, 'Monat'], [90, '3 Monate'], [364, 'Jahr']].map(([r, l]) => `<label><input type="radio" name="range" value="${r}" ${r === range ? 'checked' : ''}><span>${l}</span></label>`).join('')}</fieldset>
  <section class="wide">${chart({ title: n, type, x, tips, h: 230, goal: g, mins: metric === 'sleep', series: [{ c: 'var(--hi)', v }], fmt: full, note: INFO[metric] + (g ? ' Die gestrichelte Linie ist dein Ziel.' : '') })}</section>
  ${have.length ? `<section class="wide"><dl class="sum"><div><dt>${BODY[metric] ? 'Schnitt' : 'Schnitt pro Tag'}</dt><dd>${f(m)}</dd></div><div><dt>Niedrigster Wert</dt><dd>${f(Math.min(...have))}</dd></div><div><dt>Höchster Wert</dt><dd>${f(Math.max(...have))}</dd></div><div><dt>Zum Zeitraum davor</dt><dd>${prev == null ? 'noch offen' : (m >= prev ? '+' : '−') + f(Math.abs(m - prev))}</dd></div>${g ? `<div><dt>Ziel erreicht</dt><dd>${have.filter(q => q >= g).length} von ${have.length} Tagen</dd></div>` : ''}</dl></section>` : ''}
  ${bodyBox(c)}`;
}

/* ---------- Mehr ---------- */
/* Übersicht mit Unterseiten, wie in den iPhone-Einstellungen */
let sub = null, slideBack = false;
const PAGES = { look: 'Aussehen', goals: 'Ziele', fitbit: 'Fitbit', sync: 'Abgleich', cal: 'Kalender', data: 'Daten und Sicherung' };
const CHEV = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>', lastVisit = () => S.visits.reduce((a, v) => v.at > (a?.at || 0) ? v : a, null);
function mehr(c) {
  if (sub) return `<header class="top sub"><button class="ico" data-a="up" aria-label="Zurück"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h1>${PAGES[sub]}</h1></header>${PAGE[sub](c)}`;
  const s = S.set, k = look(s), n = sport(S).filter(e => e.d >= c.t).length, v = lastVisit(), none = 'Nicht eingerichtet';
  const row = (id, t, x, act = 'sub') => `<li><button data-a="${act}" data-v="${id}"><span><b>${t}</b><small>${x}</small></span>${CHEV}</button></li>`;
  return `<header class="top"><h1>Mehr</h1></header>
  <section><ul class="menu">${row('look', 'Aussehen', `${{ light: 'Hell', dark: 'Dunkel' }[s.theme] || 'Automatisch'}, ${TINTS[k.c]}`)}${row('goals', 'Ziele', `${hm(s.sleep).replace(' h 00', ' h')} Schlaf, ${de(s.steps)} Schritte`)}</ul></section>
  <section><ul class="menu">${row('fitbit', 'Fitbit', S.google.at ? `Geladen ${agoTxt(S.google.at)}` : 'Nicht verbunden')}${row('sync', 'Abgleich', link() ? 'Handy und iPad verbunden' : none)}${row('cal', 'Kalender', S.cal.err ? 'Link lädt nicht' : S.cal.ev.length ? `${n} kommende Sporttermine` : none)}${row('gym', 'Gym-Besuche', v ? `Letzte Meldung ${when(iso(new Date(v.at)))}` : 'Vom iPhone erkennen lassen', 'visit')}</ul></section>
  <section><ul class="menu">${row('data', 'Daten und Sicherung', `Version ${VERSION}`)}</ul></section>`;
}
const PAGE = {
  look: () => `<section>${looks()}</section><section><h2>Kacheln</h2><p>Größe und Reihenfolge änderst du auf „Heute“ mit „Anpassen“.</p></section>`,
  goals: () => { const s = S.set, num = (id, l, v, a, b) => `<label class="fld">${l}<input type="number" inputmode="numeric" name="${id}" value="${esc(v)}" min="${a}" max="${b}" required></label>`; return `<section><form id="sform"><div class="g">${num('sleep', 'Schlaf in Stunden', s.sleep / 60, 4, 12).replace('type="number"', 'type="number" step="0.25"')}${num('steps', 'Schritte pro Tag', s.steps, 1000, 50000)}${num('hf', 'Maximalpuls', s.hf, 150, 230)}</div>
    <p class="mut">Faustformel für den Maximalpuls: 208 minus 0,7 mal Alter. Sie kann um 10 Schläge oder mehr danebenliegen.</p><button class="fill">Ziele speichern</button></form></section>`; },
  fitbit: () => { const s = S.set, C = 'https://console.cloud.google.com/', a = (h, l) => `<a href="${C}${h}" target="_blank" rel="noopener">${l}</a>`, on = s.client && !isDemo, form = `<form id="gform"><label class="fld">Client-ID von Google<input name="client" value="${esc(s.client)}" placeholder="123-abc.apps.googleusercontent.com" autocapitalize="off" autocomplete="off" spellcheck="false" required pattern="\\s*[\\w\\-]+\\.apps\\.googleusercontent\\.com\\s*"></label><button class="fill">${S.google.at && !isDemo ? 'Neu anmelden und laden' : 'Mit Google anmelden'}</button></form>`; return `<section>${on ? `<p>${S.google.at ? `Zuletzt geladen ${agoTxt(S.google.at)}.` : 'Noch nichts geladen.'} Google fragt etwa jede Stunde neu nach deiner Anmeldung.</p><div class="act"><button class="fill" data-a="sync">Jetzt laden</button><button data-a="puls">Puls live</button></div>` : `<p>Melde dich mit dem Google-Konto deines Fitbits an.</p>${form}`}
    ${on ? `<details><summary>Client-ID ändern</summary>${form}</details>` : ''}<details><summary>Client-ID anlegen</summary><ol><li>Öffne die ${a('projectcreate', 'Google Cloud Console')} mit dem Google-Konto deines Fitbits und leg ein Projekt an.</li><li>Schalte die ${a('apis/library/health.googleapis.com', 'Google Health API')} ein.</li><li>Richte unter ${a('auth/overview', 'Google Auth Platform')} die App ein, Zielgruppe „Extern“, und trag dich unter ${a('auth/audience', 'Zielgruppe')} als Testnutzer ein.</li><li>Füge unter ${a('auth/scopes', 'Datenzugriff')} die drei Google-Health-Rechte zum Lesen hinzu: activity_and_fitness, sleep und health_metrics_and_measurements.</li><li>Erstelle unter ${a('auth/clients', 'Clients')} einen Client vom Typ „Webanwendung“.<br>JavaScript-Quelle: <code>${esc(location.origin)}</code><br>Weiterleitungs-URI: <code>${esc(home())}</code></li><li>Kopier die Client-ID hier hinein. Das Client-Secret brauchst du nicht.</li></ol><p class="mut">Beim ersten Anmelden warnt Google, dass die App nicht geprüft ist. Das ist normal, weil es deine eigene App ist.</p></details>
    <details><summary>Falsch erkanntes Training</summary><p>Lösch es in der Google-Health-App und tippe hier auf „Jetzt laden“. Oder tippe unter „Plan“ bei der Einheit auf „Ändern“ und dann auf „Löschen“. Krafttraining unter 20 Minuten zählt nicht, weil Fitbit das oft falsch erkennt.</p></details></section>`; },
  sync: () => { const gl = link(); return `<section>${gl ? `<p>Verbunden mit ${esc(gl.repo)}. Die App gleicht beim Öffnen und nach jeder Änderung ab.</p><div class="act"><button class="fill" data-a="cloud">Jetzt abgleichen</button><button data-a="unlink">Auf diesem Gerät beenden</button></div>` : `<p>Handy und iPad zeigen dann dasselbe. Deine Daten liegen in einem privaten Repository, das nur du sehen kannst.</p><form id="cform"><label class="fld">Repository<input name="repo" value="${esc(location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] + '/fitness-daten' : '')}" pattern="[\\w.\\-]+/[\\w.\\-]+" autocapitalize="off" spellcheck="false" required></label><label class="fld">Schlüssel<input name="token" type="password" autocomplete="off" placeholder="github_pat_…" required></label><button class="fill">Abgleich starten</button></form><details><summary>So richtest du es ein</summary><ol><li>Leg ein <a href="https://github.com/new?name=fitness-daten&visibility=private&description=Private+Daten+der+Fitness-App" target="_blank" rel="noopener">neues Repository</a> an, Name „fitness-daten“, Sichtbarkeit „Private“.</li><li>Erstelle einen <a href="https://github.com/settings/personal-access-tokens/new?name=Fitness-App&description=Abgleich+der+Fitness-App&contents=write&expires_in=365" target="_blank" rel="noopener">Schlüssel</a>. Wähle bei „Repository access“ nur dieses eine Repository. Bei „Contents“ muss „Read and write“ stehen.</li><li>Kopier den Schlüssel (er beginnt mit github_pat_) und füg ihn unten ein. GitHub zeigt ihn nur einmal, also sicher ihn gleich in „Passwörter“.</li><li>Auf dem iPad machst du nur noch diesen letzten Schritt: denselben Schlüssel einfügen.</li></ol></details>`}</section>`; },
  cal: calPage,
  data: () => `<section><p>${link() ? 'Alles liegt auf diesem Gerät und in deinem privaten Repository.' : 'Alles liegt nur in diesem Browser. Mit einer Sicherung nimmst du es auf ein anderes Gerät mit.'}</p><div class="act"><button data-a="backup">Sicherung speichern</button><label class="file"><input type="file" data-c="restore" accept=".json"><span>Sicherung laden</span></label><button data-a="demo">Mit Beispieldaten ansehen</button><button data-a="wipe">Auf diesem Gerät löschen</button></div><p class="mut">Version ${VERSION}</p></section>` };

/* ---------- Gym ---------- */
// d: anderer Tag als heute, foc: gewählte Einheit, more: zusätzliche Sätze, extra: zusätzliche Übungen, ex: zuletzt angesehen, r: Zeitraum der Kurve
const G = { d: null, foc: null, tab: 'log', more: {}, extra: [], ex: null, r: 56 };
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1), lifts = () => S.log.filter(x => x.t === 'k');
const lastOf = n => lifts().filter(x => x.foc === n && x.d <= now()).reduce((a, x) => x.d > a ? x.d : a, ''), ago = d => { const n = Math.round((dt(now()) - dt(d)) / 864e5); return !d ? 'noch nie' : n < 1 ? 'heute' : n === 1 ? 'gestern' : `vor ${n} Tagen`; };
const gymDay = () => G.d || now();
// Ohne Auswahl: was an dem Tag schon eingetragen ist, sonst die Einheit, die am längsten her ist
const curFoc = () => { const N = names(), had = lifts().filter(x => x.d === gymDay() && x.foc).at(-1)?.foc; return G.foc && (N.includes(G.foc) || G.foc === had) ? G.foc : had || [...N].sort((a, b) => lastOf(a) < lastOf(b) ? -1 : lastOf(a) > lastOf(b) ? 1 : 0)[0]; };
const entry = () => lifts().filter(x => x.d === gymDay() && x.foc === curFoc()).at(-1);
const sum1 = x => { const n = exOfLog(x).length, k = x.sets.reduce((a, s) => a + (s.reps > 0 ? s.n || 1 : 0), 0); return `${n} ${n === 1 ? 'Übung' : 'Übungen'}, ${k} ${k === 1 ? 'Satz' : 'Sätze'}${moved(x) ? `, ${de(moved(x))} kg bewegt` : ''}`; };
const redraw = () => { const y = scrollY; draw(); scrollTo(0, y); };
const openGym = (d, foc) => { if (view !== 'gym') open('gym'); else if (sub) A.up(); G.d = !d || d === now() ? null : d; G.foc = foc || null; G.tab = 'log'; G.more = {}; G.extra = []; draw(); scrollTo(0, 0); };
const enterSub = v => { if (view === 'gym') G.ex = v; if (sub) history.replaceState({ sub: v }, ''); else { seen[view] = scrollY; history.pushState({ sub: v }, ''); } sub = v; draw(); scrollTo(0, 0); enter(1); };
const setLine = (n) => n ? `Gespeichert: ${n}` : 'Trag ein, was du gemacht hast. Der Rest bleibt leer.';
function gymView(c) {
  if (sub) return exPage(sub);
  const N = names(), foc = curFoc(), units = foc && !N.includes(foc) ? [...N, foc] : N, head = `<header class="top"><h1>Gym</h1><button data-a="gymplan">${N.length ? 'Plan ändern' : 'Plan eintragen'}</button></header>`;
  if (!foc) return `${head}<article class="hero"><h2>Womit trainierst du?</h2><p>Trag deine Einheiten und Übungen einmal ein, zum Beispiel Push und Pull.</p><div class="act"><button class="fill" data-a="gymplan">Plan eintragen</button></div></article>`;
  return `${head}<fieldset class="seg half"><legend class="vh">Ansicht</legend>${[['log', 'Eintragen'], ['stats', 'Fortschritt']].map(([k, l]) => `<label><input type="radio" name="gtab" value="${k}" ${G.tab === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</fieldset>
  <fieldset class="units"><legend class="vh">Einheit</legend>${units.map(n => `<label><input type="radio" name="gfoc" value="${esc(n)}" ${n === foc ? 'checked' : ''}><span><b class="${n.length > 7 ? 'long' : ''}">${esc(n)}</b><small>${ago(lastOf(n))}</small></span></label>`).join('')}</fieldset>
  ${G.tab === 'log' ? logPart(foc) : statPart(foc, c)}`;
}
const exList = (foc, x) => { const o = (S.set.gym.find(g => g.n === foc)?.ex || []).map(e => e.ex); for (const e of [...(x ? exOfLog(x) : []), ...G.extra]) if (!o.some(q => same(q, e))) o.push(e); return o; };
function logPart(foc) {
  const x = entry(), d = gymDay(), before = S.log.filter(y => y !== x && y.d <= d), P = S.set.gym.find(g => g.n === foc)?.ex || [];
  return `<form id="kform" class="card" autocomplete="off"><div class="kh"><label class="day"><span>${d === now() ? 'Heute' : `${WD[wd(d)]}, ${dt(d).getDate()}.${dt(d).getMonth() + 1}.`}</span><input type="date" name="gday" value="${d}" max="${now()}" required aria-label="Tag"></label>${x ? '<button type="button" data-a="gymmore">Dauer, Notiz</button>' : ''}</div>
  ${exList(foc, x).map(ex => {
    const e = P.find(q => same(q.ex, ex)), l = past(before, ex).at(-1), s = x ? setsOf(x, ex) : [], n = Math.max(s.length, G.more[ex] || 0, e?.n || 2);
    return `<div class="ex" role="group" aria-label="${esc(ex)}" data-ex="${esc(ex)}"><div class="exh"><button type="button" data-a="ex" data-v="${esc(ex)}"><b>${esc(cap1(ex))}</b><small>${l ? `Letztes Mal ${showSets(l.sets)}` : 'Zum ersten Mal'}</small></button><em>${tag(before, ex, s)}</em></div>
    ${Array.from({ length: n }, (_, i) => { const v = s[i], h = l?.sets[Math.min(i, l.sets.length - 1)], kg = s[i - 1]?.kg || (h ? h.kg || '' : e?.kg || ''); return `<div class="st"><b>${i + 1}</b><label><input name="kg" inputmode="decimal" data-l="${kg}" placeholder="${kg ? String(kg).replace('.', ',') : '–'}" value="${v ? String(v.kg || '').replace('.', ',') : ''}" aria-label="Satz ${i + 1}, Kilo"><i>kg</i></label><label><input name="reps" inputmode="numeric" placeholder="${h?.reps || e?.reps || ''}" value="${v?.reps || ''}" aria-label="Satz ${i + 1}, Wiederholungen"><i>Wdh.</i></label>${i === n - 1 ? `<button type="button" data-a="moreset" data-v="${esc(ex)}" aria-label="Noch ein Satz ${esc(ex)}"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button>` : ''}</div>`; }).join('')}</div>`; }).join('')}
  <div class="act"><button type="button" data-a="newex">Andere Übung</button></div><p class="mut" id="ksum" role="status">${setLine(x?.sets.length ? sum1(x) : '')}</p></form>`;
}
// Kleine Rückmeldung neben der Übung: Rekord oder Unterschied zum letzten Mal
function tag(before, ex, s) {
  const h = past(before, ex), t = top(s); if (!t || !h.length) return ''; const b = top(h.map(q => q.top)), v = delta(h.at(-1).top, t);
  return delta(b, t).n > 0 ? '<span class="rec">Rekord</span>' : v.n ? v.t : '';
}
// Speichert bei jeder Eingabe, ohne neu zu zeichnen, damit die Tastatur offen bleibt
function saveTrain(t) {
  const r = t.closest('.st'), box = t.closest('.ex'), kg = r.querySelector('[name=kg]'), at = i => [...box.querySelectorAll('.st')][i];
  // Nur Wiederholungen getippt: Das graue Gewicht von letztem Mal oder vom Satz davor gilt
  if (t.name === 'reps' && t.value && !kg.value && kg.placeholder !== '–') kg.value = kg.placeholder;
  if (t.name === 'kg') { const i = [...box.querySelectorAll('.st')].indexOf(r); for (let j = i + 1, q; (q = at(j)); j++) { const k = q.querySelector('[name=kg]'); if (k.value) break; k.placeholder = t.value || (k.dataset.l ? k.dataset.l.replace('.', ',') : '–'); } }
  const sets = [...document.querySelectorAll('#kform .ex')].flatMap(e => [...e.querySelectorAll('.st')].map(q => ({ ex: e.dataset.ex, n: 1, reps: Math.round(parse(q.querySelector('[name=reps]').value) || 0), kg: parse(q.querySelector('[name=kg]').value) || 0 }))).filter(s => s.reps > 0 && s.reps <= 200 && s.kg <= 900);
  const x = entry(), foc = curFoc(); G.foc = foc;
  if (x && !sets.length && x.am && !x.wid) { S.log = S.log.filter(y => y.id !== x.id); S.del[x.id] = Date.now(); }
  else if (x) S.log = S.log.map(y => y.id === x.id ? { ...y, sets, u: Date.now() } : y);
  else if (sets.length) S.log.push({ id: nid(), d: gymDay(), t: 'k', foc, min: MIN.k, am: 1, note: '', rpe: null, sets, u: Date.now() });
  if (!isDemo) try { save(S); } catch { say('Der Speicher ist voll. Das wurde nicht gesichert.'); } later(12000);
  const y = entry(); $('#ksum').textContent = setLine(y?.sets.length ? sum1(y) : ''); box.querySelector('em').innerHTML = tag(S.log.filter(q => q !== y && q.d <= gymDay()), box.dataset.ex, y ? setsOf(y, box.dataset.ex) : []);
}
function newExSheet() {
  const foc = curFoc(), known = [...new Set([...S.set.gym.flatMap(g => g.ex.map(e => e.ex)), ...lifts().flatMap(exOfLog)])];
  modal('', `<form id="eform" class="sheet" method="dialog"><header><h2>Andere Übung</h2><button type="button" data-a="close">Abbrechen</button></header><label class="fld">Name<input name="ex" list="exs" maxlength="60" required autocomplete="off"></label><datalist id="exs">${known.map(e => `<option>${esc(e)}</option>`).join('')}</datalist><div class="act"><button class="fill" value="once">Nur für heute</button><button value="plan">In den Plan ${esc(foc)}</button></div></form>`);
}
function statPart(foc, c) {
  const L = lifts().filter(x => x.foc === foc).sort((a, b) => a.d < b.d ? 1 : -1), P = exList(foc), all = [...P, ...[...new Set(L.flatMap(exOfLog))].filter(e => !P.some(q => same(q, e)))], m = add(c.t, -27);
  const row = ex => { const h = past(S.log, ex), b = h.at(-1)?.top, v = h.length > 1 && delta(h[0].top, b); return `<button data-a="ex" data-v="${esc(ex)}"><span><b>${esc(cap1(ex))}</b><small>${b ? showSet(b) : 'Noch nichts eingetragen'}</small></span>${spark(h.slice(-12).map(x => b.kg ? x.top.kg : x.top.reps), 'var(--acc)')}<strong class="${v && v.n > 0 ? 'up1' : ''}">${v ? v.t : b ? '1. Mal' : ''}</strong></button>`; };
  return `<section><h2>Dein Fortschritt</h2><div class="rows prog">${all.map(row).join('')}</div><p class="mut">Verglichen wird dein bester Satz vom ersten und vom letzten Mal.</p></section>
  <section><h2>Letzte 4 Wochen</h2><dl class="sum">${names().map(n => `<div><dt>${esc(n)}</dt><dd>${lifts().filter(x => x.foc === n && x.d >= m).length}×</dd></div>`).join('')}</dl></section>
  <section><h2>Letzte Trainings</h2>${L.length ? `<ul class="menu">${L.slice(0, 12).map(x => `<li><button data-a="gymrow" data-v="${esc(x.id)}"><span><b>${WD[wd(x.d)]}, ${fmt(x.d)}</b><small>${x.sets.length ? sum1(x) : 'Ohne Sätze eingetragen'}</small></span>${CHEV}</button></li>`).join('')}</ul>` : `<p>Noch kein ${esc(foc)} eingetragen.</p>`}</section>`;
}
function exPage(ex) {
  const h = past(S.log, ex), head = `<header class="top sub"><button class="ico" data-a="up" aria-label="Zurück"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h1>${esc(cap1(ex))}</h1></header>`; if (!h.length) return `${head}<section><p>Trag diese Übung einmal ein. Dann siehst du hier Kurve, besten Satz und jedes Training.</p></section>`;
  const b = h.at(-1).top, kg = h.some(x => x.top.kg), best = top(h.map(x => x.top)), in1 = h.filter(x => !G.r || x.d >= add(now(), -G.r)), l = in1.length ? in1 : h.slice(-1), v = h.length > 1 && delta(h[0].top, b), val1 = x => kg ? x.top.kg : x.top.reps, max = Math.max(...h.flatMap(x => x.sets).map(e1rm));
  return `${head}<section><div class="bigx"><strong>${kg ? de(b.kg, 2) : b.reps}<small>${kg ? 'kg' : 'Wdh.'}</small></strong>${v ? `<p><b class="${v.n > 0 ? 'up1' : ''}">${v.t}</b>seit ${fmt(h[0].d)}</p>` : '<p>zum ersten Mal</p>'}</div>
  ${chart({ title: kg ? 'Schwerster Satz' : 'Bester Satz', type: 'line', x: l.map(x => dt(x.d).getDate() + '.' + (dt(x.d).getMonth() + 1) + '.'), series: [{ c: 'var(--acc)', v: l.map(val1) }], fmt: q => de(q) + (kg ? ' kg' : ''), tips: l.map(x => `${fmt(x.d)}: ${showSets(x.sets)}`) })}
  <fieldset class="seg half"><legend class="vh">Zeitraum</legend>${[[56, '8 Wochen'], [364, 'Jahr'], [0, 'Alles']].map(([n, t]) => `<label><input type="radio" name="exr" value="${n}" ${n === G.r ? 'checked' : ''}><span>${t}</span></label>`).join('')}</fieldset></section>
  <section><dl class="sum"><div><dt>Bester Satz</dt><dd>${showSet(best)}</dd></div>${kg ? `<div><dt>Maximum, geschätzt</dt><dd>${de(max)} kg</dd></div>` : ''}</dl>${kg ? '<p class="mut">Das Maximum ist das Gewicht, das du vermutlich genau einmal schaffst.</p>' : ''}</section>
  <section><h2>Jedes Mal</h2><ul class="dates">${[...h].reverse().slice(0, 30).map(x => `<li><b>${WD[wd(x.d)]}, ${dt(x.d).getDate()}.${dt(x.d).getMonth() + 1}.</b><span>${showSets(x.sets)}${x.rec ? ' <span class="rec">Rekord</span>' : ''}</span></li>`).join('')}</ul></section>`;
}

/* ---------- Eintragen ---------- */
function sheet(x, old) {
  edit = old || null; const foc = x.foc || names()[0] || 'Gym', all = [...new Set([...names(), foc])];
  $('#sheet').className = ''; $('#sheet').innerHTML = `<form id="lform" method="dialog"><header><h2>${old ? 'Eintrag ändern' : 'Training eintragen'}</h2><button type="button" data-a="close">Abbrechen</button></header>
  <fieldset class="seg"><legend>Was?</legend>${Object.keys(N).map(k => `<label><input type="radio" name="t" value="${k}" ${k === x.t ? 'checked' : ''}><span>${N[k]}</span></label>`).join('')}</fieldset>
  <div class="g"><label class="fld">Tag<input type="date" name="d" value="${x.d}" max="${now()}" required></label><label class="fld">Minuten<input type="number" inputmode="numeric" name="min" min="1" max="400" value="${esc(x.min)}" required></label><label class="fld">Anstrengung<select name="rpe">${[['', 'Keine Angabe'], [2, 'Leicht'], [4, 'Mittel'], [6, 'Anstrengend'], [8, 'Sehr hart'], [10, 'Alles gegeben']].map(([v, l]) => `<option value="${v}" ${v === (x.rpe || '') ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
  <div class="unit"><fieldset class="seg"><legend>Einheit</legend>${all.map(f => `<label><input type="radio" name="foc" value="${esc(f)}" ${f === foc ? 'checked' : ''}><span>${esc(f)}</span></label>`).join('')}</fieldset>${old && !old.from ? '' : '<p class="mut">Kilo und Wiederholungen trägst du danach im Bereich „Gym“ ein.</p>'}</div>
  <label class="fld">Notiz<input name="note" maxlength="200" value="${esc(x.note)}"></label><div class="act"><button class="fill">Speichern</button>${old ? '<button type="button" data-a="del">Löschen</button>' : ''}</div></form>`;
  unitRow(); if (!$('#sheet').open) $('#sheet').showModal();
}
const unitRow = () => { $('.unit').hidden = $('#lform').t.value !== 'k'; };
const nid = () => crypto.randomUUID();
const addLog = x => { const y = { id: nid(), note: '', rpe: null, foc: null, sets: [], ...x, u: Date.now() }; put(s => s.log.push(y)); say(`${lab(y)} eingetragen.`, () => put(s => { s.log = s.log.filter(z => z.id !== y.id); s.del[y.id] = Date.now(); })); };

/* ---------- Daten laden ---------- */
async function loadGoogle() {
  if (busy) return; if (!token()) return login(S.set.client);
  pollPulse();
  busy = 'Lade Fitbit-Daten …'; draw();
  const to = now(), from = S.google.at ? add(iso(new Date(S.google.at)), -7) : add(to, -89);
  try {
    const r = await sync(from, to); busy = '';
    put(s => { for (const d in r.days) s.google.days[d] = { ...s.google.days[d], ...r.days[d] }; if (!r.failed.includes('Workouts')) s.google = takeWorkouts(s.google, r.workouts, r.back, to); if (!r.failed.length) s.google.at = Date.now(); });
    say(r.failed.length ? `Nicht geladen: ${r.failed.join(', ')}. Hast du bei Google alle drei Häkchen gesetzt?` : Object.keys(r.days).length ? 'Fitbit-Daten geladen.' : 'Verbunden, aber Google hat noch keine Werte. Öffne die Google-Health-App und synchronisiere dein Fitbit.');
  } catch (e) { busy = ''; draw(); say(e.status === 401 ? 'Die Anmeldung ist abgelaufen. Tippe noch mal auf Aktualisieren.' : e.status ? 'Google hat abgelehnt: ' + e.message : 'Keine Verbindung zu Google. Prüf dein Internet und versuch es noch mal.'); }
}
const leaveDemo = () => { isDemo = false; clearInterval(demoBeat); P.live = []; P.state = 'aus'; S = load(); draw(); };
const real = () => { if (isDemo) { say('In den Beispieldaten geht das nicht. Tippe oben auf Beenden.'); return false; } return true; };

/* ---------- Bedienung ---------- */
// Jeder Bereich merkt sich, wie weit er gescrollt war. Aus einer Kachel heraus geht es oben los.
const VIEWS = ['heute', 'training', 'gym', 'schlaf', 'verlauf', 'mehr'], seen = {};
const show = v => { if (sub) { sub = null; history.back(); } else seen[view] = scrollY; if (v !== 'gym') { G.d = null; G.more = {}; G.extra = []; } view = v; sel = null; editing = false; draw(); scrollTo(0, seen[v] || 0); };
const open = v => { const d = Math.sign(VIEWS.indexOf(v) - VIEWS.indexOf(view)); seen[v] = 0; show(v); if (d) enter(d); };
// Tönung und Glas ohne Neuzeichnen sichern, damit der Regler unter dem Finger bleibt
const setLook = f => { f(S.set); S.set.u = Date.now(); paintLook(S.set); if (!isDemo) try { save(S); } catch {} later(); };
const A = {
  rec: recSheet, recgo: k => { $('#sheet').close(); k === 'sleep' ? A.go('schlaf') : A.metric(k); },
  puls: pulseSheet, plurl: () => navigator.clipboard.writeText(home() + '#puls').then(() => tell('Adresse kopiert.'), () => tell('Kopieren ging nicht.')), plstop: () => { stop(true); onPulse.state('aus'); }, plreload: () => { location.hash = 'puls'; location.reload(); },
  plstart: () => { tell(''); P.live = []; start(onPulse).catch(liveError); }, plsearch: () => { tell(''); P.live = []; search(onPulse).catch(liveError); },
  today, tile: tileSheet, edittiles: () => { editing = !editing; draw(); $('.tiles').classList.add('pop'); if (editing) scrollTo(0, 0); }, show: v => slide(() => setTile(T => { const i = T.findIndex(x => x.k === v), [x] = T.splice(i, 1); x.on = true; T.splice(T.findLastIndex(y => y.on) + 1, 0, x); })),
  hide: v => slide(() => setTile(T => T.find(x => x.k === v).on = false)), resettiles: () => { const old = S.set.tiles; slide(() => setS(s => { s.tiles = null; })); say('Startanordnung wiederhergestellt.', () => setS(s => { s.tiles = old; })); },
  // Unterseiten stehen im Verlauf, damit auch das Zurückwischen vom Rand funktioniert
  sub: v => { if (view !== 'mehr') open('mehr'); enterSub(v); }, ex: v => { if (view !== 'gym') open('gym'); enterSub(v); }, up: () => { slideBack = true; history.back(); },
  go: v => open(v), metric: v => { metric = v; if (BODY[v] && range < 90 && span(merged(S), v, now(), range).filter(x => x != null).length < 2) range = 90; view === 'verlauf' ? draw() : open('verlauf'); }, day: v => { sel = v; draw(); },
  sync: () => real() && loadGoogle(), demo: () => { if (sub) { sub = null; history.back(); } stop(); S = demo(now()); isDemo = true; clearInterval(demoBeat); P.live = []; let b = 128; demoBeat = setInterval(() => { b += Math.round((Math.random() - .5) * 5 + (132 - b) * .08); onPulse.beat(b); }, 1000); view = 'heute'; draw(); scrollTo(0, 0); }, undemo: leaveDemo,
  done: v => { const x = find(v); if ($('#sheet').open) $('#sheet').close(); if (x) addLog({ t: x.t, min: x.min, foc: x.foc || null, d: x.d, note: x.cal ? x.name : '' }); },
  log: v => { const x = v && find(v); sheet(x ? { t: x.t, foc: x.foc, min: x.min, d: x.d, note: x.cal ? x.name : '', sets: [] } : { t: 'z', min: S.set.zmin, d: now(), sets: [] }); },
  visit: visitSheet, body: v => bodySheet(v), bodydel: () => { const d = $('#bform').d.value; $('#sheet').close(); saveBody(d, Object.fromEntries(Object.keys(BODY).map(k => [k, null])), 'Messung gelöscht.'); },
  vyes: n => { const v = visits(S)[0]; if (!v) return; addLog({ t: 'k', d: v.d, foc: n, min: v.min || MIN.k, ...(!v.min && { am: 1 }), wid: v.ids[0] }); openGym(v.d, n); },
  vno: () => { const v = visits(S)[0]; if (!v) return; const set = n => put(s => { for (const i of v.ids) s.del[i] = n; }); set(Date.now()); say('Zählt nicht.', () => set(-Date.now())); },
  vcheck: async () => { tell('Schaue nach …'); try { const l = await fetchVisits(); put(s => { s.visits = l; }); const v = l.sort((a, b) => a.at - b.at).at(-1); tell(v ? `Es klappt. Letzte Meldung: ${when(iso(new Date(v.at)))} um ${timeOf(v.at)}.` : 'Noch nichts angekommen. Prüf Adresse, Methode POST und Schlüssel. „body“ muss kleingeschrieben sein.'); } catch (e) { tell(e.status ? e.message : 'Keine Verbindung zu GitHub.'); } },
  copy: (v, b) => navigator.clipboard.writeText(v === 'key' ? 'Bearer ' + link().token : v).then(() => { const t = b.textContent; if (t === 'Kopiert') return; b.textContent = 'Kopiert'; setTimeout(() => { b.textContent = t; }, 2000); }, () => tell('Kopieren ging nicht.')),
  item: itemSheet, week: weekSheet, gymplan: gymSheet, gymon: d => { if ($('#sheet').open) $('#sheet').close(); openGym(d); }, gymrow: v => { const x = S.log.find(y => y.id === v); if (x) openGym(x.d, x.foc); },
  moreset: (v, b) => { G.more[v] = b.closest('.ex').querySelectorAll('.st').length + 1; redraw(); [...document.querySelectorAll('#kform .ex')].find(e => e.dataset.ex === v)?.querySelector('.st:last-of-type [name=reps]')?.focus(); },
  newex: newExSheet, gymmore: () => { const id = entry()?.id, x = sessions(S).find(y => y.id === id); if (x) sheet(x, x); },
  move: (v, b) => { const old = S.set.alt, d = b.dataset.d, m = mon(now()), name = lab(find(v)); $('#sheet').close(); setS(s => { s.alt = { ...Object.fromEntries(Object.entries(s.alt).filter(x => x[0].slice(0, 10) >= m)), [v]: d }; }); say(d ? `${name} ist jetzt am ${WL[wd(d)]}.` : `${name} fällt diesmal aus.`, () => setS(s => { s.alt = old; })); },
  unmove: () => { const old = S.set.alt; setS(s => { s.alt = {}; }); say('Die Woche ist wieder wie geplant.', () => setS(s => { s.alt = old; })); }, calwipe: () => { const old = S.cal, abo = S.set.abo, feed = u => { if (abo && !isDemo) saveFeed(u).catch(e => say(e.message)); }; put(s => { s.cal = { ev: [], at: Date.now() }; s.set.abo = ''; s.set.u = Date.now(); }); feed(''); say('Kalender entfernt.', () => { put(s => { s.cal = { ...old, at: Date.now() }; s.set.abo = abo; s.set.u = Date.now(); }); feed(abo); }); },
  edit: v => { const x = sessions(S).find(y => y.id === v); if (x) x.t === 'k' && !x.from && x.foc ? openGym(x.d, x.foc) : sheet(x, x); },
  close: () => $('#sheet').close(),
  del: () => { const x = edit; $('#sheet').close(); const ids = [x.id, x.wid].filter(Boolean); put(s => { s.log = s.log.filter(y => y.id !== x.id); for (const i of ids) s.del[i] = Date.now(); }); say('Gelöscht.', () => put(s => { for (const i of ids) s.del[i] = -Date.now(); if (!x.from) s.log.push({ ...x, u: Date.now() }); })); },
  backup: async () => { const f = new File([JSON.stringify(S)], `fitness-sicherung-${now()}.json`, { type: 'application/json' }); if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) return navigator.share({ files: [f] }).catch(() => {}); const l = document.createElement('a'); l.href = URL.createObjectURL(f); l.download = f.name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 6e4); },
  unlink: () => { unlink(); draw(); say('Abgleich auf diesem Gerät beendet.'); }, cloud: () => real() && cloud(true), url: () => navigator.clipboard.writeText(`https://api.github.com/repos/${link().repo}/contents/apple/DATUM.txt`).then(() => say('Adresse kopiert.'), () => say('Kopieren ging nicht.')), key: () => navigator.clipboard.writeText('Bearer ' + link().token).then(() => say('Schlüssel kopiert.'), () => say('Kopieren ging nicht.')),
  wipe: () => { if (!real()) return; const old = S; unlink(); forget(); put(() => S = clean({})); say('Auf diesem Gerät gelöscht.', () => put(() => S = old)); } };
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset.v, b); });
document.addEventListener('change', async e => {
  const t = e.target, c = t.dataset.c, f = t.files?.[0];
  if (t.name === 'theme') setS(s => s.theme = t.value);
  else if (t.name === 'tint') { setLook(s => s.tint = t.value); t.closest('fieldset').querySelector('output').textContent = TINTS[t.value]; }
  else if (t.name === 'glass') setLook(s => s.glass = +t.value);
  else if (t.name === 'tsize') { slide(() => setTile(T => T.find(x => x.k === t.dataset.k).s = t.value)); reveal(t.dataset.k); }
  else if (t.name === 'wk') { const [d, k] = t.value.split('|'), all = ['k', 'z', 'i', 'f']; setS(s => { const on = new Set(weekOf(d)); t.checked ? on.add(k) : on.delete(k); s.week = { ...s.week, [d]: all.filter(q => on.has(q)) }; }); }
  else if (t.name === 'zmin') { if (t.checkValidity() && t.value) setS(s => { s.zmin = +t.value; }); }
  else if (c === 'kind') { const old = S.set.kinds; if (t.closest('dialog')) $('#sheet').close(); setS(s => { s.kinds = { ...s.kinds, [t.dataset.v]: t.value }; }); say(`Gemerkt: ${KIND.find(k => k[0] === t.value)[1]}.`, () => setS(s => { s.kinds = old; })); }
  else if (c === 'cal' && f && real()) loadCal([...t.files]);
  else if (t.form?.id === 'bform' && t.name === 'd') { if (t.value && t.checkValidity()) bodySheet(t.value); }
  else if (t.name === 'range') { range = +t.value; draw(); }
  else if (t.name === 'gtab') { G.tab = t.value; redraw(); }
  else if (t.name === 'gfoc') { G.foc = t.value; G.more = {}; G.extra = []; redraw(); }
  else if (t.name === 'gday') { if (t.value && t.checkValidity()) { G.d = t.value === now() ? null : t.value; G.more = {}; G.extra = []; redraw(); } }
  else if (t.name === 'exr') { G.r = +t.value; draw(); }
  else if (c === 'restore' && f && real()) { const old = S; try { const j = JSON.parse(await f.text()); if (!j.set || !j.log) throw 0; S = clean(j); VIEWS.forEach(v => V[v](ctx())); put(() => {}); say('Sicherung geladen.', () => put(() => S = old)); } catch { S = old; draw(); say('Diese Datei ist keine Sicherung aus dieser App.'); } }
  else if (t.form?.id === 'lform' && t.name === 't') { unitRow(); if (!edit) t.form.min.value = MIN[t.value]; }
});
document.addEventListener('input', e => { if (e.target.form?.id === 'kform' && e.target.closest('.st')) saveTrain(e.target); if (e.target.name === 'gym') $('#sheet .prev').innerHTML = gymPrev(readGym(e.target.value, S.set.gym)); if (e.target.name === 'glass') paintLook({ ...S.set, glass: +e.target.value }); });
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, d = new FormData(f), g = k => d.get(k);
  if (f.id === 'gform') { if (!real()) return; setS(s => s.client = g('client').trim()); loadGoogle(); }
  if (f.id === 'cform') { if (!real()) return; const b = f.querySelector('button'); b.disabled = true; connect(g('repo').trim(), g('token').trim()).then(() => { document.activeElement.blur(); draw(); cloud(true); }, x => { b.disabled = false; say(x.status || x.message.startsWith('Dieses') ? x.message : 'Keine Verbindung zu GitHub.'); }); }
  if (f.id === 'aform') {
    if (!real()) return; const b = f.querySelector('button'), url = g('abo').trim(); b.disabled = true;
    saveFeed(url).then(() => { document.activeElement.blur(); setS(s => { s.abo = url; }); say('Gespeichert. Dein Kalender kommt in etwa einer Minute.'); for (const t of [30, 60, 100, 180]) setTimeout(cloud, t * 1000); }, x => { b.disabled = false; say(x.status || /fehlt noch/.test(x.message) ? x.message : 'Keine Verbindung zu GitHub.'); });
  }
  if (f.id === 'sform') { setS(s => Object.assign(s, { sleep: g('sleep') * 60, steps: +g('steps'), hf: +g('hf') })); say('Ziele gespeichert.'); }
  if (f.id === 'pform') {
    const old = S.set, gym = readGym(g('gym'), old.gym), ids = gym.map(x => x.id); $('#sheet').close();
    setS(s => { s.gym = gym; s.week = Object.fromEntries(Object.entries(s.week).map(([d, l]) => [d, [...new Set(l.map(k => k.length < 2 || ids.includes(k) ? k : 'k'))]])); }); say('Plan gespeichert.');
  }
  if (f.id === 'bform') {
    const day = g('d'), o = S.own.days[day] || {}, v = Object.fromEntries(Object.keys(BODY).filter(k => g(k) || o[k] != null).map(k => [k, g(k) ? +g(k) : null])); if (!Object.values(v).some(x => x != null)) return tell('Trag mindestens einen Wert ein.');
    $('#sheet').close(); saveBody(day, v, 'Messung gespeichert.', Object.fromEntries(Object.keys(UNIT).map(k => [k, g('u-' + k)])));
  }
  if (f.id === 'eform') {
    const n = g('ex').trim().slice(0, 60), foc = curFoc(); if (!n) return; $('#sheet').close();
    if (e.submitter?.value === 'plan') { setS(s => { const u = s.gym.find(q => q.n === foc); if (u && !u.ex.some(q => same(q.ex, n))) u.ex.push({ ex: n, n: 2, reps: 10 }); }); say(`${n} steht jetzt in deinem Plan ${foc}.`); } else if (!G.extra.some(q => same(q, n))) G.extra.push(n);
    draw(); [...document.querySelectorAll('#kform .ex')].find(q => same(q.dataset.ex, n))?.scrollIntoView({ block: 'center' });
  }
  if (f.id === 'lform') {
    const k = g('t') === 'k', o = { t: g('t'), d: g('d'), min: +g('min'), rpe: +g('rpe') || null, foc: k ? g('foc') : null, note: g('note').trim(), sets: k && edit?.sets || [], am: 0 }, old = edit; $('#sheet').close();
    if (!old || old.from) { addLog(old ? { ...o, wid: old.id, hr: old.hr } : o); if (k) openGym(o.d, o.foc); return; }
    if (k && G.foc === old.foc) { G.foc = o.foc; G.d = o.d === now() ? null : o.d; }
    put(s => s.log = s.log.map(x => x.id === old.id ? { ...x, ...o, u: Date.now() } : x)); say('Geändert.', () => put(s => s.log = s.log.map(x => x.id === old.id ? { ...old, u: Date.now() } : x)));
  }
});
const scrub = e => { const p = e.target.closest?.('.plot'); if (!p) return; const g = p.closest('.ch'), a = p.querySelector('.area').getBoundingClientRect(), t = JSON.parse(g.dataset.tips), i = Math.max(0, Math.min(t.length - 1, Math.floor((e.clientX - a.left) / a.width * t.length))); g.querySelector('output').textContent = t[i]; p.querySelector('u').style.left = (i + .5) / t.length * 100 + '%'; p.querySelector('u').classList.add('on'); };
document.addEventListener('pointermove', scrub); document.addEventListener('pointerdown', scrub);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { cloud(); pollPulse(); } if (!document.hidden && !$('#sheet').open && view !== 'mehr') draw(); });

enableDrag(o => setTile(T => { const m = Object.fromEntries(T.map(x => [x.k, x])), rest = T.filter(x => !o.includes(x.k)); T.splice(0, T.length, ...o.map(k => m[k]), ...rest); }));
document.addEventListener('keydown', e => { const n = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key], k = n && e.target.closest?.('.edit .hit')?.dataset.v; if (k) { e.preventDefault(); slide(() => shift(k, n)); } });

const V = { heute, training, gym: gymView, schlaf, verlauf, mehr };
const html = v => (isDemo ? '<div class="demo"><span>Du siehst Beispieldaten.</span><button data-a="undemo">Beenden</button></div>' : '') + V[v](ctx());
let started = false, page = '';
function draw() {
  if (dragging()) return; document.body.classList.toggle('editing', editing); document.documentElement.dataset.theme = ['light', 'dark'].includes(S.set.theme) ? S.set.theme : 'auto'; paintLook(S.set);
  const k = document.activeElement?.dataset, a = k?.a && [k.a, k.v];
  // Aufgeklapptes bleibt offen, wenn im Hintergrund neue Daten kommen
  const at = view + sub, name = d => d.firstElementChild.textContent.replace(/\d+/g, ''), kept = at === page ? [...document.querySelectorAll('main details[open]')].map(name) : []; page = at;
  $('main').innerHTML = html(view); if (kept.length) document.querySelectorAll('main details').forEach(d => { if (kept.includes(name(d))) d.open = true; });
  $('main').className = 'page ' + view; paintPulse(); $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).backgroundColor;
  document.querySelectorAll('.tabs button').forEach(b => b.dataset.v === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  place(VIEWS.indexOf(view), !started); started = true;
  if (a) [...document.querySelectorAll('main [data-a]')].find(b => b.dataset.a === a[0] && b.dataset.v === a[1])?.focus({ preventScroll: true });
}
enableGlass({ views: VIEWS, html: i => html(VIEWS[i]), top: i => seen[VIEWS[i]] || 0, show: i => show(VIEWS[i]), free: () => !editing && !sub && !$('#sheet').open, again: () => sub && (A.up(), true) });
history.scrollRestoration = 'manual';
addEventListener('popstate', () => { if (!sub) return; sub = null; draw(); scrollTo(0, seen[view] || 0); if (slideBack) enter(-1); slideBack = false; });
// Auf einer Unterseite führt Wischen nach rechts zurück zur Übersicht
let from = null;
document.addEventListener('pointerdown', e => { from = sub && e.pointerType !== 'mouse' && e.clientX >= 22 && !$('#sheet').open && !e.target.closest('input,select,textarea') ? e : null; });
document.addEventListener('pointerup', e => { if (sub && from && e.clientX - from.clientX > 70 && Math.abs(e.clientY - from.clientY) < 50 && e.timeStamp - from.timeStamp < 600) A.up(); from = null; });

const back = takeLogin();
draw(); cloud();
if (back === 'ok') loadGoogle(); else if (back) say(back); else if (S.set.client && token()) loadGoogle();
if (new URLSearchParams(location.search).has('demo')) A.demo();
const live = async () => { await recall(); if ($('#sheet').open && $('#sheet').classList.contains('pulse') && !isLive()) pulseSheet(); if (!isDemo) resume(onPulse, location.hash === '#puls'); };
if (location.hash === '#puls') pulseSheet();
live();
// beacio kann sich erst nach dem Laden der Seite melden
addEventListener('beacio:extension:ready', live);
navigator.storage?.persist?.();
navigator.serviceWorker?.register('sw.js').catch(() => {});
