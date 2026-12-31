// Kacheln verschieben: halten, anheben, ziehen. Alles bewegt sich über Federn, die Bild für Bild gerechnet werden.
// Absichtlich ohne CSS-Übergänge für den Weg: Die lassen sich mitten in der Bewegung nicht sauber umlenken.
import { pack } from './tiles.js';

const HOLD = 380, GAP = 10, ROW = 88, all = () => [...document.querySelectorAll('.tile')];
const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
// „Bewegung reduzieren“: Kacheln gleiten weiter, damit man sieht, wer wohin rückt, aber ohne Nachfedern und Neigung.
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

// Abstand jeder Kachel von ihrem Rasterplatz, nach Name statt Element, damit Neuzeichnen die Bewegung nicht abbricht.
const springs = new Map(); let d = null, mute = false, last = 0;
const wake = () => { if (!last) { last = performance.now(); requestAnimationFrame(tick); } };
function tick(now) {
  const dt = Math.min(.04, Math.max(0, now - last) / 1000), K = 210, C = calm() ? 29 : 20; last = now;
  if (d?.on) follow(now, dt);
  for (const [k, s] of springs) {
    for (let i = 0; i < 4; i++) for (const a of ['x', 'y']) { s['v' + a] += (-K * s[a] - C * s['v' + a]) * dt / 4; s[a] += s['v' + a] * dt / 4; }
    const e = document.querySelector(`.tile[data-k="${k}"]`), rest = Math.hypot(s.x, s.y) < .3 && Math.hypot(s.vx, s.vy) < 6;
    if (rest || !e) { springs.delete(k); if (e) { e.style.transform = ''; e.classList.remove('drop'); } } else e.style.transform = `translate3d(${s.x}px,${s.y}px,0)`;
  }
  if (springs.size || d?.on) requestAnimationFrame(tick); else last = 0;
}
// Führt eine Änderung aus und lässt jede Kachel von dort, wo sie gerade ist, an ihren neuen Platz federn.
export function slide(change) {
  const held = d?.on ? d.el : null, old = new Map(all().filter(e => e !== held).map(e => [e.dataset.k, mid(e)]));
  for (const e of all()) if (e !== held) e.style.transform = '';
  change();
  for (const e of all()) {
    if (e === held) continue; const k = e.dataset.k, a = old.get(k), b = mid(e), s = springs.get(k);
    if (!a) { if (!calm()) e.animate([{ scale: .6, opacity: 0 }, {}], { duration: 260, easing: 'ease-out' }); continue; }
    const x = a[0] - b[0], y = a[1] - b[1]; if (!s && Math.hypot(x, y) < 1) continue;
    springs.set(k, { x, y, vx: s?.vx || 0, vy: s?.vy || 0 }); e.style.transform = `translate3d(${x}px,${y}px,0)`;
  }
  if (springs.size) wake();
}

