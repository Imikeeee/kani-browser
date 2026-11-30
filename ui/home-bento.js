// Kani Home v3 — Glass Studio. One search + AI bar in the middle (the real Kani bar is laid over the slot here),
// Localhost down the left, Mail and AI down the right, a frosted dock of pinned sites along the bottom.

(function () {
  const DOCK = [
    { name: 'X', url: 'https://x.com' },
    { name: 'GitHub', url: 'https://github.com' },
    { name: 'Cloudflare', url: 'https://dash.cloudflare.com' },
    { name: 'Vercel', url: 'https://vercel.com' },
    { name: 'fal.ai', url: 'https://fal.ai' },
    { name: 'PrettierWeb', url: 'https://prettierweb.com/' },
    { name: 'YouTube', url: 'https://www.youtube.com' },
    { name: 'The Grid', url: 'http://localhost:4200' },
  ];
  const DOCK_KEY = 'kani_dock_v1';
  // One listener for the whole page: a click anywhere outside the model list shuts it.
  let pickOut = () => {};
  document.addEventListener('pointerdown', (e) => pickOut(e), true);
  // Shown until T3's own model list arrives (chat:opts); ids are swapped for T3's when it does.
  // Each one is an account and a model: { acct, acctName, claude, id, name }. Same model on two accounts = two rows.
  const MODELS = [
    { id: 'claude-opus-5-5', name: 'Opus 5.5' },
    { id: 'claude-fable-5-2', name: 'Fable 5.2' },
    { id: 'claude-sonnet-5-5', name: 'Sonnet 5.5' },
  ];
  const keyOf = (m) => (m.acct || '') + '|' + m.id;
  // Which rails are folded to an edge pill, and whether the slow light drifts behind home.
  const RAILS_KEY = 'kani_rails_v1';
  const FLOW_KEY = 'kani_home_flow';
  const railsGet = () => {
    try { const v = JSON.parse(localStorage.getItem(RAILS_KEY) || '{}'); return { left: !!v.left, right: !!v.right }; } catch { return { left: false, right: false }; }
  };
  const railsSet = (v) => { try { localStorage.setItem(RAILS_KEY, JSON.stringify(v)); } catch {} };
  const flowGet = () => { try { return localStorage.getItem(FLOW_KEY) !== '0'; } catch { return true; } };
  const flowSet = (on) => { try { localStorage.setItem(FLOW_KEY, on ? '1' : '0'); } catch {} };
  // What the Localhost and Mail rails showed last time, so a new tab draws them at once and refreshes after paint.
  const LOCAL_CACHE = 'kani_home_local_v1';
  const MAIL_CACHE = 'kani_home_mail_v1';
  const cacheGet = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const cacheSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  // Runs fn after the next frame is painted (rAF, then a task), so slow IPC never sits in front of the first frame.
  const afterPaint = (fn) => requestAnimationFrame(() => setTimeout(fn, 0));

  const hostOf = (url) => {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
  };
  const fixUrl = (s) => {
    s = String(s || '').trim();
    if (!s) return '';
    if (!/^[a-z][\w+.-]*:/i.test(s)) s = (/^localhost|^127\.|^\d+\.\d+\.\d+\.\d+/.test(s) ? 'http://' : 'https://') + s;
    try { return new URL(s).href; } catch { return ''; }
  };

  // The dock lives in localStorage (kani_dock_v1). The first time, it starts from the old settings dock if there was one.
  let seed = null;
  const dockGet = () => {
    try {
      const v = JSON.parse(localStorage.getItem(DOCK_KEY) || 'null');
      if (Array.isArray(v)) return v.filter((x) => x && x.url);
    } catch {}
    return (Array.isArray(seed) && seed.length ? seed : DOCK).map((x) => ({ name: x.name, url: x.url }));
  };
  const dockSet = (list) => {
    try { localStorage.setItem(DOCK_KEY, JSON.stringify(list.map((x) => ({ name: x.name, url: x.url })))); } catch {}
  };

  function create(o) {
    const { h, api, leaveTo, tasksAll, working, onOpenMail, onOpenHub, onOpenTasks, onAsk, onSearch, modelList, modelNow, date } = o;
    const folded = railsGet();
    if (Array.isArray(o.seedDock)) seed = o.seedDock;

    const pill = (on, text) => h('span', { class: 'gs-pill' + (on ? ' on' : '') }, h('i'), text);
    const empty = (t) => h('div', { class: 'gs-empty' }, t);
    const railHead = (title, ...right) => h('div', { class: 'gs-head' }, h('span', { class: 'gs-title' }, title), ...right);
    // Fold a rail to a slim pill on its edge, and back. Remembered in kani_rails_v1.
    let wrap = null;
    // The stage's own width picks the layout (a panel docked beside home narrows the stage, not the window, so a media
    // query never saw it): mid, the rails go under the bar, from 1100px down; slim, one column, from 760px. Under
    // 980px the Mail · AI rail folds to its edge button by itself so the search field keeps its room; opened there,
    // it stays open until home is wide again.
    const NARROW = 980;
    let peek = false;
    let align = () => {}; // lays the real bar over the slot (set below, once the slot exists)
    // A change of layout moves the slot without resizing it, and the columns glide for a moment: the bar follows the
    // slot frame by frame until it rests (the size observer alone left the bar where the slot had been).
    const settle = () => {
      let n = 0;
      const step = () => (align(), ++n < 26 && wrap && wrap.isConnected && requestAnimationFrame(step));
      requestAnimationFrame(step);
    };
    const size = () => {
      const w = wrap ? wrap.clientWidth : 0;
      if (!w) return;
      const narrow = w < NARROW;
      if (!narrow) peek = false;
      const was = wrap.className;
      wrap.classList.toggle('mid', w <= 1100);
      wrap.classList.toggle('slim', w <= 760);
      wrap.classList.toggle('fold-right', folded.right || (narrow && !peek));
      if (wrap.className !== was) settle();
    };
    const fold = (side, v) => {
      const w = wrap ? wrap.clientWidth : 0;
      if (side === 'right' && w && w < NARROW) {
        // narrow: this only shows or hides it for now; opening one he had folded himself unfolds it for good
        peek = !v;
        if (!v && folded.right) (folded.right = false), railsSet(folded);
        return size();
      }
      folded[side] = v;
      railsSet(folded);
      if (wrap) wrap.classList.toggle('fold-' + side, v), settle();
    };
    const foldBtn = (side) => h('button', { class: 'gs-fold', title: 'Fold to the edge', onclick: () => fold(side, true) }, side === 'left' ? '‹' : '›');
    const edgePill = (side, label) => h('button', { class: 'gs-edge', title: 'Open ' + label, onclick: () => fold(side, false) }, h('span', null, label));

    /* ---------- centre: search + AI dispatch ---------- */
    let models = MODELS.slice();
    const start = (modelNow && modelNow()) || {};
    // the pick is an account + model; before T3's list arrives only the model is known
    let model = start.model ? keyOf({ acct: start.acct, id: start.model }) : keyOf(models[0]);
    const cur = () => models.find((m) => keyOf(m) === model) || models.find((m) => model.endsWith('|' + m.id)) || models[0];
    const many = () => new Set(models.map((m) => m.acct || '')).size > 1;
    const modelName = () => (many() && cur().acctName ? cur().acctName + ' · ' : '') + cur().name;
    const pickEl = h('div', { class: 'gs-models', hidden: '' });
    const pickBtn = h('button', { class: 'gs-model', title: 'Which model the AI runs on', onclick: (e) => (e.stopPropagation(), togglePick()) });
    const drawModel = () => {
      pickBtn.replaceChildren(h('span', null, modelName()), h('b', null, '▾'));
      const on = keyOf(cur());
      const rows = [];
      let last = null;
      for (const m of models) {
        // one heading per account (KS, SK, Antigravity…), its models under it
        if (many() && m.acct !== last) rows.push(h('div', { class: 'gs-mhead' }, h('span', null, m.acctName || m.acct || 'Account'), m.claude === false ? h('i', null, 'tasks') : null));
        last = m.acct;
        rows.push(h('button', { class: keyOf(m) === on ? 'on' : '', title: m.claude === false ? 'Runs tasks in AI tabs. Ask AI on this page stays on Claude.' : '', onclick: (e) => (e.stopPropagation(), (model = keyOf(m)), drawModel(), togglePick(false)) }, m.name));
      }
      pickEl.replaceChildren(...rows);
    };
    const togglePick = (show = pickEl.hidden) => {
      pickEl.hidden = !show;
      pickBtn.classList.toggle('open', show);
    };
    pickOut = (e) => !pickEl.hidden && !pickEl.contains(e.target) && !pickBtn.contains(e.target) && togglePick(false);
    drawModel();
    if (modelList)
      Promise.resolve(modelList()).then((list) => {
        if (!Array.isArray(list) || !list.length) return;
        models = list;
        model = keyOf(cur());
        drawModel();
      }).catch(() => {});

    const ask = (mode) => onAsk && onAsk(mode, { acct: cur().acct, model: cur().id });
    const aiEl = h(
      'div',
      { class: 'gs-ai' },
      h('button', { class: 'gs-ask', title: 'Ask the AI what is typed (Alt+Enter). Opens the AI sidebar, Ctrl+E', onclick: () => ask('ask') }, h('i', null, '✦'), 'Ask AI'),
      h('button', { class: 'gs-run', title: 'Give it as a task: the AI works in tabs of its own while you watch', onclick: () => ask('task') }, 'Run in AI tab'),
      h('div', { class: 'gs-pickwrap' }, pickBtn, pickEl),
    );
    // The real Kani bar is drawn over this slot (same suggestions, same Enter). With no bar open, it opens one.
    const slot = h('button', { class: 'gs-slot', onclick: () => onSearch && onSearch() }, 'Search, type an address, or > for every command');
    const center = h(
      'div',
      { class: 'gs-center' },
      date ? h('div', { class: 'gs-date' }, date) : null,
      h('div', { class: 'gs-dispatch' }, slot, aiEl),
      h('div', { class: 'gs-keys' }, h('span', null, 'Enter opens'), h('span', null, 'Alt+Enter asks AI'), h('span', null, 'Ctrl+E AI sidebar'), h('span', null, 'Ctrl+M Mail')),
    );

    /* ---------- left rail: localhost ---------- */
    const localBody = h('div', { class: 'gs-list' }, empty('Checking localhost…'));
    const localCount = h('span', { class: 'gs-count' });
    let managing = false;
    // The last list seen, kept so a new tab draws it in its first frame; the live check replaces it after paint.
    let localCache = cacheGet(LOCAL_CACHE);
    const loadHidden = () => {
      try { return new Set(JSON.parse(localStorage.getItem('kani-local-hidden') || '[]')); } catch { return new Set(); }
    };
    const hiddenLocal = loadHidden();
    const saveHidden = () => {
      try { localStorage.setItem('kani-local-hidden', JSON.stringify([...hiddenLocal])); } catch {}
    };
    const manageBtn = h('button', { class: 'gs-act', onclick: () => ((managing = !managing), (manageBtn.textContent = managing ? 'Done' : 'Manage'), renderLocal()) }, 'Manage');
    const power = async (s, btn) => {
      btn.disabled = true;
      btn.textContent = s.on ? 'Stopping…' : 'Starting…';
      await api.invoke('local:servers', { do: s.on ? 'stop' : 'start', id: s.id }).catch(() => {});
      setTimeout(refreshLocal, s.on ? 600 : 1800);
    };
    const renderLocal = () => {
      const all = localCache || [];
      localCount.textContent = all.filter((s) => s.on && !hiddenLocal.has(s.id)).length ? all.filter((s) => s.on && !hiddenLocal.has(s.id)).length + ' live' : '';
      if (!all.length) return localBody.replaceChildren(empty('No local projects found. Start a dev server and it shows here.'));
      if (managing)
        return localBody.replaceChildren(
          ...all.map((s) => {
            const vis = !hiddenLocal.has(s.id);
            return h(
              'button',
              { class: 'gs-row' + (vis ? '' : ' off'), onclick: () => (vis ? hiddenLocal.add(s.id) : hiddenLocal.delete(s.id), saveHidden(), renderLocal()) },
              h('span', { class: 'gs-name' }, (vis ? '✓ ' : '○ ') + s.name),
              h('span', { class: 'gs-meta' }, ':' + s.port),
            );
          }),
        );
      const shown = all.filter((s) => !hiddenLocal.has(s.id)).sort((a, b) => b.on - a.on);
      if (!shown.length) return localBody.replaceChildren(empty('All hidden. Click Manage to show them.'));
      localBody.replaceChildren(
        ...shown.map((s) => {
          const btn = h('button', { class: 'gs-pwr' + (s.on ? ' on' : ''), title: s.on ? 'Stop this server' : 'Start this server', onclick: (e) => (e.stopPropagation(), power(s, e.currentTarget)) }, s.on ? 'Stop' : 'Start');
          return h(
            'div',
            { class: 'gs-row gs-srv' + (s.on ? ' on' : ''), title: s.url, tabindex: '0', onclick: (e) => leaveTo(s.url, e), onkeydown: (e) => e.key === 'Enter' && leaveTo(s.url, e) },
            h('div', { class: 'gs-srv-l' }, h('span', { class: 'gs-name' }, s.name), pill(s.on, s.on ? ':' + s.port + ' Live' : 'Stopped')),
            btn,
          );
        }),
      );
    };
    const refreshLocal = () =>
      api
        .invoke('local:servers')
        .then((res) => ((localCache = Array.isArray(res) ? res : []), cacheSet(LOCAL_CACHE, localCache), renderLocal()))
        .catch(() => localCache || localBody.replaceChildren(empty('Could not check localhost')));
    if (localCache) renderLocal();
    afterPaint(refreshLocal);
    const left = h('aside', { class: 'gs-rail gs-left' }, edgePill('left', 'Localhost'), railHead('Localhost', localCount, manageBtn, foldBtn('left')), localBody);

    /* ---------- right rail: mail + AI ---------- */
    const mailBody = h('div', { class: 'gs-list' }, empty('Loading mail…'));
    const mailCount = h('span', { class: 'gs-count' });
    const openMail = () => onOpenMail && onOpenMail();
    const renderMail = (accts, msgs) => {
      if (!accts.length) return mailBody.replaceChildren(h('button', { class: 'gs-row', onclick: openMail }, h('span', { class: 'gs-name' }, 'Connect Gmail in Mail'), h('span', { class: 'gs-meta' }, 'Ctrl+M')));
      const unreadAll = msgs.filter((m) => !m.seen).length;
      mailCount.textContent = unreadAll ? unreadAll + ' unread' : '';
      mailBody.replaceChildren(
        ...accts.slice(0, 3).map((a) => {
          const mine = msgs.filter((m) => m.acct === a.id);
          const unread = mine.filter((m) => !m.seen).length;
          const recent = (mine.some((m) => !m.seen) ? mine.filter((m) => !m.seen) : mine).slice(0, 3);
          return h(
            'div',
            { class: 'gs-acct' },
            h('button', { class: 'gs-acct-top', onclick: openMail }, h('span', null, h('i', { class: 'gs-dot', style: a.color ? `background:${a.color}` : null }), a.label || a.name || a.email || 'Mail'), unread ? h('span', { class: 'gs-cnt' }, String(unread)) : h('span', { class: 'gs-meta' }, 'all read')),
            ...(recent.length
              ? recent.map((m) => h('button', { class: 'gs-msg' + (m.seen ? '' : ' new'), title: m.subject || '', onclick: openMail }, h('b', null, (m.from || '').split('<')[0].replace(/"/g, '').trim() || 'Mail'), h('span', null, m.subject || '(no subject)')))
              : [empty('All caught up')]),
          );
        }),
      );
    };
    // Mail draws from the last copy in the first frame (only what the rail shows: three accounts, a few messages each),
    // then asks main after paint.
    const mailSeen = cacheGet(MAIL_CACHE);
    if (mailSeen && Array.isArray(mailSeen.accts)) renderMail(mailSeen.accts, mailSeen.msgs || []);
    afterPaint(() =>
      Promise.all([api.invoke('mail', { do: 'accounts' }).catch(() => []), api.invoke('mail', { do: 'inbox', cached: true }).catch(() => null)])
      .then(([accts, res]) => {
        accts = Array.isArray(accts) ? accts : [];
        const msgs = (res && res.messages) || [];
        const keep = accts.slice(0, 3);
        cacheSet(MAIL_CACHE, {
          accts: keep.map((a) => ({ id: a.id, color: a.color, label: a.label, name: a.name, email: a.email })),
          msgs: msgs.filter((m) => keep.some((a) => a.id === m.acct)).slice(0, 60).map((m) => ({ acct: m.acct, seen: m.seen, from: m.from, subject: m.subject })),
        });
        renderMail(accts, msgs);
      })
      .catch(() => mailSeen || mailBody.replaceChildren(h('button', { class: 'gs-row', onclick: openMail }, h('span', { class: 'gs-name' }, 'Open Mail'), h('span', { class: 'gs-meta' }, 'Ctrl+M')))),
    );

    const tasks = (tasksAll ? tasksAll() : []).slice(0, 4);
    const live = tasks.filter((t) => working && working(t)).length;
    const aiBody = h(
      'div',
      { class: 'gs-list' },
      ...(tasks.length
        ? tasks.map((t) => {
            const on = working && working(t);
            return h('button', { class: 'gs-row', onclick: () => (onOpenTasks || onOpenHub)() }, h('span', { class: 'gs-name' }, t.title || t.text || 'AI task'), pill(on, on ? 'Working' : t.end === 'stopped' ? 'Stopped' : 'Done'));
          })
        : [empty('No AI tasks yet. Type above and press Run in AI tab.')]),
    );
    const right = h(
      'aside',
      { class: 'gs-rail gs-right' },
      edgePill('right', 'Mail · AI'),
      h('section', { class: 'gs-sec gs-mail' }, railHead('Mail', mailCount, h('button', { class: 'gs-act', onclick: openMail }, 'Open · Ctrl+M'), foldBtn('right')), mailBody),
      h('section', { class: 'gs-sec' }, railHead('Active AI', live ? h('span', { class: 'gs-count live' }, live + ' working') : null), aiBody, h('button', { class: 'gs-dash', onclick: () => onOpenHub && onOpenHub() }, h('span', null, '✦ AI Dashboard'), h('span', { class: 'gs-meta' }, 'Ctrl+E'))),
    );

    /* ---------- bottom: the dock ---------- */
    const dockEl = h('div', { class: 'gs-dock' });
    let undo = null; // the last one taken off, with where it was
    let undoT = 0;
    let adding = false;
    const remove = (i) => {
      const list = dockGet();
      undo = { item: list[i], at: i };
      list.splice(i, 1);
      dockSet(list);
      clearTimeout(undoT);
      undoT = setTimeout(() => ((undo = null), drawDock()), 5000);
      drawDock();
    };
    const icon = (item) => {
      const box = h('span', { class: 'gs-ico' });
      const host = hostOf(item.url);
      const letter = h('b', null, (item.name || host || '?').trim().charAt(0).toUpperCase());
      if (host && !/^(localhost|127\.)/.test(host)) box.append(h('img', { src: `https://www.google.com/s2/favicons?domain=${host}&sz=64`, alt: '', draggable: 'false', onerror: () => box.replaceChildren(letter) }));
      else box.append(letter);
      return box;
    };
    const addForm = () => {
      const url = h('input', { placeholder: 'Address', spellcheck: 'false' });
      const name = h('input', { placeholder: 'Name', spellcheck: 'false' });
      const done = () => ((adding = false), drawDock());
      const save = () => {
        const u = fixUrl(url.value);
        if (!u) return url.focus();
        const list = dockGet();
        list.push({ name: name.value.trim() || hostOf(u).split('.')[0] || 'Site', url: u });
        dockSet(list);
        done();
      };
      const keys = (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') save();
        else if (e.key === 'Escape') done();
      };
      url.onkeydown = name.onkeydown = keys;
      setTimeout(() => url.focus(), 0);
      return h('div', { class: 'gs-addform' }, url, name, h('button', { class: 'gs-act', onclick: save }, 'Add'), h('button', { class: 'gs-act', title: 'Cancel (Esc)', onclick: done }, '×'));
    };
    const drawDock = () => {
      const list = dockGet();
      const apps = list.map((item, i) =>
        h(
          'div',
          { class: 'gs-app', title: item.url + '\nClick opens · Shift+click beside · right-click removes', tabindex: '0', onclick: (e) => !e.target.closest('.gs-x') && leaveTo(item.url, e), onkeydown: (e) => (e.key === 'Enter' ? leaveTo(item.url, e) : e.key === 'Delete' && remove(i)), oncontextmenu: (e) => (e.preventDefault(), e.stopPropagation(), remove(i)) },
          icon(item),
          h('span', { class: 'gs-lbl' }, item.name || hostOf(item.url)),
          h('button', { class: 'gs-x', title: 'Remove from the dock', onclick: (e) => (e.stopPropagation(), remove(i)) }, '×'),
        ),
      );
      const tail = adding
        ? addForm()
        : h('button', { class: 'gs-add', title: 'Add a site to the dock', onclick: () => ((adding = true), drawDock()) }, '+');
      const undoBtn = undo
        ? h('button', { class: 'gs-undo', onclick: () => {
            const l = dockGet();
            l.splice(Math.min(undo.at, l.length), 0, undo.item);
            dockSet(l);
            undo = null;
            clearTimeout(undoT);
            drawDock();
          } }, 'Removed ' + (undo.item.name || 'site') + ' · Undo')
        : null;
      dockEl.replaceChildren(...(apps.length ? apps : [h('span', { class: 'gs-empty' }, 'Pin a site with +')]), h('span', { class: 'gs-sep' }), tail, ...(undoBtn ? [undoBtn] : []));
    };
    drawDock();

    const aura = h('div', { class: 'gs-aura', 'aria-hidden': 'true' }, h('i'), h('i'));
    const flowBtn = h('button', { class: 'gs-flow', title: 'Slow light behind home, on or off' }, 'Flow');
    const drawFlow = (on) => (wrap.classList.toggle('flow', on), flowBtn.classList.toggle('on', on));
    flowBtn.onclick = () => {
      const on = !wrap.classList.contains('flow');
      flowSet(on);
      drawFlow(on);
    };
    // still: the first layout is set at once, nothing glides into place on a new tab
    wrap = h('div', { class: 'gs still' + (folded.left ? ' fold-left' : '') + (folded.right ? ' fold-right' : '') }, aura, left, center, right, h('div', { class: 'gs-dockrow' }, dockEl), flowBtn);
    drawFlow(flowGet());

    // Lay the real bar over the slot: its top, left and width follow the slot (resizes, scrolling, rails folding).
    align = () => {
      const bar = document.getElementById('bar');
      if (!bar || !slot.isConnected) return;
      const base = (bar.offsetParent || document.body).getBoundingClientRect();
      const r = slot.getBoundingClientRect();
      if (!r.width) return;
      const st = document.body.style;
      st.setProperty('--gs-top', Math.round(r.top - base.top) + 'px');
      st.setProperty('--gs-left', Math.round(r.left - base.left) + 'px');
      st.setProperty('--gs-w', Math.round(r.width) + 'px');
    };
    let first = true;
    const ro = new ResizeObserver(() => {
      size();
      align();
      if (first && wrap.clientWidth) (first = false), requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.remove('still')));
    });
    ro.observe(slot);
    ro.observe(wrap);
    wrap.addEventListener('scroll', align, { passive: true });
    requestAnimationFrame(align);
    const stop = new MutationObserver(() => {
      if (wrap.isConnected) return;
      ro.disconnect();
      stop.disconnect();
    });
    requestAnimationFrame(() => wrap.parentNode && stop.observe(wrap.parentNode, { childList: true }));

    return wrap;
  }

  window.KaniHomeBento = { create, DEFAULT_DOCK: DOCK, dockGet, dockSet, MODELS };
})();
