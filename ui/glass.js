// Glass: an optional material for what floats over a page (a panel, the bar, the emoji picker). The page behind
// is really bent at the rim, the way a thick pane bends what is under its edge: each piece gets a displacement
// map made to its own size and corner, used as its backdrop filter. A thin light along the rim follows the pointer.
const Glass = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const WHAT = '#sheet, #emoji, #bar, .dock';
  const made = new Map(); // element -> { id, key }
  let on = false;
  let svg = null;
  let n = 0;
  let ro = null;
  let mo = null;

  // Red is how far to look sideways, green how far up or down; 128 is no bend. Inside the rim (bezel) the bend
  // rises on a quarter circle, so it is gentle towards the middle and steep at the very edge.
  function map(w, h, r, bezel) {
    const k = 0.5; // half size is enough, the filter stretches it smoothly
    const W = Math.max(2, Math.round(w * k));
    const H = Math.max(2, Math.round(h * k));
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const hx = w / 2;
    const hy = h / 2;
    r = Math.min(r, hx, hy);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const px = (x + 0.5) / k - hx;
        const py = (y + 0.5) / k - hy;
        const qx = Math.abs(px) - (hx - r);
        const qy = Math.abs(py) - (hy - r);
        let nx = 0;
        let ny = 0;
        let depth;
        if (qx > 0 && qy > 0) {
          const len = Math.hypot(qx, qy) || 1;
          depth = r - len;
          nx = (qx / len) * Math.sign(px);
          ny = (qy / len) * Math.sign(py);
        } else if (qx > qy) {
          depth = r - qx;
          nx = Math.sign(px);
        } else {
          depth = r - qy;
          ny = Math.sign(py);
        }
        let m = 0;
        if (depth < bezel) {
          const t = Math.max(0, Math.min(1, 1 - depth / bezel));
          m = 1 - Math.sqrt(1 - t * t);
        }
        const i = (y * W + x) * 4;
        d[i] = 128 - nx * m * 127;
        d[i + 1] = 128 - ny * m * 127;
        d[i + 2] = 128;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL();
  }

  const el = (name, attrs) => {
    const e = document.createElementNS(NS, name);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  };

  function fit(node) {
    if (!on || node.hidden) return;
    const w = Math.round(node.offsetWidth);
    const h = Math.round(node.offsetHeight);
    if (w < 8 || h < 8) return;
    const r = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0;
    const small = Math.min(w, h) < 120;
    const bezel = small ? Math.min(w, h) / 2.4 : 34;
    const key = [w, h, r].join();
    let m = made.get(node);
    if (m && m.key === key) return;
    if (m) m.filter.remove();
    const id = 'glass' + ++n;
    const filter = el('filter', { id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' });
    // Real glass splits light at a thick edge: red bends a little less than blue. Each colour is bent by its own
    // amount and added back, so the rim shows a thin fringe while the middle stays clean.
    const s = small ? 44 : 120;
    const spread = small ? 0.05 : 0.1;
    const only = { r: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0', g: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0', b: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' };
    const bend = (c, k) => [
      el('feDisplacementMap', { in: 'soft', in2: 'bend', scale: s * k, xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' + c }),
      el('feColorMatrix', { in: 'd' + c, type: 'matrix', values: only[c], result: 'o' + c }),
    ];
    filter.append(
      // Frosted enough that what is behind becomes soft fields of colour, never shapes that fight the words.
      el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: small ? 3 : 14, result: 'soft' }),
      el('feImage', { href: map(w, h, r, bezel), x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'bend' }),
      ...bend('r', 1 - spread),
      ...bend('g', 1),
      ...bend('b', 1 + spread),
      el('feComposite', { in: 'or', in2: 'og', operator: 'arithmetic', k2: 1, k3: 1, result: 'rg' }),
      el('feComposite', { in: 'rg', in2: 'ob', operator: 'arithmetic', k2: 1, k3: 1, result: 'bent' }),
      el('feColorMatrix', { in: 'bent', type: 'saturate', values: 1.8 }),
    );
    svg.append(filter);
    made.set(node, { key, filter });
    node.style.setProperty('--glass', `url(#${id})`);
  }

  let raf = 0;
  let at = null;
  function light(e) {
    at = e;
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      for (const node of made.keys()) {
        if (node.hidden) continue;
        const b = node.getBoundingClientRect();
        node.style.setProperty('--gx', at.clientX - b.left + 'px');
        node.style.setProperty('--gy', at.clientY - b.top + 'px');
      }
    });
  }

  function set(flag) {
    flag = !!flag;
    if (flag === on) return;
    on = flag;
    document.body.classList.toggle('glass', on);
    const nodes = [...document.querySelectorAll(WHAT)];
    if (on) {
      if (!svg) {
        svg = el('svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' });
        document.body.append(svg);
      }
      ro = new ResizeObserver((list) => list.forEach((x) => fit(x.target)));
      mo = new MutationObserver((list) => list.forEach((x) => fit(x.target)));
      for (const node of nodes) {
        ro.observe(node);
        mo.observe(node, { attributes: true, attributeFilter: ['hidden', 'class'] });
        fit(node);
      }
      addEventListener('pointermove', light, { passive: true });
    } else {
      ro.disconnect();
      mo.disconnect();
      removeEventListener('pointermove', light);
      for (const [node, m] of made) {
        m.filter.remove();
        ['--glass', '--gx', '--gy'].forEach((p) => node.style.removeProperty(p));
      }
      made.clear();
    }
  }
  return { set };
})();
