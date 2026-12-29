// Schwebende Glas-Leiste, Wischen zwischen den Bereichen und die Tönung des Glases.
// Linse und Seiten hängen an Federn, die Bild für Bild gerechnet werden. So lassen sie sich mitten in der Bewegung greifen.
export const TINTS = { klar: 'Klar', eis: 'Eis', blau: 'Blau', gruen: 'Grün', violett: 'Violett', rosa: 'Rosa', bernstein: 'Bernstein' };
export const look = s => ({ c: Object.hasOwn(TINTS, s.tint) ? s.tint : 'klar', a: s.glass >= 0 && s.glass <= 100 ? +s.glass : 30 });
export function paintLook(s) {
  const { c, a } = look(s), r = document.documentElement, q = a / 100; r.dataset.tint = c;
  // Kacheln, Leiste und Fenster werden zusammen dichter, die Leiste bleibt immer lesbar.
  for (const [k, v] of [['--gd', 6 + 17 * q + '%'], ['--gl', 42 + 46 * q + '%'], ['--bd', 40 + 46 * q + '%'], ['--sd', 66 + 28 * q + '%'], ['--blur', 9 + 17 * q + 'px'], ['--glow', 27 + 26 * q + '%']]) r.style.setProperty(k, v);
}

const $ = q => document.querySelector(q), calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, cap = (v, a, b) => Math.max(a, Math.min(b, v));
// v Lage, s Tempo, t Ziel. x: Linse in Bereichen, l: angehoben, p: Seite (0 liegt richtig, ±1 ist eine Seite weiter)
const spring = (k, c) => ({ v: 0, s: 0, t: 0, k, c }), X = spring(420, 29), L = spring(520, 30), P = spring(300, 34.700), ALL = [X, L, P];
let last = 0, api, bar, lens, btns, cur = 0, hold = null, swipe = null, ghost = null, side = 0;
const wake = () => { if (!last) { last = performance.now(); requestAnimationFrame(tick); } };
function tick(now) {
  const dt = Math.min(.034, Math.max(0, now - last) / 1000) / 4; last = now; let busy = !!hold || !!swipe?.on;
  for (const f of ALL) {
    if (f === P && swipe?.on || f === X && swipe?.on) continue;
    const c = calm() ? 2 * Math.sqrt(f.k) : f.c;
    for (let i = 0; i < 4; i++) { f.s += (f.k * (f.t - f.v) - c * f.s) * dt; f.v += f.s * dt; }
    if (Math.abs(f.t - f.v) < .0008 && Math.abs(f.s) < .01) { f.v = f.t; f.s = 0; } else busy = true;
  }
  paint(); if (ghost && !swipe?.on && P.v === 0) clear();
  if (busy) requestAnimationFrame(tick); else last = 0;
}
function paint() {
  const a = btns[0], step = btns[1].offsetLeft - a.offsetLeft, fast = calm() ? 0 : Math.min(1, Math.abs(X.s) / 16);
  // Schnell heißt lang und flach wie ein Tropfen, angehoben heißt größer als die Leiste.
  const w = a.offsetWidth * 1.140 * (1 + .2 * L.v + .34 * fast), h = bar.clientHeight - 10, H = h * (1 + .34 * L.v - .16 * fast);
  Object.assign(lens.style, { width: w + 'px', height: H + 'px', transform: `translate3d(${a.offsetLeft + a.offsetWidth / 2 + X.v * step - w / 2}px,${(bar.clientHeight - H) / 2}px,0)` });
  lens.style.setProperty('--l', cap(L.v, 0, 1));
  btns.forEach((b, i) => { const n = Math.max(0, 1 - Math.abs(X.v - i)); b.style.setProperty('--f', n.toFixed(3)); b.firstElementChild.style.transform = `scale(${1 + .26 * L.v * n})`; });
  $('.light').style.transform = `translate3d(${(2 - X.v) * 7}vw,0,0)`;
  const W = innerWidth; $('main').style.transform = P.v || ghost ? `translate3d(${-P.v * W}px,0,0)` : ''; if (ghost) ghost.style.transform = `translate3d(${(side - P.v) * W}px,0,0)`;
}
const clear = () => { ghost?.remove(); ghost = null; P.v = P.s = P.t = 0; $('main').style.transform = ''; };
// Die Seite, die gerade nicht bedienbar ist: beim Ziehen der Nachbar, nach dem Loslassen die alte.
function lay(dir, view, nodes, scroll) {
  ghost?.remove(); side = dir; ghost = document.createElement('div'); ghost.className = 'ghost'; ghost.inert = true; ghost.ariaHidden = 'true';
  const p = document.createElement('div'); p.className = 'page ' + view; p.style.transform = `translateY(${-scroll}px)`; typeof nodes === 'string' ? p.innerHTML = nodes : p.append(...nodes); ghost.append(p); $('main').after(ghost);
}
// Zeigt an, welcher Bereich offen ist. Beim ersten Mal ohne Bewegung.
export function place(i, first) { cur = i; if (first) { X.v = X.t = i; paint(); } else if (!hold && !swipe?.on) { X.t = i; wake(); } }

