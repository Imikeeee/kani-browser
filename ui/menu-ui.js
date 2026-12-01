// Draws one menu. Rows with more inside open in place, under themselves, so the window stays one simple box.
const box = document.getElementById('m');
let rows = [];
let open = new Set();
let flat = []; // rows that can be picked or opened, in order, for the arrow keys
let at = -1;

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

function draw() {
  flat = [];
  const out = [];
  const walk = (list, deep) => {
    for (const r of list) {
      if (r.sep) {
        out.push(el('div', 'sep'));
        continue;
      }
      if (r.swatches) {
        const sw = el('div', 'sw');
        for (const s of r.swatches) {
          const dot = el('button', s.on ? 'on' : '');
          dot.style.setProperty('--sw', s.color);
          dot.title = s.label;
          dot.addEventListener('mouseenter', () => (mark(-1), window.menu.hover((told = s.key))));
          dot.addEventListener('click', () => window.menu.pick(s.key));
          sw.append(dot);
        }
        out.push(sw);
        continue;
      }
      const row = el('div', 'r' + (r.off ? ' off' : '') + (r.head ? ' head' : '') + (deep ? ' in' : '') + (open.has(r.key) ? ' open' : ''));
      if (r.dot) {
        const d = el('b', 'dot');
        if (r.dot !== true) d.style.setProperty('--dot', r.dot);
        row.append(d);
      }
      row.append(el('span', '', r.label));
      if (r.hint) row.append(el('i', '', r.hint));
      if (r.sub) row.append(el('i', 'more', '›'));
      out.push(row);
      if (!r.off && !r.head) {
        const n = flat.length;
        flat.push({ r, row });
        row.addEventListener('mousemove', () => mark(n));
        row.addEventListener('click', () => go(n));
      }
      if (r.sub && open.has(r.key)) walk(r.sub, true);
    }
  };
  walk(rows, false);
  box.replaceChildren(...out);
  mark(Math.min(at, flat.length - 1));
  // Measured with no limit on its height: the window is still the size of the last menu, and in a shorter one the box
  // grew a scroll bar whose width was counted, so every menu came out 8px wider than its rows (seen in Clear, where
  // the window is glass and showed past the box).
  box.style.maxHeight = 'none';
  const b = box.getBoundingClientRect();
  box.style.maxHeight = '';
  window.menu.size(b.width, box.scrollHeight + 2);
}

let told = null;
function mark(n) {
  if (flat[n] && flat[n].r.key !== told) window.menu.hover((told = flat[n].r.key));
  at = n;
  flat.forEach((f, i) => f.row.classList.toggle('on', i === n));
  if (flat[n]) flat[n].row.scrollIntoView({ block: 'nearest' });
}

function go(n) {
  const f = flat[n];
  if (!f) return;
  if (f.r.sub) {
    if (open.has(f.r.key)) open.delete(f.r.key);
    else open.add(f.r.key);
    at = n;
    draw();
  } else window.menu.pick(f.r.key);
}

// Glass (Clear): how dense the look's wash over Windows' glass has to be for the ink to read at 7.5:1 on it, worked
// out for the worst that could lie behind (white behind a dark look, black behind a light one). Windows' glass
// never lets that much through, so what you get reads better than this.
function washFor(a, b) {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const A = rgb(a);
  const ink = lum(rgb(b));
  const behind = lum(A) < ink ? 1 : 0;
  for (let t = 60; t < 100; t++) {
    const on = lum(A.map((v) => (v * t + behind * (100 - t)) / 100));
    if ((Math.max(on, ink) + 0.05) / (Math.min(on, ink) + 0.05) >= 7.5) return t;
  }
  // a look whose own ink does not reach that on its own ground: no glass, the menu reads as the look itself does
  return 100;
}

window.menu.onShow((m) => {
  const root = document.documentElement.style;
  root.setProperty('--a', m.look.a);
  root.setProperty('--b', m.look.b);
  root.setProperty('--c', m.look.c);
  document.documentElement.classList.toggle('glass', !!m.glass);
  root.setProperty('--wash', (m.glass && m.hex ? washFor(m.hex.a, m.hex.b) : 86) + '%');
  rows = m.rows;
  open = new Set();
  at = -1;
  told = null;
  box.scrollTop = 0;
  draw();
});

window.addEventListener('keydown', (e) => {
  const n = flat.length;
  if (e.key === 'Escape') window.menu.close();
  else if (e.key === 'ArrowDown') mark(n ? (at + 1) % n : -1);
  else if (e.key === 'ArrowUp') mark(n ? (at + n - 1 + (at < 0 ? 1 : 0)) % n : -1);
  else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') go(at);
  else if (e.key === 'ArrowLeft' && flat[at] && flat[at].r.sub && open.has(flat[at].r.key)) go(at);
  else return;
  e.preventDefault();
});
window.addEventListener('contextmenu', (e) => e.preventDefault());
