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
      if (r.icon) {
        const im = document.createElement('img');
        im.className = 'ico';
        im.src = r.icon;
        im.alt = '';
        row.append(im);
      }
      if (r.dot) {
        const d = el('b', 'dot');
        if (r.dot !== true) d.style.setProperty('--dot', r.dot);
        row.append(d);
      }
      row.append(el('span', '', r.label));
      if (r.hint) row.append(el('i', '', r.hint));
      if (r.pin) {
        const p = el('button', 'pin' + (r.pin.on ? ' on' : ''));
        p.type = 'button';
        p.title = r.pin.on ? 'Unpin from the toolbar' : 'Pin to the toolbar';
        p.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.6 1.8a1 1 0 0 1 1.4 0l2.2 2.2a1 1 0 0 1 0 1.4l-1.1 1.1-.8-.8-2.3 2.3.2 2.4-1.3 1.3-3.9-3.9 1.3-1.3 2.4.2 2.3-2.3-.8-.8z"/><path d="m6.6 9.4-3.8 3.8"/></svg>';
        p.addEventListener('mousedown', (e) => e.stopPropagation());
        p.addEventListener('click', (e) => {
          e.stopPropagation();
          window.menu.pin(r.pin.key);
        });
        row.append(p);
      }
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

window.menu.onShow((m) => {
  const root = document.documentElement.style;
  root.setProperty('--a', m.look.a);
  root.setProperty('--b', m.look.b);
  root.setProperty('--c', m.look.c);
  document.documentElement.classList.toggle('glass', !!m.glass);
  // Clear: the wash is the glass's own tone (m.tone, menu.js) where Kani has read it, else the look's ground; how
  // dense it lies is worked out for that colour, so the ink reads the same whichever it is.
  const tone = m.glass && /^#[0-9a-f]{6}$/i.test(m.tone || '') ? m.tone : null;
  if (tone) root.setProperty('--tone', tone);
  else root.removeProperty('--tone');
  root.setProperty('--wash', (m.glass && m.hex ? washFor(tone || m.hex.a, m.hex.b) : 86) + '%');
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
