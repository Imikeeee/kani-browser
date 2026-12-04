// Kani Agent Board — 60fps infinite pan/zoom canvas with live multiplayer agent cursors.
(function () {
  const $ = (s) => document.querySelector(s);
  const viewport = $('#viewport');
  const grid = $('#grid');
  const world = $('#world');
  const edgesSvg = $('#edges');
  const cardsEl = $('#cards');
  const cursorsEl = $('#cursors');
  const presenceEl = $('#presence');
  const emptyEl = $('#empty');
  const zVal = $('#z-val');
  const inspector = $('#inspector');
  const composer = $('#composer');

  // Camera state
  let cam = { x: 0, y: 0, s: 1 };
  let targetCam = null; // smooth glide when clicking an agent chip or Fit
  let state = { rev: 0, agents: [], cards: [], edges: [] };
  let selectedId = null;
  let draggingCard = null;
  let composerPos = null;
  let clearConfirm = 0;

  // Keyed DOM maps so SSE cursor updates never tear down cards, steps, or SVG edges
  const cursorVisual = new Map(); // agentId -> { x, y, el }
  const cardEls = new Map(); // cardId -> { el, prevSteps }
  const edgeEls = new Map(); // edgeId -> { g, path, rect, text, lastPulse }

  const ago = (ms) => {
    const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (s < 10) return 'now';
    if (s < 60) return s + 's';
    if (s < 3600) return Math.round(s / 60) + 'm';
    if (s < 86400) return Math.round(s / 3600) + 'h';
    return Math.round(s / 86400) + 'd';
  };

  function applyLook(look) {
    if (!look || !look.a) return;
    const hex = String(look.a).replace('#', '');
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      document.body.classList.toggle('dark', lum < 0.45);
    }
  }

  function applyCamera() {
    world.style.transform = `translate3d(${cam.x}px, ${cam.y}px, 0) scale(${cam.s})`;
    const step = 24 * cam.s;
    grid.style.backgroundSize = `${step}px ${step}px`;
    grid.style.backgroundPosition = `${cam.x % step}px ${cam.y % step}px`;
    zVal.textContent = Math.round(cam.s * 100) + '%';
  }

  const screenToWorld = (sx, sy) => ({ x: (sx - cam.x) / cam.s, y: (sy - cam.y) / cam.s });

  function zoomAt(factor, cx, cy) {
    targetCam = null;
    const next = Math.max(0.25, Math.min(2.2, cam.s * factor));
    const ratio = next / cam.s;
    cam.x = cx - (cx - cam.x) * ratio;
    cam.y = cy - (cy - cam.y) * ratio;
    cam.s = next;
    applyCamera();
  }

  function fitAll() {
    if (!state.cards.length) {
      targetCam = { x: 0, y: 0, s: 1 };
      return;
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const c of state.cards) {
      minX = Math.min(minX, c.x);
      minY = Math.min(minY, c.y);
      maxX = Math.max(maxX, c.x + 290);
      maxY = Math.max(maxY, c.y + 180);
    }
    const pad = 90;
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    const bw = Math.max(320, maxX - minX + pad * 2);
    const bh = Math.max(240, maxY - minY + pad * 2);
    const s = Math.max(0.35, Math.min(1.15, Math.min(vw / bw, vh / bh)));
    targetCam = {
      x: (vw - (maxX + minX) * s) / 2,
      y: (vh - (maxY + minY) * s) / 2 + 18,
      s,
    };
  }

  function focusPoint(wx, wy) {
    const s = Math.max(cam.s, 0.9);
    targetCam = {
      x: viewport.clientWidth / 2 - wx * s,
      y: viewport.clientHeight / 2 - wy * s,
      s,
    };
  }

  // Panning
  let panning = null;
  viewport.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.card')) return;
    if (e.button !== 0 && e.button !== 1) return;
    targetCam = null;
    panning = { sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y };
    viewport.classList.add('panning');
    viewport.setPointerCapture(e.pointerId);
  });
  viewport.addEventListener('pointermove', (e) => {
    if (panning) {
      cam.x = panning.cx + (e.clientX - panning.sx);
      cam.y = panning.cy + (e.clientY - panning.sy);
      applyCamera();
    } else if (draggingCard) {
      const dx = (e.clientX - draggingCard.sx) / cam.s;
      const dy = (e.clientY - draggingCard.sy) / cam.s;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) draggingCard.moved = true;
      draggingCard.card.x = Math.round(draggingCard.ox + dx);
      draggingCard.card.y = Math.round(draggingCard.oy + dy);
      draggingCard.el.style.left = draggingCard.card.x + 'px';
      draggingCard.el.style.top = draggingCard.card.y + 'px';
      renderEdges();
    }
  });
  const endPointer = () => {
    if (panning) {
      panning = null;
      viewport.classList.remove('panning');
    }
    if (draggingCard) {
      const d = draggingCard;
      draggingCard = null;
      d.el.classList.remove('dragging');
      if (d.moved) {
        post('/api/move', { id: d.card.id, x: d.card.x, y: d.card.y });
      } else {
        selectCard(d.card.id);
      }
    }
  };
  viewport.addEventListener('pointerup', endPointer);
  viewport.addEventListener('pointercancel', endPointer);

  // Double-click canvas to drop a note
  viewport.addEventListener('dblclick', (e) => {
    if (e.target.closest('.card')) return;
    const pt = screenToWorld(e.clientX, e.clientY);
    openComposer(pt);
  });

  // Wheel zoom & trackpad pan
  viewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      zoomAt(e.deltaY < 0 ? 1.12 : 0.89, e.clientX, e.clientY);
    } else {
      targetCam = null;
      cam.x -= e.deltaX;
      cam.y -= e.deltaY;
      applyCamera();
    }
  }, { passive: false });

  async function post(url, body) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
      return await r.json();
    } catch { return {}; }
  }

  function renderPresence() {
    presenceEl.textContent = '';
    if (!state.agents.length) {
      const sp = document.createElement('span');
      sp.className = 'p-empty';
      sp.textContent = 'Waiting for agents via MCP…';
      presenceEl.append(sp);
      return;
    }
    for (const a of state.agents) {
      const b = document.createElement('button');
      b.className = 'p-chip';
      b.title = `Jump to ${a.name}${a.thought ? ' — ' + a.thought : ''}`;
      const dot = document.createElement('span');
      dot.className = 'c-dot';
      dot.style.background = a.color;
      b.append(dot, document.createTextNode(a.name));
      b.onclick = () => focusPoint(a.x, a.y);
      presenceEl.append(b);
    }
  }

  function edgeAnchors(a, b) {
    const aEl = cardEls.get(a.id)?.el;
    const bEl = cardEls.get(b.id)?.el;
    const aw = (aEl && aEl.offsetWidth) || 316, ah = (aEl && aEl.offsetHeight) || 210;
    const bw = (bEl && bEl.offsetWidth) || 316, bh = (bEl && bEl.offsetHeight) || 210;
    const acx = a.x + aw / 2, acy = a.y + ah / 2;
    const bcx = b.x + bw / 2, bcy = b.y + bh / 2;
    const dx = bcx - acx, dy = bcy - acy;
    if (Math.abs(dx) >= Math.abs(dy)) {
      return dx >= 0
        ? { x1: a.x + aw, y1: acy, x2: b.x, y2: bcy }
        : { x1: a.x, y1: acy, x2: b.x + bw, y2: bcy };
    }
    return dy >= 0
      ? { x1: acx, y1: a.y + ah, x2: bcx, y2: b.y }
      : { x1: acx, y1: a.y, x2: bcx, y2: b.y + bh };
  }

  function ensureArrowMarker() {
    if (edgesSvg.querySelector('defs')) return;
    const ns = 'http://www.w3.org/2000/svg';
    const defs = document.createElementNS(ns, 'defs');
    const marker = document.createElementNS(ns, 'marker');
    marker.setAttribute('id', 'edge-arrow');
    marker.setAttribute('viewBox', '0 0 10 10');
    marker.setAttribute('refX', '8');
    marker.setAttribute('refY', '5');
    marker.setAttribute('markerWidth', '6');
    marker.setAttribute('markerHeight', '6');
    marker.setAttribute('orient', 'auto-start-reverse');
    const tri = document.createElementNS(ns, 'path');
    tri.setAttribute('d', 'M 0 1.5 L 8.5 5 L 0 8.5 z');
    tri.setAttribute('fill', 'var(--ink2)');
    tri.setAttribute('fill-opacity', '0.6');
    marker.append(tri);
    defs.append(marker);
    edgesSvg.append(defs);
  }

  function renderEdges() {
    ensureArrowMarker();
    const byId = new Map(state.cards.map((c) => [c.id, c]));
    const alive = new Set(state.edges.map((e) => e.id));
    for (const [id, rec] of edgeEls.entries()) {
      if (!alive.has(id)) {
        rec.g.remove();
        edgeEls.delete(id);
      }
    }
    const ns = 'http://www.w3.org/2000/svg';
    for (const e of state.edges) {
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      if (!a || !b) continue;
      const { x1, y1, x2, y2 } = edgeAnchors(a, b);
      const cx1 = x1 + (x2 - x1) * 0.4;
      const cy1 = y1;
      const cx2 = x2 - (x2 - x1) * 0.4;
      const cy2 = y2;
      const d = `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;

      let rec = edgeEls.get(e.id);
      if (!rec) {
        const g = document.createElementNS(ns, 'g');
        const path = document.createElementNS(ns, 'path');
        path.setAttribute('id', 'ep_' + e.id);
        path.setAttribute('class', 'edge-path');
        path.setAttribute('marker-end', 'url(#edge-arrow)');
        g.append(path);
        let rect = null, text = null;
        if (e.label) {
          rect = document.createElementNS(ns, 'rect');
          rect.setAttribute('class', 'edge-pill');
          rect.setAttribute('height', '20');
          rect.setAttribute('rx', '2');
          text = document.createElementNS(ns, 'text');
          text.setAttribute('class', 'edge-label');
          text.textContent = e.label;
          g.append(rect, text);
        }
        edgesSvg.append(g);
        rec = { g, path, rect, text, lastPulse: 0 };
        edgeEls.set(e.id, rec);
      }
      rec.path.setAttribute('d', d);
      if (rec.rect && rec.text) {
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        rec.text.setAttribute('x', mx);
        rec.text.setAttribute('y', my);
        let tw = 44;
        try { tw = Math.max(40, rec.text.getComputedTextLength() + 14); } catch {}
        rec.rect.setAttribute('x', mx - tw / 2);
        rec.rect.setAttribute('y', my - 10);
        rec.rect.setAttribute('width', tw);
      }
      // One-shot sender-colored relay dot triggered cleanly on new pulseAt and removed on endEvent
      if (e.pulseAt && e.pulseAt !== rec.lastPulse && Date.now() - e.pulseAt < 10000) {
        rec.lastPulse = e.pulseAt;
        const dot = document.createElementNS(ns, 'circle');
        dot.setAttribute('r', '3.5');
        dot.setAttribute('fill', e.color || 'var(--live)');
        const anim = document.createElementNS(ns, 'animateMotion');
        anim.setAttribute('dur', '1.2s');
        anim.setAttribute('begin', 'indefinite');
        anim.setAttribute('repeatCount', '2');
        const mpath = document.createElementNS(ns, 'mpath');
        mpath.setAttribute('href', '#ep_' + e.id);
        anim.append(mpath);
        dot.append(anim);
        rec.g.append(dot);
        anim.addEventListener('endEvent', () => dot.remove());
        try { anim.beginElement(); } catch { dot.remove(); }
      }
    }
  }

  function renderCards() {
    emptyEl.hidden = state.cards.length > 0;
    const alive = new Set(state.cards.map((c) => c.id));
    for (const [id, rec] of cardEls.entries()) {
      if (!alive.has(id)) {
        rec.el.remove();
        cardEls.delete(id);
      }
    }
    const agentById = new Map(state.agents.map((a) => [a.id, a]));

    for (const c of state.cards) {
      let rec = cardEls.get(c.id);
      if (!rec) {
        const el = document.createElement('div');
        el.className = 'card';
        el.addEventListener('pointerdown', (ev) => {
          if (ev.target.closest('a')) return;
          ev.stopPropagation();
          const cur = state.cards.find((x) => x.id === c.id) || c;
          draggingCard = { card: cur, el, sx: ev.clientX, sy: ev.clientY, ox: cur.x, oy: cur.y, moved: false };
          el.classList.add('dragging');
        });
        cardsEl.append(el);
        rec = { el, prevSteps: [], sig: '' };
        cardEls.set(c.id, rec);
      }
      const el = rec.el;
      el.classList.toggle('sel', c.id === selectedId);
      if (!draggingCard || draggingCard.card.id !== c.id) {
        el.style.left = c.x + 'px';
        el.style.top = c.y + 'px';
      }
      el.style.setProperty('--card-c', c.color || '#2d5bff');

      const ag = agentById.get(c.agentId);
      const nowThought = ag && ag.thought ? ag.thought : '';
      const lastReply = c.replies && c.replies.length ? c.replies[c.replies.length - 1] : null;
      const sig = JSON.stringify([c.title, c.body, c.kind, c.url, c.trace, c.steps, nowThought, lastReply && lastReply.id, c.replies && c.replies.length]);
      if (sig === rec.sig) continue;
      rec.sig = sig;

      const prevStates = rec.prevSteps;
      rec.prevSteps = (c.steps || []).map((s) => s.state);

      el.textContent = '';
      const top = document.createElement('div');
      top.className = 'c-top';
      const auth = document.createElement('div');
      auth.className = 'c-author';
      const dot = document.createElement('span');
      dot.className = 'c-dot';
      const nm = document.createElement('span');
      nm.textContent = c.agentName || 'Agent';
      auth.append(dot, nm);
      const kind = document.createElement('span');
      kind.className = 'c-kind';
      kind.textContent = `${c.kind} · ${ago(c.updatedAt || c.createdAt)}`;
      top.append(auth, kind);

      el.append(top);
      if (nowThought) {
        const nw = document.createElement('div');
        nw.className = 'c-now';
        nw.textContent = '→ ' + nowThought;
        el.append(nw);
      }

      const title = document.createElement('div');
      title.className = 'c-title';
      title.textContent = c.title;
      el.append(title);

      if (c.body) {
        const body = document.createElement('div');
        body.className = 'c-body';
        body.textContent = c.body;
        el.append(body);
      }
      if (c.steps && c.steps.length) {
        const stWrap = document.createElement('div');
        stWrap.className = 'c-steps';
        c.steps.forEach((s, idx) => {
          const row = document.createElement('div');
          const justDone = prevStates[idx] === 'active' && s.state === 'done';
          row.className = 'c-step ' + (s.state || 'pending') + (justDone ? ' flash' : '');
          const ico = document.createElement('span');
          ico.className = 'c-step-ico';
          ico.textContent = s.state === 'done' ? '✓' : s.state === 'warn' ? '!' : '';
          const txt = document.createElement('span');
          txt.textContent = s.text;
          row.append(ico, txt);
          stWrap.append(row);
        });
        el.append(stWrap);
      }
      if (lastReply) {
        const rel = document.createElement('div');
        rel.className = 'c-relay';
        rel.style.setProperty('--relay-c', lastReply.color || 'var(--ink2)');
        const b = document.createElement('b');
        b.textContent = `from ${lastReply.agentName}`;
        rel.append(b, document.createTextNode(lastReply.text));
        el.append(rel);
      }
      if (c.trace) {
        const tr = document.createElement('div');
        tr.className = 'c-trace';
        tr.title = c.trace;
        tr.textContent = c.trace;
        el.append(tr);
      }
      if (c.url || (c.replies && c.replies.length)) {
        const foot = document.createElement('div');
        foot.className = 'c-foot';
        if (c.url) {
          const link = document.createElement('a');
          link.className = 'c-url';
          link.href = '#';
          link.textContent = c.url.replace(/^https?:\/\/(www\.)?/, '');
          link.onclick = (ev) => { ev.stopPropagation(); ev.preventDefault(); post('/api/open', { url: c.url }); };
          foot.append(link);
        } else {
          foot.append(document.createElement('span'));
        }
        if (c.replies && c.replies.length) {
          const rep = document.createElement('span');
          rep.className = 'c-rep';
          rep.textContent = `${c.replies.length} ${c.replies.length === 1 ? 'relay' : 'relays'}`;
          foot.append(rep);
        }
        el.append(foot);
      }
    }
  }

  function syncCursors() {
    const alive = new Set(state.agents.map((a) => a.id));
    for (const [id, v] of cursorVisual.entries()) {
      if (!alive.has(id)) {
        v.el.remove();
        cursorVisual.delete(id);
      }
    }
    for (const a of state.agents) {
      let v = cursorVisual.get(a.id);
      if (!v) {
        const el = document.createElement('div');
        el.className = 'acursor';
        el.innerHTML = `<svg viewBox="0 0 20 20"><path d="M3 2l13 7-5.8 1.8L8.4 16.6z" fill="${a.color}" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg><div class="acursor-tag"></div>`;
        cursorsEl.append(el);
        v = { x: a.x, y: a.y, el };
        cursorVisual.set(a.id, v);
      }
      const tag = v.el.querySelector('.acursor-tag');
      tag.textContent = '';
      const dot = document.createElement('span');
      dot.className = 'acursor-dot';
      dot.style.background = a.color;
      tag.append(dot, document.createTextNode(a.name));
      if (a.role) {
        const rl = document.createElement('span');
        rl.className = 'acursor-role';
        rl.textContent = a.role;
        tag.append(rl);
      }
    }
  }

  function selectCard(id) {
    selectedId = id;
    renderCards();
    renderInspector();
  }

  function renderInspector() {
    const c = state.cards.find((x) => x.id === selectedId);
    if (!c) {
      inspector.hidden = true;
      return;
    }
    inspector.hidden = false;
    $('#ins-kind').textContent = c.kind;
    $('#ins-title').textContent = c.title;
    $('#ins-meta').textContent = `Pinned by ${c.agentName} · ${ago(c.createdAt)}`;
    $('#ins-text').textContent = c.body || '(No additional details)';
    const urlEl = $('#ins-url');
    if (c.url) {
      urlEl.hidden = false;
      urlEl.textContent = c.url;
      urlEl.onclick = (e) => { e.preventDefault(); post('/api/open', { url: c.url }); };
    } else {
      urlEl.hidden = true;
    }
    const reps = $('#ins-replies');
    reps.textContent = '';
    if (!c.replies || !c.replies.length) {
      const p = document.createElement('div');
      p.className = 'ins-meta';
      p.textContent = 'No replies yet. Agents can reply via board_reply.';
      reps.append(p);
    } else {
      for (const r of c.replies) {
        const item = document.createElement('div');
        item.className = 'rep-item';
        const head = document.createElement('div');
        head.className = 'rep-head';
        const dot = document.createElement('span');
        dot.className = 'c-dot';
        dot.style.background = r.color;
        const tm = document.createElement('time');
        tm.textContent = ago(r.at);
        head.append(dot, document.createTextNode(r.agentName), tm);
        const txt = document.createElement('div');
        txt.className = 'rep-txt';
        txt.textContent = r.text;
        item.append(head, txt);
        reps.append(item);
      }
    }
  }

  function openComposer(pt) {
    composerPos = pt || screenToWorld(viewport.clientWidth / 2 - 140, viewport.clientHeight / 2 - 80);
    composer.hidden = false;
    $('#comp-title').value = '';
    $('#comp-body').value = '';
    setTimeout(() => $('#comp-title').focus(), 20);
  }

  // HUD bindings
  $('#btn-note').onclick = () => openComposer();
  $('#btn-first-note').onclick = () => openComposer();
  $('#btn-fit').onclick = fitAll;
  $('#z-in').onclick = () => zoomAt(1.2, viewport.clientWidth / 2, viewport.clientHeight / 2);
  $('#z-out').onclick = () => zoomAt(0.83, viewport.clientWidth / 2, viewport.clientHeight / 2);
  $('#ins-close').onclick = () => selectCard(null);
  $('#ins-del').onclick = () => {
    if (!selectedId) return;
    post('/api/delete', { id: selectedId });
    selectCard(null);
  };
  $('#ins-form').onsubmit = async (e) => {
    e.preventDefault();
    const inp = $('#ins-input');
    const text = inp.value.trim();
    if (!text || !selectedId) return;
    inp.value = '';
    await post('/api/reply', { cardId: selectedId, agent: 'You', color: '#161618', text });
  };
  $('#comp-cancel').onclick = () => (composer.hidden = true);
  $('#comp-form').onsubmit = async (e) => {
    e.preventDefault();
    const title = $('#comp-title').value.trim();
    const body = $('#comp-body').value.trim();
    const kind = $('#comp-kind').value;
    if (!title) return;
    composer.hidden = true;
    await post('/api/pin', { agent: 'You', color: '#161618', kind, title, body, x: composerPos.x, y: composerPos.y });
  };
  $('#btn-clear').onclick = async (e) => {
    const b = e.currentTarget;
    if (Date.now() - clearConfirm < 3000) {
      clearConfirm = 0;
      b.textContent = 'Clear';
      selectedId = null;
      await post('/api/clear');
    } else {
      clearConfirm = Date.now();
      b.textContent = 'Confirm clear?';
      setTimeout(() => { if (Date.now() - clearConfirm >= 2900) b.textContent = 'Clear'; }, 3100);
    }
  };

  // Real end-to-end 3-agent test exercising the exact same board APIs that MCP uses
  $('#btn-sim').onclick = async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    await post('/api/cursor', { agent: 'Researcher-1', role: 'Web Scout', color: '#2563eb', x: 140, y: 120, status: 'browsing', thought: 'Scanning parallel agent UI patterns…' });
    await post('/api/cursor', { agent: 'Verifier-2', role: 'Systems', color: '#059669', x: 520, y: 140, status: 'thinking', thought: 'Checking MCP tool latency…' });
    await post('/api/cursor', { agent: 'Synth-3', role: 'Design', color: '#d97706', x: 340, y: 360, status: 'thinking', thought: 'Waiting on findings to cluster…' });
    await sleep(450);
    const c1 = await post('/api/pin', {
      agent: 'Researcher-1', role: 'Web Scout', color: '#2563eb', kind: 'finding',
      title: 'Spatial canvas beats 10 vertical chat logs',
      body: 'Users lose track of which subagent is doing what once >3 agents run in parallel. Named cursors + pinned cards restore instant spatial awareness.',
      x: 110, y: 120, thought: 'Pinned core thesis',
    });
    await sleep(650);
    const c2 = await post('/api/pin', {
      agent: 'Verifier-2', role: 'Systems', color: '#059669', kind: 'hypothesis',
      title: 'SSE push over kani-board:// gives <5ms cursor updates',
      body: 'Every MCP board_cursor / board_pin call broadcasts straight to open board tabs with zero polling and full persistence in board.json.',
      parentId: c1.card && c1.card.id, edgeLabel: 'enabled by',
      x: 480, y: 120, thought: 'Verified linearizable SSE broadcast',
    });
    await sleep(650);
    if (c1.card && c2.card) {
      await post('/api/reply', { cardId: c1.card.id, agent: 'Verifier-2', color: '#059669', text: 'Confirmed — MCP tools board_read + board_reply let us react to each other in real time.' });
      await sleep(550);
      const c3 = await post('/api/pin', {
        agent: 'Synth-3', role: 'Design', color: '#d97706', kind: 'question',
        title: 'Next step: tile kani://board beside live X / GitHub tabs',
        body: 'Agents browse real sites in Kani tabs and drop findings straight onto the tiled board while you watch and steer.',
        parentId: c2.card.id, edgeLabel: 'next step',
        x: 295, y: 345, thought: 'Ready for real MCP agents',
      });
      if (c3.card) await post('/api/connect', { from: c1.card.id, to: c3.card.id, label: 'unlocks', agent: 'Synth-3' });
    }
    fitAll();
  };

  window.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea, select')) return;
    if (e.key === '0') fitAll();
    if (e.key === 'Escape') { composer.hidden = true; selectCard(null); }
  });

  // 60fps animation loop for smooth cursor glide + camera easing
  function tick() {
    if (targetCam) {
      cam.x += (targetCam.x - cam.x) * 0.16;
      cam.y += (targetCam.y - cam.y) * 0.16;
      cam.s += (targetCam.s - cam.s) * 0.16;
      if (Math.abs(targetCam.x - cam.x) < 0.5 && Math.abs(targetCam.y - cam.y) < 0.5 && Math.abs(targetCam.s - cam.s) < 0.002) {
        cam = { ...targetCam };
        targetCam = null;
      }
      applyCamera();
    }
    for (const a of state.agents) {
      const v = cursorVisual.get(a.id);
      if (!v) continue;
      v.x += (a.x - v.x) * 0.18;
      v.y += (a.y - v.y) * 0.18;
      v.el.style.transform = `translate3d(${v.x}px, ${v.y}px, 0)`;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  function applyState(next) {
    if (!next) return;
    if (next.look) applyLook(next.look);
    state = { rev: next.rev || 0, agents: next.agents || [], cards: next.cards || [], edges: next.edges || [] };
    renderPresence();
    if (!draggingCard) renderCards();
    renderEdges();
    syncCursors();
    if (selectedId) renderInspector();
  }

  // Live SSE stream from Kani's board.js
  function connectStream() {
    const es = new EventSource('/api/stream');
    es.onmessage = (ev) => {
      try { applyState(JSON.parse(ev.data)); } catch {}
    };
    es.onerror = () => {
      es.close();
      setTimeout(connectStream, 1500);
    };
  }

  applyCamera();
  fetch('/api/state').then((r) => r.json()).then(applyState).catch(() => {});
  // Wait for window load so Chromium's did-finish-load fires cleanly before opening the persistent SSE stream.
  if (document.readyState === 'complete') setTimeout(connectStream, 80);
  else window.addEventListener('load', () => setTimeout(connectStream, 80), { once: true });
})();
