// Kacheln verschieben: halten, anheben, ziehen. Die anderen machen Platz.
import { pack } from './tiles.js';

const HOLD = 380, GAP = 10, ROW = 88, runs = new WeakMap(), all = () => [...document.querySelectorAll('.tile')];
const mid = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

// Führt eine Änderung aus und lässt jede Kachel von ihrem alten an ihren neuen Platz gleiten.
export function slide(change) {
  const old = new Map(all().map(e => [e.dataset.k, mid(e)]));
  all().forEach(e => runs.get(e)?.cancel()); change(); if (calm()) return;
  for (const e of all()) {
    if (e.classList.contains('drag')) continue;
    const a = old.get(e.dataset.k), b = mid(e);
    if (!a) e.animate([{ scale: .6, opacity: 0 }, {}], { duration: 260, easing: 'ease-out' });
    else if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1) runs.set(e, e.animate([{ translate: `${a[0] - b[0]}px ${a[1] - b[1]}px` }, { translate: '0px 0px' }], { duration: 340, easing: 'cubic-bezier(.25,1.25,.4,1)' }));
  }
}

let d = null, mute = false;
export const dragging = () => !!d?.on;
export function enableDrag(onDrop) {
  const quit = () => { clearTimeout(d.timer); d.el.classList.remove('press'); d = null; };
  const lift = () => {
    clearTimeout(d.timer); const [x, y] = mid(d.el); d.on = mute = true; d.gx = d.x - x; d.gy = d.y - y; d.swap = 0;
    d.el.classList.remove('press'); d.el.classList.add('drag'); navigator.vibrate?.(12); requestAnimationFrame(frame);
  };
  // Mitte des Rasterplatzes, den die Kachel in dieser Reihenfolge bekäme
  const slot = (list, box, cols) => { const w = (box.width - GAP * (cols - 1)) / cols, p = pack(list.map(e => e.dataset.s), cols)[list.indexOf(d.el)]; return [p.c * (w + GAP) + (p.w * (w + GAP) - GAP) / 2, p.r * (ROW + GAP) + (p.h * (ROW + GAP) - GAP) / 2]; };
  function frame(now) {
    if (!d?.on || d.end) return;
    if (d.cy < 90) scrollBy(0, -(90 - d.cy) / 7); else if (d.cy > innerHeight - 110) scrollBy(0, (d.cy - innerHeight + 110) / 7);
    const grid = d.el.parentElement, box = grid.getBoundingClientRect(), x = d.cx - d.gx - box.left, y = d.cy - d.gy - box.top;
    if (now - d.swap > 140) {
      const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length, list = all().sort((a, b) => a.style.order - b.style.order), cur = list.indexOf(d.el), rest = list.filter(e => e !== d.el);
      const cost = i => { const l = rest.toSpliced(i, 0, d.el), [a, b] = slot(l, box, cols); return Math.hypot(a - x, b - y) + Math.abs(i - cur) * .01; };
      let best = cur, min = cost(cur) - 14;
      for (let i = 0; i <= rest.length; i++) { const c = cost(i); if (c < min) { min = c; best = i; } }
      if (best !== cur) { d.swap = now; slide(() => rest.toSpliced(best, 0, d.el).forEach((e, i) => e.style.order = i)); }
    }
    d.el.style.translate = `${x - d.el.offsetLeft - d.el.offsetWidth / 2}px ${y - d.el.offsetTop - d.el.offsetHeight / 2}px`;
    requestAnimationFrame(frame);
  }
  const drop = e => {
    if (!d || d.end || e.pointerId !== d.id) return; if (!d.on) return quit();
    d.end = true; d.el.classList.replace('drag', 'drop'); d.el.style.translate = '0px 0px'; setTimeout(() => mute = false, 80);
    setTimeout(() => { const keys = all().sort((a, b) => a.style.order - b.style.order).map(x => x.dataset.k); d = null; onDrop(keys); }, calm() ? 0 : 240);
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