function pick(i) {
  if (i === cur) return api.again() || scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' });
  const d = Math.sign(i - cur); clear(); api.show(i); enter(d);
}
export const enter = d => { if (!calm()) $('main').animate([{ opacity: 0, translate: d * 32 + 'px 0' }, { opacity: 1, translate: '0 0' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' }); };

export function enableGlass(o) {
  api = o; bar = $('.tabs'); lens = $('.lens'); btns = [...bar.querySelectorAll('button')]; const n = btns.length - 1; let done = 0;
  const at = e => { const r = bar.getBoundingClientRect(), a = btns[0], z = r.width / bar.offsetWidth; return ((e.clientX - r.left) / z - a.offsetLeft - a.offsetWidth / 2) / (btns[1].offsetLeft - a.offsetLeft); };
  /* Leiste: tippen oder halten und die Linse ziehen */
  bar.addEventListener('pointerdown', e => {
    if (hold || !e.isPrimary || e.button) return; hold = { id: e.pointerId }; bar.setPointerCapture(e.pointerId); bar.classList.remove('mini'); L.t = 1; X.t = cap(at(e), 0, n); wake();
  });
  bar.addEventListener('pointermove', e => { if (hold?.id !== e.pointerId) return; const x = at(e); X.t = cap(x, 0, n) + (x < 0 ? Math.max(-.12, x * .12) : x > n ? Math.min(.12, (x - n) * .12) : 0); });
  const up = e => { if (hold?.id !== e.pointerId) return; hold = null; done = Date.now(); L.t = 0; const i = Math.round(cap(at(e), 0, n)); if (e.type === 'pointerup') pick(i); X.t = cur; wake(); };
  bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up); bar.addEventListener('contextmenu', e => e.preventDefault());
  // Tastatur und Vorlesehilfen lösen nur einen Klick aus
  bar.addEventListener('click', e => { const i = btns.indexOf(e.target.closest('button')); if (i >= 0 && Date.now() - done > 500) pick(i); });

  /* Seiten: seitlich wischen */
  const main = $('main'); let mute = 0;
  const no = 'dialog,.tabs,.chips,.tab ul,select,textarea,input:not([type=radio],[type=checkbox])';
  document.addEventListener('pointerdown', e => {
    // Ganz am Rand gehört das Wischen Safari (zurück und vor)
    if (e.pointerType === 'mouse' || !e.isPrimary || !api.free() || e.clientX < 22 || e.clientX > innerWidth - 22 || e.target.closest?.(no)) return;
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false, v: 0, t: e.timeStamp, plot: e.target.closest('.plot') };
  });
  document.addEventListener('pointermove', e => {
    if (swipe?.id !== e.pointerId) return; const s = swipe, dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.on) {
      // Im Diagramm: gleich losgewischt wechselt den Bereich, kurz gehalten zeigt die Werte
      if (s.plot && e.timeStamp - s.t > 220) return swipe = null;
      if (Math.abs(dy) > 9 && Math.abs(dy) >= Math.abs(dx)) return swipe = null; if (Math.abs(dx) < 10) return;
      clear(); s.on = true; s.x = e.clientX; s.px = 0; s.t = e.timeStamp; main.setPointerCapture(e.pointerId); L.t = 0; wake(); return;
    }
    let p = -dx / innerWidth; const d = Math.sign(p), to = cur + d; if (d && !btns[to]) p = d * .16 * (1 - Math.exp(-Math.abs(p) * 2)); else p = cap(p, -1, 1);
    if (d && d !== s.d) { s.d = d; ghost?.remove(); ghost = null; if (btns[to]) lay(d, api.views[to], api.html(to), api.top(to)); }
    const dt = Math.max(1, e.timeStamp - s.t) / 1000; s.v += ((p - s.px) / dt - s.v) * Math.min(1, dt / .04); s.px = p; s.t = e.timeStamp; P.v = p; X.v = X.t = cur + p; X.s = 0;
  });
  const end = e => {
    if (swipe?.id !== e.pointerId) return; const s = swipe; swipe = null; if (!s.on) return; mute = Date.now();
    const v = e.timeStamp - s.t > 90 ? 0 : cap(s.v, -9, 9), d = s.d || 0, go = e.type === 'pointerup' && ghost && d * (P.v + v * .16) > .42;
    if (go) { const old = api.views[cur], y = scrollY, nodes = [...main.childNodes]; P.v -= d; api.show(cur + d); lay(-d, old, nodes, y); }
    P.s = X.s = v; P.t = 0; X.t = cur; wake();
  };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  document.addEventListener('touchmove', e => { if (swipe?.on && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('click', e => { if (Date.now() - mute < 80) { e.stopPropagation(); e.preventDefault(); } }, true);
  // Ohne diesen Zuhörer zeigt Safari beim Antippen keine :active-Zustände
  document.addEventListener('touchstart', () => {}, { passive: true });

  /* Beim Runterscrollen macht sich die Leiste klein */
  let y = scrollY, way = 0;
  addEventListener('scroll', () => { const d = scrollY - y; y = scrollY; way = d * way < 0 ? d : way + d; if (y < 40 || way < -14) bar.classList.remove('mini'); else if (way > 24 && !hold && y + innerHeight < document.documentElement.scrollHeight - 30) bar.classList.add('mini'); }, { passive: true });
  addEventListener('resize', () => paint());
}