// Mitte des Rasterplatzes, den die gehaltene Kachel in dieser Reihenfolge bekäme
const slot = (list, box, cols) => { const w = (box.width - GAP * (cols - 1)) / cols, p = pack(list.map(e => e.dataset.s), cols)[list.indexOf(d.el)]; return [p.c * (w + GAP) + (p.w * (w + GAP) - GAP) / 2, p.r * (ROW + GAP) + (p.h * (ROW + GAP) - GAP) / 2]; };
function follow(now, dt) {
  if (d.cy < 90) scrollBy(0, -(90 - d.cy) / 7); else if (d.cy > innerHeight - 110) scrollBy(0, (d.cy - innerHeight + 110) / 7);
  const grid = d.el.parentElement, box = grid.getBoundingClientRect(), x = d.cx - d.gx - box.left, y = d.cy - d.gy - box.top;
  if (now - d.swap > 120) {
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length, list = all().sort((a, b) => a.style.order - b.style.order), cur = list.indexOf(d.el), rest = list.filter(e => e !== d.el);
    // Einfügen oder mit einer anderen tauschen: Nur so lassen sich zwei kleine Kacheln wechseln, wenn die nächste in der Reihe breit ist.
    const swap = i => { const l = [...list]; [l[cur], l[i]] = [l[i], l[cur]]; return l; }, cost = l => { const [a, b] = slot(l, box, cols); return Math.hypot(a - x, b - y) + Math.abs(l.indexOf(d.el) - cur) * .01; };
    let best = null, min = cost(list) - 14;
    for (let i = 0; i <= rest.length; i++) for (const l of [[...rest.slice(0, i), d.el, ...rest.slice(i)], ...(i === cur ? [] : [swap(i)])]) { const c = cost(l); if (c < min) { min = c; best = l; } }
    if (best) { d.swap = now; slide(() => best.forEach((e, i) => e.style.order = i)); }
  }
  // Die Kachel hängt mit etwas Gewicht am Finger und neigt sich in die Zugrichtung.
  const f = 1 - Math.exp(-dt / .035), px = d.px, py = d.py; d.px += (x - px) * f; d.py += (y - py) * f;
  if (dt) { d.vx = (d.px - px) / dt; d.vy = (d.py - py) / dt; }
  d.tilt += ((calm() ? 0 : Math.max(-5, Math.min(5, d.vx * .008))) - d.tilt) * (1 - Math.exp(-dt / .07));
  d.el.style.transform = `translate3d(${d.px - d.el.offsetLeft - d.el.offsetWidth / 2}px,${d.py - d.el.offsetTop - d.el.offsetHeight / 2}px,0) rotate(${d.tilt}deg)`;
}

export const dragging = () => !!d?.on;
export function enableDrag(onDrop) {
  const quit = () => { clearTimeout(d.timer); d.el.classList.remove('press'); d = null; };
  const lift = () => {
    clearTimeout(d.timer); const el = d.el, k = el.dataset.k, [x, y] = mid(el), box = el.parentElement.getBoundingClientRect();
    springs.delete(k); Object.assign(d, { on: true, gx: d.x - x, gy: d.y - y, px: x - box.left, py: y - box.top, vx: 0, vy: 0, tilt: 0, swap: 0 }); mute = true;
    el.classList.remove('press', 'drop'); el.classList.add('drag'); navigator.vibrate?.(12); wake();
  };
  const drop = e => {
    if (!d || e.pointerId !== d.id) return; if (!d.on) return quit();
    const el = d.el, x = d.px - el.offsetLeft - el.offsetWidth / 2, y = d.py - el.offsetTop - el.offsetHeight / 2;
    el.classList.replace('drag', 'drop'); springs.set(el.dataset.k, { x, y, vx: d.vx, vy: d.vy });
    // Solange d.on gilt, wird nur gespeichert und nicht neu gezeichnet: Die Kacheln stehen schon richtig.
    onDrop(all().sort((a, b) => a.style.order - b.style.order).map(q => q.dataset.k)); d = null; wake(); setTimeout(() => mute = false, 80);
  };
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest?.('.edit .tile'); if (!el || d || !e.isPrimary || e.button || e.target.closest('.rm')) return;
    d = { el, id: e.pointerId, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY, mouse: e.pointerType === 'mouse', timer: setTimeout(lift, HOLD) }; el.classList.add('press');
  });
  document.addEventListener('pointermove', e => {
    if (!d || e.pointerId !== d.id) return; d.cx = e.clientX; d.cy = e.clientY;
    // Mit dem Finger heißt frühes Bewegen Scrollen, mit der Maus Ziehen.
    if (!d.on && Math.hypot(d.cx - d.x, d.cy - d.y) > 8) d.mouse ? lift() : quit();
  });
  document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);
  document.addEventListener('touchmove', e => { if (d?.on) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', e => { if (e.target.closest?.('.edit .tile')) e.preventDefault(); });
  // Nach dem Loslassen darf sich nicht das Kachel-Menü öffnen.
  document.addEventListener('click', e => { if (mute) { e.stopPropagation(); e.preventDefault(); } }, true);
}
