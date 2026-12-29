// Kacheln der Heute-Seite: welche es gibt, wie sie aussehen dürfen und die Startanordnung.
export const COLORS = { orange: 'Orange', lila: 'Lila', limette: 'Limette', gelb: 'Gelb', rosa: 'Rosa', mint: 'Mint', blau: 'Blau', schwarz: 'Schwarz', hell: 'Neutral' };
export const SIZES = { klein: 'Klein', flach: 'Flach', breit: 'Breit', gross: 'Groß' };
// Spalten × Reihen im Raster
const SPAN = { klein: [1, 2], flach: [2, 1], breit: [2, 2], gross: [2, 3] };
// Rechnet nach, wohin der Browser die Kacheln legt (grid-auto-flow: dense): jede in die erste freie Lücke.
export function pack(sizes, cols) {
  const used = new Set();
  return sizes.map(s => {
    const [w, h] = SPAN[s];
    for (let r = 0; ; r++) for (let c = 0; c + w <= cols; c++) {
      const cells = Array.from({ length: w * h }, (_, i) => (r + Math.floor(i / w)) * cols + c + i % w);
      if (!cells.some(x => used.has(x))) { cells.forEach(x => used.add(x)); return { c, r, w, h }; }
    }
  });
}
const W = Object.keys(SIZES);
// Name, erlaubte Größen, Startgröße, Startfarbe, anfangs sichtbar (2: auch wenn man schon eine eigene Anordnung hat)
export const TILES = {
  puls: ['Puls', W, 'breit', 'rosa', 2], training: ['Training heute', ['klein', 'breit', 'gross'], 'breit', 'orange', 1], sleep: ['Schlaf', W, 'klein', 'lila', 1], steps: ['Schritte', W, 'klein', 'limette', 1], rhr: ['Ruhepuls', W, 'breit', 'schwarz', 1],
  feel: ['Tagesform', ['flach', 'breit'], 'breit', 'hell', 1], load: ['Belastung und Erholung', ['gross'], 'gross', 'hell', 1], hrv: ['HRV', W, 'klein', 'blau', 1], weight: ['Gewicht', W, 'klein', 'mint', 1], kraft: ['Kraftwert', W, 'breit', 'lila', 1],
  azm: ['Aktivzonen', W, 'klein', 'orange', 0], kcal: ['Aktive Kalorien', W, 'klein', 'gelb', 0], km: ['Strecke', W, 'klein', 'limette', 0], vo2: ['VO2max', W, 'klein', 'rosa', 0], spo2: ['Sauerstoff', W, 'klein', 'blau', 0], resp: ['Atemfrequenz', W, 'klein', 'mint', 0],
  fat: ['Körperfett', W, 'klein', 'gelb', 0], muscle: ['Muskeln', W, 'klein', 'orange', 0], water: ['Wasser', W, 'klein', 'blau', 0] };

// Gespeicherte Anordnung prüfen und um Kacheln ergänzen, die später dazugekommen sind.
export function layout(saved) {
  const out = [], seen = new Set();
  for (const x of Array.isArray(saved) ? saved : []) { const d = Object.hasOwn(TILES, x?.k) && TILES[x.k]; if (!d || seen.has(x.k)) continue; seen.add(x.k); out.push({ k: x.k, s: d[1].includes(x.s) ? x.s : d[2], c: Object.hasOwn(COLORS, x.c) ? x.c : d[3], on: !!x.on }); }
  for (const k in TILES) if (!seen.has(k)) {
    const own = Array.isArray(saved), x = { k, s: TILES[k][2], c: TILES[k][3], on: own ? TILES[k][4] === 2 : !!TILES[k][4] };
    own && x.on ? out.unshift(x) : out.push(x);
  }
  return out;
}
