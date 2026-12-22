// Diagramme aus HTML und Prozentwerten: passen sich jeder Breite an. Antippen oder Drüberfahren zeigt den Wert.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const nice = m => { const p = 10 ** Math.floor(Math.log10(m || 1)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(x => x * p).find(x => x >= m) || m; };
const niceMin = m => [60, 120, 180, 240, 360, 480, 600, 720, 900, 1200].find(x => x >= m) || nice(m);

// series: [{ name, c: CSS-Farbe, v: [Zahl|null] }]
export function chart({ title, x, tips, series, fmt = String, goal, type = 'bar', h = 170, mins = false, start, note = '' }) {
  const n = x.length, tot = x.map((_, i) => series.some(s => s.v[i] != null) ? series.reduce((a, s) => a + (s.v[i] || 0), 0) : null), have = tot.filter(v => v != null);
  if (!have.length) return `<figure class="ch"><figcaption><b>${esc(title)}</b></figcaption><p class="mut">Für diesen Zeitraum gibt es noch keine Werte.</p></figure>`;
  let lo = 0, hi = (mins ? niceMin : nice)(Math.max(...have, goal || 0));
  if (type === 'line') { const a = Math.min(...have), b = Math.max(...have), pad = Math.max((b - a) * .25, b * .02, 1); lo = Math.max(0, Math.floor(a - pad)); hi = Math.ceil(b + pad); }
  const y = v => (v - lo) / (hi - lo) * 100, at = i => (i + .5) / n * 100;
  let marks;
  if (type === 'line') {
    const pts = tot.map((v, i) => v == null ? null : [at(i), 100 - y(v)]).filter(Boolean);
    marks = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.map(p => p.map(q => q.toFixed(2)).join()).join(' ')}" style="stroke:${series[0].c}"/></svg>`
      + (pts.length <= 31 ? pts : pts.slice(-1)).map(p => `<i class="dot" style="left:${p[0]}%;top:${p[1]}%;background:${series[0].c}"></i>`).join('');
  } else marks = `<div class="bars ${n > 45 ? 'thin' : ''}">${tot.map((_, i) => `<span>${series.map(s => s.v[i] ? `<i style="height:${y(s.v[i])}%;background:${s.c}"></i>` : '').join('')}</span>`).join('')}</div>`;
  const every = Math.ceil(n / 7), last = start ?? tot.findLastIndex(v => v != null);
  return `<figure class="ch" data-tips="${esc(JSON.stringify(tips))}"><figcaption><b>${esc(title)}</b><output>${esc(tips[last])}</output></figcaption>
  ${series.length > 1 ? `<ul class="leg">${series.map(s => `<li><i style="background:${s.c}"></i>${esc(s.name)}</li>`).join('')}</ul>` : ''}
  <div class="plot" style="height:${h}px" role="img" aria-label="${esc(title)}. ${esc(tips[last])}"><div class="grid"><span>${fmt(hi)}</span><span>${fmt((hi + lo) / 2)}</span><span>${fmt(lo)}</span></div>
  <div class="area">${marks}${goal ? `<em class="goal" style="bottom:${y(goal)}%"></em>` : ''}<u style="left:${at(last)}%"></u></div></div>
  <div class="xs" aria-hidden="true">${x.map((l, i) => (n - 1 - i) % every ? '' : `<span style="left:${at(i)}%">${esc(l)}</span>`).join('')}</div>
  ${note ? `<p class="mut">${esc(note)}</p>` : ''}<details class="tab"><summary>Als Liste</summary><ul>${tips.map((t, i) => tot[i] == null ? '' : `<li>${esc(t)}</li>`).reverse().join('')}</ul></details></figure>`;
}
export function spark(v, c) {
  const b = v.filter(q => q != null); if (b.length < 2) return '<span class="sp"></span>';
  const lo = Math.min(...b), d = Math.max(...b) - lo || 1, p = v.map((q, i) => q == null ? null : `${i / (v.length - 1) * 100},${28 - (q - lo) / d * 24}`).filter(Boolean);
  return `<svg class="sp" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><polyline points="${p.join(' ')}" style="stroke:${c}"/></svg>`;
}
export const STG = [['awake', 'Wach'], ['rem', 'REM'], ['light', 'Leicht'], ['deep', 'Tief']];
export const clock = m => { const t = ((Math.round(m) % 1440) + 1440) % 1440; return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
export function night(s) {
  if (!s.seg?.length) return '';
  const T = Math.max(1, s.up - s.bed);
  return `<div class="hyp" role="img" aria-label="Schlafverlauf von ${clock(s.bed)} bis ${clock(s.up)} Uhr">${STG.map(([k, n]) => `<div><span>${n}</span><p>${s.seg.filter(g => g[0] === k).map(g => `<i style="left:${(g[1] - s.bed) / T * 100}%;width:${g[2] / T * 100}%;background:var(--${k})"></i>`).join('')}</p></div>`).join('')}<footer><span>${clock(s.bed)}</span><span>${clock((s.bed + s.up) / 2)}</span><span>${clock(s.up)}</span></footer></div>`;
}
