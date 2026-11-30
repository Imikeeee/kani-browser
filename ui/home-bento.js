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
  // The dock's + picker, while it is open: a press outside shuts it, and so does Esc, caught before Kani's own Esc
  // (which would close the new tab under it).
  let addOut = () => {};
  let addEsc = () => {};
  document.addEventListener('pointerdown', (e) => addOut(e), true);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && addEsc(e), true);
  // What the picker listed last time, so it opens full and refreshes after; and the list it was left on.
  const addSeen = { marks: null, history: null };
  let addTab = 'marks';
  const ADD_TABS = [['marks', 'Bookmarks'], ['history', 'History'], ['tabs', 'Open tabs'], ['custom', 'Custom']];
  const ADD_EMPTY = { marks: 'No bookmarks yet. Ctrl+D on a page saves one.', history: 'Nothing visited yet.', tabs: 'No pages open in other tabs.' };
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
    // name:port (localhost:4200) is a place and a port, not a scheme
    if (!/^[a-z][\w+.-]*:(?!\d)/i.test(s)) s =(/^localhost|^127\.|^\d+\.\d+\.\d+\.\d+/.test(s) ? 'http://' : 'https://') + s;
    try { return new URL(s).href; } catch { return ''; }
  };
  // Typed text that is an address by itself (a scheme, localhost, an IP, or name.tld with no spaces), made whole; else ''.
  const urlLike = (s) => {
    s = String(s || '').trim();
    if (!s || /\s/.test(s)) return '';
    return /^[a-z][\w+.-]*:\/\/\S/i.test(s) || /^(localhost|\d+\.\d+\.\d+\.\d+)(:\d+)?(\/|$)/i.test(s) || /^[^/:]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(s) ? fixUrl(s) : '';
  };
  // Two addresses are the same pin with or without the last slash.
  const norm = (u) => (fixUrl(u) || String(u || '')).replace(/\/+$/, '');
  const same = (a, b) => norm(a) === norm(b);
  // An address as he would say it: no http://, no last slash.
  const bare = (u) => String(u || '').replace(/^https?:\/\//i, '').replace(/\/$/, '');
  // A short name for a tile: the site's own word (dash.cloudflare.com: Cloudflare, x.com: X).
  const siteName = (url) => {
    const host = hostOf(url);
    if (/^[\d.]+$/.test(host)) return host;
    const p = host.split('.');
    const w =(p.length > 2 && p[p.length - 2].length > 3 ? p[p.length - 2] : p[0]) || 'Site';
    return w.charAt(0).toUpperCase() + w.slice(1);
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
    // Click opens here (Shift: beside). Ctrl+click and middle click open the site in a tab behind this one.
    // Nothing on a tile removes it by a slip of the hand: right-click has Remove, and a removed tile can be put back.
    const openBg = o.openBg || ((url) => url && api.send('nav:go', { text: url, newTab: true, bg: true }));
    const dockEl = h('div', { class: 'gs-dock' });
    const dockRow = h('div', { class: 'gs-dockrow' }, dockEl);
    addOut = addEsc = () => {}; // a picker left open on a home that was redrawn is gone with it
    let undo = null; // the last one taken off, with where it was
    let undoT = 0;
    let fresh = ''; // the address just pinned: its tile pops in once
    let adder = null; // the + picker, while it is open
    const remove = (item) => {
      const list = dockGet();
      const i = list.findIndex((x) => x.url === item.url && x.name === item.name);
      if (i < 0) return;
      undo = { item: list[i], at: i };
      list.splice(i, 1);
      dockSet(list);
      clearTimeout(undoT);
      undoT = setTimeout(() => ((undo = null), drawDock()), 5000);
      drawDock();
      dockEl.scrollLeft = dockEl.scrollWidth; // the Undo pill is at the end
    };
    const putBack = () => {
      if (!undo) return;
      const l = dockGet();
      l.splice(Math.min(undo.at, l.length), 0, undo.item);
      dockSet(l);
      undo = null;
      clearTimeout(undoT);
      drawDock();
    };
    const pin = (name, url) => {
      const list = dockGet();
      if (list.some((x) => same(x.url, url))) return;
      list.push({ name: name || siteName(url), url });
      dockSet(list);
      fresh = url;
      drawDock();
      dockEl.scrollLeft = dockEl.scrollWidth;
    };
    // A site's picture: Kani's own saved icon if it has one, else (dock tiles only) the public favicon, else its letter.
    const favBox = (cls, url, name, src, remote) => {
      const box = h('span', { class: cls });
      const host = hostOf(url);
      const letter = h('b', null, (name || host || '?').trim().charAt(0).toUpperCase());
      const tries = [src, remote && host && !/^(localhost|127\.)/.test(host) ? `https://www.google.com/s2/favicons?domain=${host}&sz=64` : ''].filter(Boolean);
      const next = () => {
        const s = tries.shift();
        box.replaceChildren(s ? h('img', { src: s, alt: '', draggable: 'false', onerror: next }) : letter);
      };
      next();
      return box;
    };
    const tileMenu = (item) =>
      o.menu &&
      o.menu([
        ['Open in a new tab', () => openBg(item.url)],
        '-',
        ['Remove from the dock', () => remove(item)],
      ]);
    const tile = (item) => {
      const go = (e) => (e.ctrlKey || e.metaKey ? openBg(item.url) : leaveTo(item.url, e));
      return h(
        'div',
        {
          class: 'gs-app' + (fresh && item.url === fresh ? ' fresh' : ''),
          title: item.url + '\nClick opens · Ctrl+click or middle click opens it behind · right-click for more',
          tabindex: '0',
          onclick: go,
          onmousedown: (e) => e.button === 1 && e.preventDefault(), // no scroll puck under a middle click
          onauxclick: (e) => e.button === 1 && (e.preventDefault(), e.stopPropagation(), openBg(item.url)),
          onkeydown: (e) => (e.key === 'Enter' ? go(e) : e.key === 'Delete' && remove(item)),
          oncontextmenu: (e) => (e.preventDefault(), e.stopPropagation(), tileMenu(item)),
        },
        favBox('gs-ico', item.url, item.name, '', true),
        h('span', { class: 'gs-lbl' }, item.name || hostOf(item.url)),
      );
    };

    // The + picker: a panel above the dock. One field filters the list (or takes an address: Enter pins it), and the
    // pills pick the list: Bookmarks, History, Open tabs, or Custom (an address and a name of your own).
    const uniq = (list) => {
      const seen = new Set();
      return list.filter((r) => r.url && !seen.has(norm(r.url)) && seen.add(norm(r.url)));
    };
    const iconOf = (icons, url) => {
      let host = '';
      try { host = new URL(url).host; } catch {}
      return icons[host] || icons[host.replace(/^www\./, '')] || '';
    };
    const flatMarks = (tree, icons) => {
      const out = [];
      const walk = (nodes) => nodes.forEach((n) => (n.children ? walk(n.children) : n.url && !/placeholder\.url/.test(n.url) && out.push({ title: n.title || hostOf(n.url), url: n.url, icon: iconOf(icons, n.url), named: true })));
      walk(Array.isArray(tree) ? tree : []);
      return uniq(out);
    };
    const pageRows = (list, icon) => uniq((list || []).filter((v) => v && /^(https?|file):/i.test(v.url || '')).map((v) => ({ title: v.title || v.url, url: v.url, icon: v[icon] || '' })));
    const load = {
      marks: () => api.invoke('marks:get').then((r) => flatMarks(r && r.tree, (r && r.icons) || {})),
      // with words, main searches the whole history; rows found only inside a page's text (snip) are left out
      history: (q) => api.invoke('history', q || '').then((rows) => pageRows((rows || []).filter((v) => !v.snip), 'icon')),
    };
    const place = () => {
      if (!adder) return;
      const el = adder.el;
      const row = dockRow.getBoundingClientRect();
      const d = dockEl.getBoundingClientRect();
      const w = el.offsetWidth;
      // its right edge on the dock's (where + is); a dock narrower than the panel has it centred over it
      const left = d.width < w ? d.left + d.width / 2 - w / 2 : d.right - w;
      el.style.left = Math.round(Math.max(0, Math.min(left - row.left, row.width - w))) + 'px';
      // as tall as the room above the dock, and clear of the search field where that sits above it
      const top = wrap.getBoundingClientRect().top + 12;
      const keys = center.lastElementChild.getBoundingClientRect();
      const floor = !wrap.classList.contains('mid') && keys.bottom < row.top ? Math.max(top, keys.bottom + 12) : top;
      el.style.setProperty('--gs-pick-h', Math.max(240, Math.min(420, Math.round(row.top - 10 - floor))) + 'px');
    };
    const closeAdder = (refocus) => {
      if (!adder) return;
      adder.el.remove();
      adder = null;
      addOut = addEsc = () => {};
      dockRow.classList.remove('picking');
      drawDock();
      if (refocus === true) dockEl.querySelector('.gs-add').focus();
    };
    const openAdder = () => {
      if (adder) return closeAdder();
      const input = h('input', { class: 'gs-pick-q', spellcheck: 'false' });
      const name = h('input', { class: 'gs-pick-q', placeholder: 'Name (optional)', spellcheck: 'false' });
      const hint = h('span', { class: 'gs-meta' });
      const goBtn = h('button', { class: 'gs-pick-go', onclick: () => addCustom() }, 'Add to dock');
      const custom = h('div', { class: 'gs-pick-custom', hidden: '' }, name, h('div', { class: 'gs-pick-foot' }, hint, goBtn));
      const pills = h('div', { class: 'gs-pick-tabs' });
      const listEl = h('div', { class: 'gs-pick-list' });
      const el = h('div', { class: 'gs-pick', role: 'dialog', 'aria-label': 'Add a site to the dock' }, input, pills, listEl, custom);
      const me = (adder = { el, paint: () => paint() });
      let rows = []; // what the list shows now
      let sel = 0;
      let found = null; // History as main found it for the words typed: { q, rows }
      let findT = 0;
      let seq = 0;

      const act = (r) => {
        if (r.custom) return pin('', r.url), closeAdder(true);
        const cur = dockGet().find((x) => same(x.url, r.url));
        // a bookmark has a name he gave it; a page from History or a tab has a page title, so the site names the tile
        if (cur) remove(cur);
        else pin(r.named && r.title.length <= 20 ? r.title : '', r.url);
        input.focus();
      };
      const addCustom = () => {
        const u = fixUrl(input.value);
        if (!u) return input.focus();
        pin(name.value.trim(), u);
        closeAdder(true);
      };
      const rowEl = (r, i, on) =>
        h(
          'button',
          { class: 'gs-pick-row' + (i === sel ? ' sel' : '') + (on ? ' in' : ''), title: r.url + (r.custom ? '' : on ? '\nIn the dock. Click takes it off (Undo puts it back).' : '\nClick adds it to the dock'), onclick: () => ((sel = i), act(r)) },
          r.custom ? h('span', { class: 'gs-pick-fav' }, h('b', null, '+')) : favBox('gs-pick-fav', r.url, r.title, r.icon),
          h('span', { class: 'gs-pick-t' }, h('b', null, r.title), h('span', null, r.custom ? 'Custom address' : hostOf(r.url) || r.url)),
          h('span', { class: 'gs-pick-mark' }, r.custom ? 'Enter' : on ? '✓' : '+'),
        );
      const paint = () => {
        const q = input.value.trim();
        const pinned = dockGet();
        const isIn = (u) => pinned.some((x) => same(x.url, u));
        const isCustom = addTab === 'custom';
        pills.replaceChildren(...ADD_TABS.map(([k, label]) => h('button', { class: k === addTab ? 'on' : '', onclick: () => ((addTab = k), (sel = 0), refresh(), input.focus()) }, label)));
        input.placeholder = isCustom ? 'Address, like example.com' : 'Filter, or type an address';
        el.classList.toggle('custom', isCustom);
        listEl.hidden = isCustom;
        custom.hidden = !isCustom;
        if (isCustom) {
          const u = fixUrl(q);
          hint.textContent = !q ? 'Any address: a site, one page, localhost:3000.' : !u ? 'That is not an address yet.' : isIn(u) ? 'Already in the dock.' : bare(u);
          goBtn.disabled = !u || isIn(u);
          return;
        }
        const words = q.toLowerCase().split(/\s+/).filter(Boolean);
        const src = addTab === 'tabs' ? pageRows(o.tabs ? o.tabs() : [], 'favicon') : addTab === 'history' && found && found.q === q ? found.rows : addSeen[addTab];
        const typed = urlLike(q);
        rows = typed && !isIn(typed) ? [{ custom: true, title: 'Add ' + bare(typed), url: typed }] : [];
        if (src) rows.push(...src.filter((r) => words.every((w) => (r.title + ' ' + r.url).toLowerCase().includes(w))).slice(0, 80));
        sel = Math.max(0, Math.min(sel, rows.length - 1));
        if (!rows.length) return listEl.replaceChildren(h('div', { class: 'gs-empty' }, !src ? 'Loading…' : q ? 'Nothing here matches. A full address and Enter adds it.' : ADD_EMPTY[addTab]));
        listEl.replaceChildren(...rows.map((r, i) => rowEl(r, i, isIn(r.url))));
      };
      const find = () => {
        clearTimeout(findT);
        const q = input.value.trim();
        if (addTab !== 'history' || !q || urlLike(q)) return;
        findT = setTimeout(() => {
          const mine = ++seq;
          load.history(q).then((r) => mine === seq && adder === me && ((found = { q, rows: r }), paint())).catch(() => {});
        }, 140);
      };
      // The list it showed last time is drawn at once; the fresh one replaces it when main answers.
      const refresh = () => {
        paint();
        const k = addTab;
        if (load[k])
          load[k]()
            .then((r) => ((addSeen[k] = r), adder === me && addTab === k && paint()))
            .catch(() => addSeen[k] || ((addSeen[k] = []), adder === me && paint()));
        find();
      };
      input.addEventListener('input', () => ((sel = 0), paint(), find()));
      el.addEventListener('keydown', (e) => {
        e.stopPropagation(); // Kani's own keys (Enter, arrows, Delete) are for the page under it
        if (addTab === 'custom') return e.key === 'Enter' && (e.target === input || e.target === name) && addCustom();
        if (e.target !== input) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!rows.length) return;
          sel = (sel + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length;
          [...listEl.children].forEach((x, i) => x.classList.toggle('sel', i === sel));
          listEl.children[sel].scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter' && rows[sel]) act(rows[sel]);
      });
      el.addEventListener('contextmenu', (e) => e.stopPropagation()); // the field's own cut/copy/paste, not the home menu
      addOut = (e) => el.isConnected && !el.contains(e.target) && !dockEl.contains(e.target) && closeAdder();
      addEsc = (e) => el.isConnected && (e.preventDefault(), e.stopPropagation(), closeAdder(true));
      dockRow.classList.add('picking');
      dockRow.append(el);
      drawDock();
      refresh();
      place();
      setTimeout(() => input.focus(), 0);
    };
    const drawDock = () => {
      const apps = dockGet().map(tile);
      fresh = '';
      const add = h('button', { class: 'gs-add' + (adder ? ' open' : ''), title: adder ? 'Close (Esc)' : 'Add a site to the dock', onclick: openAdder }, '+');
      const undoBtn = undo ? h('button', { class: 'gs-undo', title: 'Put it back where it was', onclick: putBack }, h('span', null, 'Removed ' + (undo.item.name || 'site')), h('b', null, 'Undo')) : null;
      dockEl.replaceChildren(...(apps.length ? apps : [h('span', { class: 'gs-empty' }, 'Pin a site with +')]), h('span', { class: 'gs-sep' }), add, ...(undoBtn ? [undoBtn] : []));
      if (adder) adder.paint(), place();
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
    wrap = h('div', { class: 'gs still' + (folded.left ? ' fold-left' : '') + (folded.right ? ' fold-right' : '') }, aura, left, center, right, dockRow, flowBtn);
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
      place();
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
