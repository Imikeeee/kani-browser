// The stage in the AI Dashboard's Tasks view: the tab the picked agent works in, live, inside the panel. It is the
// live view (agent-pip.js) without its window: the same pictures and events from main.js (agentStage, on 'stage'),
// with the agent's cursor, a ring round what it looks at, presses or types into, a ripple where it presses and a pill
// that says what it is doing, all in that agent's own colour (--tg). Messages in: tab (which tab, or why none),
// frame (a picture), act ({ state, label, x, y, rect in the page's own pixels, vw and vh the page's size in them }).
(() => {
  const ICON = {
    looking: '<path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8s-2.4 4.5-6.5 4.5S1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>',
    clicking: '<path d="M3.5 2.5l9.5 3.9-4 1.4-1.5 4z"/>',
    typing: '<rect x="1.5" y="4" width="13" height="8.5" rx="1.8"/><path d="M4.3 7h.01M6.8 7h.01M9.2 7h.01M11.7 7h.01M5 10h6"/>',
    thinking: '<path d="M7 2.2l1.3 3.5L11.8 7 8.3 8.3 7 11.8 5.7 8.3 2.2 7l3.5-1.3z"/><path d="M12.3 10.6l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z"/>',
    idle: '<circle cx="8" cy="8" r="3.2"/>',
    follow: '<circle cx="8" cy="8" r="4.2"/><path d="M8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3"/>',
  };
  const WORD = { looking: 'Looking', clicking: 'Clicking', typing: 'Typing', thinking: 'Thinking', idle: 'Idle' };
  const WHY = {
    none: 'It has not opened a tab yet. Its tab shows here, live, when it does.',
    gone: 'Its tab was closed.',
    kept: 'This tab is private or one of Kani’s own, so it is not shown.',
  };
  const svg = (k, cls) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 16 16');
    if (cls) s.setAttribute('class', cls);
    s.innerHTML = ICON[k] || ICON.idle;
    return s;
  };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // h: ui.js's element maker. want(w): how wide a picture is worth sending, in real pixels.
  function create({ h, want }) {
    const pic = h('canvas');
    const ctx = pic.getContext('2d');
    const scan = h('div', { class: 'vm-scan' });
    const ring = h('div', { class: 'vm-ring' });
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    arrow.setAttribute('viewBox', '0 0 22 24');
    arrow.innerHTML = '<path d="M2 1.5 2 19.5 7 15 10.5 22.5 14 21 10.6 13.6 17.5 13.2Z"/>';
    const cur = h('div', { class: 'vm-cur' }, arrow);
    const world = h('div', { class: 'vm-world' }, pic, scan, ring, cur);
    const pillIco = h('span', { class: 'ico' });
    const pillWord = h('b');
    const pillSay = h('span');
    const pill = h('div', { class: 'vm-now' }, pillIco, pillWord, pillSay);
    const empty = h('p', { class: 'vm-empty' });
    const note = h('p', { class: 'vm-note', hidden: '' }, 'In the background: this is the last picture. Jump to watch it.');
    const el = h('div', { class: 'vm-stage blank idle' }, world, pill, empty, note);

    const out = h('button', { title: 'Zoom out', 'aria-label': 'Zoom out' }, '−');
    const fit = h('button', { class: 'fit', title: 'Fit the whole page' }, 'Fit');
    const inn = h('button', { title: 'Zoom in (or double-click the picture)', 'aria-label': 'Zoom in' }, '+');
    const fol = h('button', { class: 'fol', title: 'Follow: keep a zoomed view on the agent’s cursor' }, svg('follow'), h('span', null, 'Follow'));
    const zoom = h('div', { class: 'vm-zoom', role: 'group', 'aria-label': 'Zoom' }, out, fit, inn, fol);

    let tab = { id: 0, why: 'none' };
    let state = 'idle';
    let iw = 0; // the picture's own size
    let ih = 0;
    let fw = 0; // its size fitted into the stage, before zoom
    let fh = 0;
    let z = 1;
    let tx = 0;
    let ty = 0;
    let follow = true;
    let at = null; // where the cursor is, as parts of the page: { x, y } from 0 to 1
    let box = null; // the ring, the same way: { x, y, w, h }
    let had = false; // a picture of this tab has come
    let stillT = 0;
    let wantT = 0;
    let rippleT = 0;

    // Lays the picture into the stage: whole at zoom 1, and zoomed in it stays on the cursor (Follow) or where it
    // was dragged to. The cursor and ring are placed in the picture's own space, so they move and zoom with it.
    function layout(still) {
      const sw = el.clientWidth;
      const sh = el.clientHeight;
      fit.textContent = z === 1 ? 'Fit' : Math.round(z * 100) + '%';
      out.disabled = z <= 1 || !had;
      inn.disabled = z >= 6 || !had;
      fit.disabled = !had;
      if (!iw || !ih || !sw || !sh) return;
      const s0 = Math.min(sw / iw, sh / ih);
      fw = iw * s0;
      fh = ih * s0;
      world.style.width = fw + 'px';
      world.style.height = fh + 'px';
      if (follow && at && z > 1) (tx = sw / 2 - at.x * fw * z), (ty = sh / 2 - at.y * fh * z);
      const W = fw * z;
      const H = fh * z;
      tx = W <= sw ? (sw - W) / 2 : clamp(tx, sw - W, 0);
      ty = H <= sh ? (sh - H) / 2 : clamp(ty, sh - H, 0);
      if (still) {
        el.classList.add('still');
        clearTimeout(stillT);
        stillT = setTimeout(() => el.classList.remove('still'), 120);
      }
      world.style.transform = `translate(${tx}px, ${ty}px) scale(${z})`;
      el.style.setProperty('--inv', String(1 / z));
      el.classList.toggle('pan', z > 1);
      if (at && fw) cur.style.transform = `translate(${at.x * fw}px, ${at.y * fh}px)`;
      if (box && fw) {
        const pad = 3 / z;
        Object.assign(ring.style, { left: box.x * fw - pad + 'px', top: box.y * fh - pad + 'px', width: box.w * fw + pad * 2 + 'px', height: box.h * fh + pad * 2 + 'px' });
      }
      clearTimeout(wantT);
      wantT = setTimeout(() => el.isConnected && want(width()), 250);
    }
    const width = () => Math.round((el.clientWidth || 400) * devicePixelRatio * Math.min(z, 3));
    function zoomTo(nz, px, py) {
      nz = clamp(Math.round(nz * 100) / 100, 1, 6);
      if (nz === z || !had) return;
      // the point under the pointer (or the middle) stays where it is
      const cx = px == null ? el.clientWidth / 2 : px;
      const cy = py == null ? el.clientHeight / 2 : py;
      tx = cx - ((cx - tx) / z) * nz;
      ty = cy - ((cy - ty) / z) * nz;
      z = nz;
      layout();
    }
    function setFollow(on) {
      follow = on;
      fol.classList.toggle('on', on);
      fol.setAttribute('aria-pressed', String(on));
      if (on) layout();
    }
    function draw() {
      const stale = had && !!tab.id && !tab.shown && !tab.mine;
      el.className = ['vm-stage', state, had ? '' : 'blank', stale ? 'stale' : '', z > 1 ? 'pan' : ''].filter(Boolean).join(' ');
      pillIco.replaceChildren(svg(state));
      pillWord.textContent = WORD[state] || '';
      empty.textContent = tab.id ? (tab.shown || tab.mine ? 'Waiting for the first picture of its tab.' : 'Its tab is in the background. Jump to watch it.') : tab.why === 'off' ? `Its tab is on ${tab.off}, which is kept off limits to models.` : WHY[tab.why] || WHY.none;
      note.hidden = !stale;
    }
    function ripple() {
      if (!at || !fw) return;
      for (const cls of ['vm-ripple', 'vm-ripple b']) {
        const r = h('div', { class: cls });
        r.style.left = at.x * fw + 'px';
        r.style.top = at.y * fh + 'px';
        world.append(r);
        setTimeout(() => r.remove(), 800);
      }
    }
    function act(ev) {
      if (ev.fresh) {
        had = false;
        at = box = null;
        z = 1;
        cur.classList.remove('on');
        ring.classList.remove('on');
      }
      state = WORD[ev.state] ? ev.state : 'idle';
      // what it is doing, after the word for it ("Clicking" then "Find jobs")
      const said = String(ev.label || '');
      pillSay.textContent = said.toLowerCase().startsWith(WORD[state].toLowerCase()) ? said.slice(WORD[state].length).trim() : said;
      clearTimeout(rippleT);
      const live = state !== 'thinking' && state !== 'idle';
      if (state === 'looking') {
        scan.classList.remove('go');
        void scan.offsetWidth;
        scan.classList.add('go');
      }
      const sized = ev.vw > 0 && ev.vh > 0;
      if (sized && ev.x != null && ev.y != null) {
        const first = !at;
        at = { x: clamp(ev.x / ev.vw, 0, 1), y: clamp(ev.y / ev.vh, 0, 1) };
        // the first time it appears where it is; after that it glides
        cur.classList.toggle('jump', first);
        if (first) void cur.offsetWidth;
        cur.classList.add('on');
        if (state === 'clicking') rippleT = setTimeout(ripple, first ? 80 : 520);
      }
      if (sized && ev.rect) {
        const first = !ring.classList.contains('on');
        box = { x: ev.rect.x / ev.vw, y: ev.rect.y / ev.vh, w: ev.rect.w / ev.vw, h: ev.rect.h / ev.vh };
        ring.classList.toggle('jump', first);
        if (first) void ring.offsetWidth;
        ring.classList.add('on');
      } else if (live || state === 'idle') {
        // a new step with nothing to ring (a scroll, a read), or a long quiet: the old ring would be round the wrong thing
        ring.classList.remove('on');
        box = null;
      }
      if (state === 'idle') cur.classList.remove('on');
      else if (at) cur.classList.add('on');
      draw();
      layout();
      requestAnimationFrame(() => (cur.classList.remove('jump'), ring.classList.remove('jump')));
    }
    // Each picture is drawn when it has been read; one that comes while another is being read waits, and only the
    // newest of those is kept. The stage takes the picture's shape (within reason), so it is never letterboxed.
    let reading = false;
    let next = null;
    async function frame(jpg) {
      if (reading) return void (next = jpg);
      reading = true;
      try {
        const bmp = await createImageBitmap(new Blob([jpg], { type: 'image/jpeg' }));
        if (bmp.width !== pic.width || bmp.height !== pic.height) (pic.width = bmp.width), (pic.height = bmp.height);
        const shape = !iw || Math.abs(bmp.width / bmp.height - iw / ih) > 0.002;
        ctx.drawImage(bmp, 0, 0);
        bmp.close();
        iw = pic.width;
        ih = pic.height;
        if (shape) el.style.aspectRatio = String(clamp(iw / ih, 1.25, 2.2));
        if (!had) (had = true), draw(), layout(true);
        else if (shape) layout(true);
      } catch {}
      reading = false;
      if (next) {
        const n = next;
        next = null;
        frame(n);
      }
    }
    function msg(m) {
      if (m.t === 'tab') {
        if (!m.id) (had = false), (at = box = null), cur.classList.remove('on'), ring.classList.remove('on'), (state = 'idle'), (pillSay.textContent = '');
        tab = m;
        draw();
        layout();
      } else if (m.t === 'frame') frame(m.jpg);
      else if (m.t === 'act') act(m);
    }

    out.onclick = () => zoomTo(z / 1.25);
    inn.onclick = () => zoomTo(z * 1.25);
    fit.onclick = () => zoomTo(1);
    fol.onclick = () => setFollow(!follow);
    el.addEventListener('dblclick', (e) => {
      const r = el.getBoundingClientRect();
      zoomTo(z === 1 ? 2 : 1, e.clientX - r.left, e.clientY - r.top);
    });
    // the panel scrolls with the wheel; with Ctrl it zooms the picture on the pointer. Dragging a zoomed picture moves
    // it. Either one means he is looking for himself, so Follow lets go.
    el.addEventListener(
      'wheel',
      (e) => {
        if (!e.ctrlKey || !had) return;
        e.preventDefault();
        e.stopPropagation();
        const r = el.getBoundingClientRect();
        if (follow && e.deltaY < 0) setFollow(false);
        zoomTo(z * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top);
      },
      { passive: false },
    );
    el.addEventListener('pointerdown', (e) => {
      if (z <= 1 || e.button !== 0) return;
      const from = { x: e.clientX, y: e.clientY, tx, ty };
      let moved = false;
      el.setPointerCapture(e.pointerId);
      const move = (m) => {
        if (!moved && Math.hypot(m.clientX - from.x, m.clientY - from.y) < 3) return;
        if (!moved) (moved = true), el.classList.add('panning'), follow && setFollow(false);
        tx = from.tx + m.clientX - from.x;
        ty = from.ty + m.clientY - from.y;
        layout();
      };
      const up = () => {
        el.classList.remove('panning');
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
    new ResizeObserver(() => layout(true)).observe(el);
    setFollow(true);
    draw();
    layout();

    return {
      el,
      zoom,
      msg,
      width,
      // the agent's own colour, and the ink that reads on it
      color(c) {
        const hex = /^#[0-9a-f]{6}$/i.test(c || '') ? c : '';
        el.style.setProperty('--tg', hex || 'var(--c)');
        const n = hex ? parseInt(hex.slice(1), 16) : 0;
        const light = (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255 > 0.5;
        el.style.setProperty('--tgi', hex ? (light ? '#101214' : '#ffffff') : 'var(--a)');
      },
    };
  }
  window.KaniStage = { create };
})();
