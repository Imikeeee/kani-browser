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
  // Edit mode (the Edit button beside Flow): where the blocks sit, the tile size and the fences, in kani_home_layout.
  // pos is how far Clock + Search and the dock were moved from where the layout puts them; a fence has its own x, y.
  const LAYOUT_KEY = 'kani_home_layout';
  const CAL_CACHE = 'kani_home_cal_v1';
  const GRID = 24;
  const FENCE_MIN = 168; // a fence's least width: 7 grid steps
  const SIZES = { s: 32, m: 40, l: 50 };
  // The pictures home can sit on (ui/wallpapers/<key>.jpg); '' is none, the plain Look.
  const WALLS = { launch: 'Launch', alpine: 'Alpine', observatory: 'Observatory', coast: 'Coast', prism: 'Prism' };
  // A pinned site as it is stored: its name, its address, and the icon it had where it was picked (if it had one).
  const pinOf = (x) => (x.icon ? { name: x.name, url: x.url, icon: String(x.icon) } : { name: x.name, url: x.url });
  const layoutGet = () => {
    const v = cacheGet(LAYOUT_KEY) || {};
    const pos = {};
    for (const k of ['center', 'dock']) if (v.pos && v.pos[k]) pos[k] = { x: +v.pos[k].x || 0, y: +v.pos[k].y || 0 };
    const fences = (Array.isArray(v.fences) ? v.fences : [])
      .filter((f) => f && f.id)
      .map((f) => ({ id: String(f.id), name: String(f.name || 'Fence'), x: +f.x || 0, y: +f.y || 0, ...(+f.w > 0 ? { w: +f.w } : {}), items: (Array.isArray(f.items) ? f.items : []).filter((x) => x && x.url).map(pinOf) }));
    return { size: SIZES[v.size] ? v.size : 'm', pos, fences, wallpaper: Object.hasOwn(WALLS, v.wallpaper) ? v.wallpaper : '', wallpaperTint: v.wallpaperTint !== false };
  };
  const snap = (v) => Math.round(v / GRID) * GRID;
  // v on the grid, and all of size inside room (the last grid line that still fits it)
  const onGrid = (v, size, room) => Math.max(0, Math.min(snap(v), Math.floor((room - size) / GRID) * GRID));
  // Edit mode stays on when home is drawn again (a new calendar or a changed bookmark redraws it); Esc leaves it.
  let editing = false;
  let editEsc = () => {};
  document.addEventListener('keydown', (e) => e.key === 'Escape' && !e.defaultPrevented && editEsc(e), true);
  // Up next: an event's time as he would say it, and how far off it is.
  const dayStart = (ms) => new Date(new Date(ms).setHours(0, 0, 0, 0)).getTime();
  const evWhen = (e, now) => {
    const days = Math.round((dayStart(e.start) - dayStart(now)) / 864e5);
    const day = days <= 0 ? '' : days === 1 ? 'Tomorrow' : new Date(e.start).toLocaleDateString([], { weekday: 'short' });
    if (e.allDay) return day || 'Today';
    return (day ? day + ' ' : '') + new Date(e.start).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  };
  const evIn = (e, now) => {
    if (e.start <= now) return e.allDay ? 'all day' : 'now';
    const m = Math.round((e.start - now) / 6e4);
    const days = Math.round((dayStart(e.start) - dayStart(now)) / 864e5);
    if (m < 1) return 'now';
    if (m < 60) return 'in ' + m + 'm';
    if (m < 600) return 'in ' + Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '');
    if (days < 1) return 'in ' + Math.round(m / 60) + 'h';
    return days === 1 ? (e.allDay ? 'all day' : 'in ' + Math.round(m / 60) + 'h') : 'in ' + days + 'd';
  };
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

  // A page title as a tile's name: the first part of it ("Kani Browser · Home" is Kani Browser). '' when that is not
  // a name (an address, or too long for a tile): the site's own word names it then.
  const tidyTitle = (t) => {
    t = String(t || '').replace(/\s+/g, ' ').trim();
    if (!t || /^[a-z][\w+.-]*:\/\//i.test(t) || urlLike(t)) return '';
    const first = t.split(/\s+[|·•—–-]\s+|:\s+/)[0].replace(/^\(\d+\+?\)\s*/, '').trim();
    return first && first.length <= 24 ? first : t.length <= 24 ? t : '';
  };
  // One row per page in the picker: http or https, www or not, a last slash or a #part are all the same page.
  const rowKey = (u) => {
    try {
      const x = new URL(fixUrl(u) || u);
      return (x.host.replace(/^www\./, '') + x.pathname.replace(/\/+$/, '') + x.search).toLowerCase();
    } catch { return norm(u).toLowerCase(); }
  };
  // Kani's saved site icons by host, as main last sent them (asked for once per home; tiles without their own use it).
  let favs = {};
  const iconOf = (icons, url) => {
    let host = '';
    try { host = new URL(url).host; } catch {}
    return icons[host] || icons[host.replace(/^www\./, '')] || icons[hostOf(url)] || '';
  };

  // The dock lives in localStorage (kani_dock_v1). The first time, it starts from the old settings dock if there was one.
  let seed = null;
  const dockGet = () => {
    try {
      const v = JSON.parse(localStorage.getItem(DOCK_KEY) || 'null');
      if (Array.isArray(v)) return v.filter((x) => x && x.url);
    } catch {}
    return (Array.isArray(seed) && seed.length ? seed : DOCK).map(pinOf);
  };
  const dockSet = (list) => {
    try { localStorage.setItem(DOCK_KEY, JSON.stringify(list.map(pinOf))); } catch {}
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
    let frames = () => {}; // edit mode: lays the drag frames over the blocks (set below)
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
    const keysEl = h('div', { class: 'gs-keys' }, h('span', null, 'Enter opens'), h('span', null, 'Alt+Enter asks AI'), h('span', null, 'Ctrl+E AI sidebar'), h('span', null, 'Ctrl+M Mail'));
    // Up next: the next events from his calendar feeds (main reads the .ics, cal:events). Hidden with no calendar.
    const nextEl = h('div', { class: 'gs-next', hidden: '' });
    const center = h('div', { class: 'gs-center' }, date ? h('div', { class: 'gs-date' }, date) : null, h('div', { class: 'gs-dispatch' }, slot, aiEl), keysEl, nextEl);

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
    let adder = null; // the + picker, while it is open: { el, paint, g (whose tiles), at (a fence's box), focus }
    // A row of tiles that can be added to and taken from: the dock, and each fence. word() is its name in a sentence
    // ("the dock", "Dev"). undo is the last one taken off, with where it was; fresh, the address just pinned (its
    // tile pops in once). draw(true): something changed at the end of the row.
    const group = (word, get, set, draw) => {
      const g = { word, get, undo: null, fresh: '' };
      let t = 0;
      g.draw = (end) => {
        draw(end);
        if (adder && adder.g === g) adder.paint(), place();
      };
      g.remove = (item) => {
        const list = get();
        const i = list.findIndex((x) => x.url === item.url && x.name === item.name);
        if (i < 0) return;
        g.undo = { item: list[i], at: i };
        list.splice(i, 1);
        set(list);
        clearTimeout(t);
        t = setTimeout(() => ((g.undo = null), g.draw()), 5000);
        g.draw(true); // the Undo pill is at the end
      };
      g.putBack = () => {
        if (!g.undo) return;
        const l = get();
        l.splice(Math.min(g.undo.at, l.length), 0, g.undo.item);
        set(l);
        g.undo = null;
        clearTimeout(t);
        g.draw();
      };
      g.pin = (name, url, icon) => {
        const list = get();
        if (list.some((x) => same(x.url, url))) return;
        list.push(pinOf({ name: name || siteName(url), url, icon: icon || iconOf(favs, url) }));
        set(list);
        g.fresh = url;
        g.draw(true);
      };
      g.rename = (item, name) => { item.name = name; set(get()); draw(); };
      g.undoPill = () => (g.undo ? h('button', { class: 'gs-undo', title: 'Put it back where it was', onclick: g.putBack }, h('span', null, 'Removed ' + (g.undo.item.name || 'site')), h('b', null, 'Undo')) : null);
      return g;
    };
    const dockG = group(() => 'the dock', dockGet, dockSet, (end) => (drawDock(), end && (dockEl.scrollLeft = dockEl.scrollWidth)));
    // A site's picture: the icon it was pinned with or Kani's own saved one, else (tiles only) the public favicon,
    // else its letter. The public service answers a site it does not know with a 16px globe: that counts as none.
    const favBox = (cls, url, name, src, remote) => {
      const box = h('span', { class: cls });
      const host = hostOf(url);
      const letter = h('b', null, (name || host || '?').trim().charAt(0).toUpperCase());
      const tries = [...new Set([].concat(src))].filter(Boolean).concat(remote && host && !/^(localhost|127\.)/.test(host) ? `https://www.google.com/s2/favicons?domain=${host}&sz=64` : []);
      const next = () => {
        const s = tries.shift();
        const globe = (e) => /google\.com\/s2\/favicons/.test(s) && e.target.naturalWidth <= 16 && next();
        box.replaceChildren(s ? h('img', { src: s, alt: '', draggable: 'false', onerror: next, onload: globe }) : letter);
      };
      next();
      return box;
    };
    // The icon of the open tab that is on this site, if one is.
    const tabIcon = (url) => {
      const host = hostOf(url);
      const t = host && o.tabs ? (o.tabs() || []).find((x) => x && x.favicon && hostOf(x.url) === host) : null;
      return t ? t.favicon : '';
    };
    const renameTile = (item, g, el) => {
      if (!el) return;
      document.querySelectorAll('.gs-rename-pop').forEach((n) => n.remove());
      const rect = el.getBoundingClientRect();
      const inp = h('input', {
        type: 'text',
        value: item.name || '',
        maxlength: '28',
        placeholder: 'Name...',
        spellcheck: 'false',
        style:
          'flex:1;min-width:0;height:28px;padding:0 9px;border-radius:7px;' +
          'border:1px solid color-mix(in srgb,var(--ac) 65%,transparent);' +
          'background:var(--bg);color:var(--tx);font:500 12.5px/1 var(--sans);outline:none;',
      });
      const saveBtn = h(
        'button',
        {
          type: 'button',
          style:
            'height:28px;padding:0 11px;border-radius:7px;border:0;cursor:pointer;' +
            'background:var(--ac);color:var(--on);font:600 12px/1 var(--sans);flex-shrink:0;',
        },
        'Save',
      );
      const pop = h(
        'div',
        {
          class: 'gs-rename-pop',
          style:
            'position:fixed;z-index:9999;display:flex;align-items:center;gap:6px;padding:6px;' +
            'width:236px;border-radius:11px;background:var(--sf);' +
            'border:1px solid color-mix(in srgb,var(--ac) 35%,var(--ln));' +
            'box-shadow:0 12px 32px rgba(0,0,0,.55);',
        },
        inp,
        saveBtn,
      );
      const left = Math.max(12, Math.min(window.innerWidth - 248, rect.left + rect.width / 2 - 118));
      const top = Math.min(window.innerHeight - 54, rect.bottom + 8);
      pop.style.left = left + 'px';
      pop.style.top = top + 'px';
      let done = false;
      const finish = (saveIt) => {
        if (done) return;
        done = true;
        document.removeEventListener('mousedown', onOut, true);
        pop.remove();
        const v = inp.value.trim();
        if (saveIt && v && v !== item.name) g.rename(item, v);
      };
      const onOut = (e) => {
        if (!pop.contains(e.target)) finish(true);
      };
      saveBtn.addEventListener('mousedown', (e) => e.preventDefault());
      saveBtn.addEventListener('click', (e) => (e.stopPropagation(), finish(true)));
      inp.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') (e.preventDefault(), finish(true));
        else if (e.key === 'Escape') (e.preventDefault(), finish(false));
      });
      pop.addEventListener('click', (e) => e.stopPropagation());
      document.body.appendChild(pop);
      setTimeout(() => document.addEventListener('mousedown', onOut, true), 0);
      inp.focus();
      inp.select();
    };
    const tileMenu = (item, g, el) =>
      o.menu &&
      o.menu([
        ['Open in a new tab', () => openBg(item.url)],
        ['Rename', () => renameTile(item, g, el)],
        '-',
        ['Remove from ' + g.word(), () => g.remove(item)],
      ]);
    const tile = (item, g) => {
      const go = (e) => (e.ctrlKey || e.metaKey ? openBg(item.url) : leaveTo(item.url, e));
      return h(
        'div',
        {
          class: 'gs-app' + (g.fresh && item.url === g.fresh ? ' fresh' : ''),
          title: item.url + '\nClick opens · Ctrl+click or middle click opens it behind · right-click for more',
          tabindex: '0',
          onclick: go,
          onmousedown: (e) => e.button === 1 && e.preventDefault(), // no scroll puck under a middle click
          onauxclick: (e) => e.button === 1 && (e.preventDefault(), e.stopPropagation(), openBg(item.url)),
          onkeydown: (e) => (e.key === 'Enter' ? go(e) : e.key === 'Delete' && g.remove(item)),
          oncontextmenu: (e) => (e.preventDefault(), e.stopPropagation(), tileMenu(item, g, e.currentTarget)),
        },
        favBox('gs-ico', item.url, item.name, [item.icon, tabIcon(item.url), iconOf(favs, item.url)], true),
        h('span', { class: 'gs-lbl' }, item.name || hostOf(item.url)),
      );
    };

    // The + picker: a panel above the dock. One field filters the list (or takes an address: Enter pins it), and the
    // pills pick the list: Bookmarks, History, Open tabs, or Custom (an address and a name of your own).
    // One row per page, and no two rows that read the same (same title on the same site): the first, the newest, stays.
    const uniq = (list) => {
      const seen = new Set();
      return list.filter((r) => {
        if (!r.url) return false;
        const k = rowKey(r.url);
        const looks = '\n' + String(r.title || '').trim().toLowerCase() + '\n' + hostOf(r.url);
        if (seen.has(k) || seen.has(looks)) return false;
        return seen.add(k), seen.add(looks), true;
      });
    };
    const flatMarks = (tree, icons) => {
      const out = [];
      const walk = (nodes) => nodes.forEach((n) => (n.children ? walk(n.children) : n.url && !/placeholder\.url/.test(n.url) && out.push({ title: n.title || hostOf(n.url), url: n.url, icon: iconOf(icons, n.url), named: true })));
      walk(Array.isArray(tree) ? tree : []);
      return uniq(out);
    };
    const pageRows = (list, icon) => uniq((list || []).filter((v) => v && /^(https?|file):/i.test(v.url || '')).map((v) => ({ title: v.title || v.url, url: v.url, icon: v[icon] || iconOf(favs, v.url) })));
    const load = {
      marks: () => api.invoke('marks:get').then((r) => (r && r.icons && (favs = r.icons), flatMarks(r && r.tree, (r && r.icons) || {}))),
      // with words, main searches the whole history; rows found only inside a page's text (snip) are left out
      history: (q) => api.invoke('history', q || '').then((rows) => pageRows((rows || []).filter((v) => !v.snip), 'icon')),
    };
    const place = () => {
      if (!adder) return;
      const el = adder.el;
      if (adder.at) {
        // a fence's picker: under the fence where there is room, else above it, and always inside home
        const a = adder.at.getBoundingClientRect();
        const wr = wrap.getBoundingClientRect();
        const tall = Math.max(220, Math.min(400, Math.round(wr.height - 24)));
        el.style.setProperty('--gs-pick-h', tall + 'px');
        const under = wr.bottom - a.bottom - 16 >= tall || wr.bottom - a.bottom > a.top - wr.top;
        const top = Math.max(wr.top + 8, Math.min(under ? a.bottom + 8 : a.top - 8 - tall, wr.bottom - tall - 8));
        const left = Math.max(wr.left + 8, Math.min(a.left, wr.right - el.offsetWidth - 8));
        el.style.left = Math.round(left - wr.left + wrap.scrollLeft) + 'px';
        el.style.top = Math.round(top - wr.top + wrap.scrollTop) + 'px';
        return;
      }
      const row = dockRow.getBoundingClientRect();
      const d = dockEl.getBoundingClientRect();
      const w = el.offsetWidth;
      // its right edge on the dock's (where + is); a dock narrower than the panel has it centred over it
      const left = d.width < w ? d.left + d.width / 2 - w / 2 : d.right - w;
      el.style.left = Math.round(Math.max(0, Math.min(left - row.left, row.width - w))) + 'px';
      // as tall as the room above the dock, and clear of the search field where that sits above it
      const top = wrap.getBoundingClientRect().top + 12;
      const keys = keysEl.getBoundingClientRect();
      const floor = !wrap.classList.contains('mid') && keys.bottom < row.top ? Math.max(top, keys.bottom + 12) : top;
      el.style.setProperty('--gs-pick-h', Math.max(240, Math.min(420, Math.round(row.top - 10 - floor))) + 'px');
    };
    const closeAdder = (refocus) => {
      if (!adder) return;
      const was = adder;
      was.el.remove();
      adder = null;
      addOut = addEsc = () => {};
      dockRow.classList.remove('picking');
      was.g.draw();
      if (refocus === true) was.focus();
    };
    // g: whose tiles (the dock, or a fence). at: the fence's box, which the picker opens beside; the dock's opens above it.
    const openAdder = (g = dockG, at = null) => {
      const mine = adder && adder.g === g;
      closeAdder();
      if (mine) return;
      const input = h('input', { class: 'gs-pick-q', spellcheck: 'false' });
      const name = h('input', { class: 'gs-pick-q', placeholder: 'Name (optional)', spellcheck: 'false' });
      const hint = h('span', { class: 'gs-meta' });
      const goBtn = h('button', { class: 'gs-pick-go', onclick: () => addCustom() }, at ? 'Add to ' + g.word() : 'Add to dock');
      const custom = h('div', { class: 'gs-pick-custom', hidden: '' }, name, h('div', { class: 'gs-pick-foot' }, hint, goBtn));
      const pills = h('div', { class: 'gs-pick-tabs' });
      const listEl = h('div', { class: 'gs-pick-list' });
      const el = h('div', { class: 'gs-pick' + (at ? ' free' : ''), role: 'dialog', 'aria-label': 'Add a site to ' + g.word() }, input, pills, listEl, custom);
      const home = at || dockEl;
      const me = (adder = { el, g, at, paint: () => paint(), focus: () => home.querySelector('.gs-add') && home.querySelector('.gs-add').focus() });
      let rows = []; // what the list shows now
      let sel = 0;
      let found = null; // History as main found it for the words typed: { q, rows }
      let findT = 0;
      let seq = 0;

      const act = (r) => {
        if (r.custom) return g.pin('', r.url), closeAdder(true);
        const cur = g.get().find((x) => same(x.url, r.url));
        // the tile takes the row's own name (a bookmark's, or the page title's first part) and the icon the row shows
        if (cur) g.remove(cur);
        else g.pin(tidyTitle(r.title), r.url, r.icon || tabIcon(r.url));
        input.focus();
      };
      const addCustom = () => {
        const u = fixUrl(input.value);
        if (!u) return input.focus();
        g.pin(name.value.trim(), u);
        closeAdder(true);
      };
      const rowEl = (r, i, on) =>
        h(
          'button',
          { class: 'gs-pick-row' + (i === sel ? ' sel' : '') + (on ? ' in' : ''), title: r.url + (r.custom ? '' : on ? '\nIn ' + g.word() + '. Click takes it off (Undo puts it back).' : '\nClick adds it to ' + g.word()), onclick: () => ((sel = i), act(r)) },
          r.custom ? h('span', { class: 'gs-pick-fav' }, h('b', null, '+')) : favBox('gs-pick-fav', r.url, r.title, r.icon),
          h('span', { class: 'gs-pick-t' }, h('b', null, r.title), h('span', null, r.custom ? 'Custom address' : hostOf(r.url) || r.url)),
          h('span', { class: 'gs-pick-mark' }, r.custom ? 'Enter' : on ? '✓' : '+'),
        );
      const paint = () => {
        const q = input.value.trim();
        const pinned = g.get();
        const isIn = (u) => pinned.some((x) => same(x.url, u));
        const isCustom = addTab === 'custom';
        pills.replaceChildren(...ADD_TABS.map(([k, label]) => h('button', { class: k === addTab ? 'on' : '', onclick: () => ((addTab = k), (sel = 0), refresh(), input.focus()) }, label)));
        input.placeholder = isCustom ? 'Address, like example.com' : 'Filter, or type an address';
        el.classList.toggle('custom', isCustom);
        listEl.hidden = isCustom;
        custom.hidden = !isCustom;
        if (isCustom) {
          const u = fixUrl(q);
          hint.textContent = !q ? 'Any address: a site, one page, localhost:3000.' : !u ? 'That is not an address yet.' : isIn(u) ? 'Already in ' + g.word() + '.' : bare(u);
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
      addOut = (e) => el.isConnected && !el.contains(e.target) && !home.contains(e.target) && closeAdder();
      addEsc = (e) => el.isConnected && (e.preventDefault(), e.stopPropagation(), closeAdder(true));
      if (at) wrap.append(el);
      else dockRow.classList.add('picking'), dockRow.append(el);
      g.draw();
      refresh();
      place();
      setTimeout(() => input.focus(), 0);
    };
    const drawDock = () => {
      const apps = dockGet().map((x) => tile(x, dockG));
      dockG.fresh = '';
      const open = !!adder && adder.g === dockG;
      const add = h('button', { class: 'gs-add' + (open ? ' open' : ''), title: open ? 'Close (Esc)' : 'Add a site to the dock', onclick: () => openAdder() }, '+');
      const undoBtn = dockG.undoPill();
      dockEl.replaceChildren(...(apps.length ? apps : [h('span', { class: 'gs-empty' }, 'Pin a site with +')]), h('span', { class: 'gs-sep' }), add, ...(undoBtn ? [undoBtn] : []));
      if (editing) frames();
    };
    drawDock();
    let fillFences = () => {};
    const fillIcons = () => {
      const fill = (list) => list.reduce((n, x) => (x.icon ? n : (x.icon = tabIcon(x.url) || iconOf(favs, x.url)) ? n + 1 : (delete x.icon, n)), 0);
      const d = dockGet();
      if (fill(d)) dockSet(d), dockG.draw();
      fillFences(fill);
    };
    afterPaint(() => api.invoke('marks:get').then((r) => ((favs = (r && r.icons) || favs), fillIcons())).catch(() => {}));

    const aura = h('div', { class: 'gs-aura', 'aria-hidden': 'true' }, h('i'), h('i'));
    const flowBtn = h('button', { class: 'gs-flow', title: 'Slow light behind home, on or off' }, 'Flow');
    const drawFlow = (on) => (wrap.classList.toggle('flow', on), flowBtn.classList.toggle('on', on));
    flowBtn.onclick = () => {
      const on = !wrap.classList.contains('flow');
      flowSet(on);
      drawFlow(on);
    };
    const editBtn = h('button', { class: 'gs-editbtn', title: 'Move things around, add fences of shortcuts, change the tile size' }, 'Edit');
    // still: the first layout is set at once, nothing glides into place on a new tab
    wrap = h('div', { class: 'gs still' + (folded.left ? ' fold-left' : '') + (folded.right ? ' fold-right' : '') }, aura, left, center, right, dockRow, h('div', { class: 'gs-corner' }, editBtn, flowBtn));
    drawFlow(flowGet());

    /* ---------- edit mode: move the blocks, fences, tile size ---------- */
    // Off, none of this costs anything: no grid, no frames, no listeners; a home nobody rearranged has no moves to apply.
    let L = layoutGet();
    const save = () => cacheSet(LAYOUT_KEY, L);
    // The wallpaper: one layer behind everything on home, washed with the Look's colour when Sync tint is on.
    const wall = h('div', { class: 'gs-wall', 'aria-hidden': 'true' });
    wrap.prepend(wall);
    const drawWall = () => {
      wrap.classList.toggle('walled', !!L.wallpaper);
      wall.classList.toggle('tint', L.wallpaperTint);
      const src = L.wallpaper ? 'wallpapers/' + L.wallpaper + '.jpg' : '';
      if (wall.dataset.src === src) return;
      wall.dataset.src = src;
      wall.replaceChildren(...(src ? [h('img', { src, alt: '', draggable: 'false', onload: (e) => e.target.classList.add('in'), onerror: (e) => e.target.remove() })] : []));
    };
    drawWall();
    const drawSize = () => wrap.style.setProperty('--gs-ico', SIZES[L.size] + 'px');
    drawSize();
    // The two blocks that move. parts: what is measured (the centre column is as tall as home; its content is not).
    const BLOCKS = {
      center: { el: center, label: 'Clock + Search', parts: () => [...center.children], frame: null },
      dock: { el: dockRow, label: 'Shortcut Dock', parts: () => [dockEl], frame: null },
    };
    const shiftOf = (el) => {
      const m = getComputedStyle(el).translate.match(/-?\d+(\.\d+)?/g);
      return m ? [+m[0], +(m[1] || 0)] : [0, 0];
    };
    // Where a block's content sits when it has not been moved, in home's own coordinates (scrolling included).
    const baseBox = (k) => {
      const b = BLOCKS[k];
      const wr = wrap.getBoundingClientRect();
      const [sx, sy] = shiftOf(b.el);
      let l = Infinity, t = Infinity, r = -Infinity, u = -Infinity;
      for (const p of b.parts()) {
        const q = p.getBoundingClientRect();
        if (!q.width && !q.height) continue;
        (l = Math.min(l, q.left)), (t = Math.min(t, q.top)), (r = Math.max(r, q.right)), (u = Math.max(u, q.bottom));
      }
      if (l === Infinity) return { x: 0, y: 0, w: 0, h: 0 };
      return { x: l - sx - wr.left + wrap.scrollLeft, y: t - sy - wr.top + wrap.scrollTop, w: r - l, h: u - t };
    };
    // The room things may be put in: home as it shows, or all of it where the narrow layouts scroll.
    const room = () => {
      const d = baseBox('dock');
      return { w: wrap.clientWidth, h: Math.max(wrap.clientHeight, Math.round(d.y + d.h) + 16) };
    };
    // The move that puts a block's corner on the grid with all of it inside home.
    const settleAt = (want, b, rm) => ({ x: onGrid(b.x + want.x, b.w, rm.w) - b.x, y: onGrid(b.y + want.y, b.h, rm.h) - b.y });
    const shift = (k, p) => {
      const v = p && (p.x || p.y) ? p.x + 'px ' + p.y + 'px' : '';
      BLOCKS[k].el.style.translate = v;
      if (BLOCKS[k].frame) BLOCKS[k].frame.style.translate = v;
    };
    frames = () => {
      for (const k in BLOCKS) {
        const fr = BLOCKS[k].frame;
        if (!fr) continue;
        const q = baseBox(k);
        Object.assign(fr.style, { left: Math.round(q.x - 8) + 'px', top: Math.round(q.y - 8) + 'px', width: Math.round(q.w + 16) + 'px', height: Math.round(q.h + 16) + 'px' });
      }
    };
    const fenceEls = new Map(); // id -> { el, draw }
    const placeFence = (f) => {
      const v = fenceEls.get(f.id);
      if (!v) return;
      const rm = wrap.clientWidth ? room() : null;
      // a width he dragged it to: tiles wrap inside it, and a narrower home narrows it
      v.el.style.width = f.w ? f.w + 'px' : '';
      v.el.style.height = f.h ? f.h + 'px' : '';
      v.el.style.maxWidth = f.w ? 'calc(100% - 24px)' : '';
      v.el.style.left = (rm ? onGrid(f.x, v.el.offsetWidth, rm.w) : f.x) + 'px';
      v.el.style.top = (rm ? onGrid(f.y, v.el.offsetHeight, rm.h) : f.y) + 'px';
    };
    // Everything back inside home after it changed size (what is stored is kept: a wider home gets it back).
    const fit = () => {
      if (!wrap.clientWidth) return;
      const keys = Object.keys(L.pos);
      if (keys.length) {
        const rm = room();
        for (const k of keys) shift(k, settleAt(L.pos[k], baseBox(k), rm));
      }
      for (const f of L.fences) placeFence(f);
      if (editing) frames();
    };
    // Subtle center alignment guides shown only while dragging near horizontal or vertical center.
    const guideX = h('div', { class: 'gs-guide gs-guide-x', 'aria-hidden': 'true' });
    const guideY = h('div', { class: 'gs-guide gs-guide-y', 'aria-hidden': 'true' });
    wrap.append(guideX, guideY);
    const showGuides = (cx, cy) => {
      guideX.classList.toggle('on', !!cx);
      guideY.classList.toggle('on', !!cy);
    };
    // A drag from a press on its handle: onMove gets how far the pointer went. The real bar follows frame by frame.
    let dragging = false;
    const drag = (e, onMove, onEnd) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const el = e.currentTarget;
      const x0 = e.clientX;
      const y0 = e.clientY;
      try { el.setPointerCapture(e.pointerId); } catch {}
      wrap.classList.add('dragging');
      dragging = true;
      const tick = () => dragging && (align(), requestAnimationFrame(tick));
      requestAnimationFrame(tick);
      const move = (ev) => onMove(ev.clientX - x0, ev.clientY - y0);
      const up = () => {
        for (const n of ['pointermove', 'pointerup', 'pointercancel']) el.removeEventListener(n, n === 'pointermove' ? move : up);
        dragging = false;
        showGuides(false, false);
        wrap.classList.remove('dragging');
        onEnd();
        settle();
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    };
    const grabBlock = (k) => (e) => {
      const b = baseBox(k);
      const rm = room();
      const from = L.pos[k] || { x: 0, y: 0 };
      drag(e, (dx, dy) => {
        const p = settleAt({ x: from.x + dx, y: from.y + dy }, b, rm);
        const cx = Math.abs(b.x + p.x + b.w / 2 - rm.w / 2) <= 14;
        const cy = Math.abs(b.y + p.y + b.h / 2 - rm.h / 2) <= 14;
        if (cx) p.x = Math.round(rm.w / 2 - b.w / 2 - b.x);
        if (cy) p.y = Math.round(rm.h / 2 - b.h / 2 - b.y);
        showGuides(cx, cy);
        shift(k, (L.pos[k] = p));
      }, save);
    };

    // Fences: named boxes of shortcuts he puts anywhere on home. Tiles work as in the dock (middle click opens behind).
    const dropFence = (f) => {
      if (adder && adder.at === fenceEls.get(f.id).el) closeAdder();
      L.fences = L.fences.filter((x) => x !== f);
      save();
      fenceEls.get(f.id).el.remove();
      fenceEls.delete(f.id);
    };
    const mkFence = (f) => {
      const el = h('div', { class: 'gs-fence' });
      let sure = 0; // Delete was clicked once: the next click within 3 seconds deletes
      const g = group(() => f.name || 'this fence', () => f.items, (list) => ((f.items = list), save()), () => draw());
      const grab = (e) => {
        if (!editing || e.target.closest('button, input')) return;
        const fx = parseFloat(el.style.left) || 0;
        const fy = parseFloat(el.style.top) || 0;
        const rm = room();
        const move = (dx, dy) => {
          let nx = onGrid(fx + dx, el.offsetWidth, rm.w);
          let ny = onGrid(fy + dy, el.offsetHeight, rm.h);
          const cx = Math.abs(nx + el.offsetWidth / 2 - rm.w / 2) <= 14;
          const cy = Math.abs(ny + el.offsetHeight / 2 - rm.h / 2) <= 14;
          if (cx) nx = Math.round(rm.w / 2 - el.offsetWidth / 2);
          if (cy) ny = Math.round(rm.h / 2 - el.offsetHeight / 2);
          showGuides(cx, cy);
          f.x = nx;
          f.y = ny;
          el.style.left = f.x + 'px';
          el.style.top = f.y + 'px';
          if (adder && adder.g === g) place();
        };
        drag(e, move, save);
      };
      // The corner handle: width and height follow the pointer a grid step at a time.
      const size = (e) => {
        e.stopPropagation();
        const w0 = el.offsetWidth;
        const h0 = el.offsetHeight;
        const left = parseFloat(el.style.left) || 0;
        const top = parseFloat(el.style.top) || 0;
        const rm = room();
        const maxW = Math.max(FENCE_MIN, Math.floor((rm.w - left - 12) / GRID) * GRID);
        const maxH = Math.max(120, Math.floor((rm.h - top - 12) / GRID) * GRID);
        const move = (dx, dy) => {
          f.w = Math.max(FENCE_MIN, Math.min(snap(w0 + dx), maxW));
          f.h = Math.max(120, Math.min(snap(h0 + dy), maxH));
          el.style.width = f.w + 'px';
          el.style.height = f.h + 'px';
          el.style.maxWidth = 'calc(100% - 24px)';
          if (adder && adder.g === g) place();
        };
        drag(e, move, () => (save(), placeFence(f)));
      };
      const unsize = () => (delete f.w, delete f.h, save(), placeFence(f));
      const del = () => {
        if (!f.items.length || sure) return clearTimeout(sure), dropFence(f);
        sure = setTimeout(() => ((sure = 0), draw()), 3000);
        draw();
      };
      const draw = () => {
        const open = !!adder && adder.g === g;
        const name = editing
          ? h('input', {
              class: 'gs-fence-name',
              value: f.name,
              size: String(Math.max(3, f.name.length)),
              maxlength: '24',
              spellcheck: 'false',
              title: 'Rename',
              'aria-label': 'Fence name',
              oninput: (e) => ((f.name = e.target.value.trim() || 'Fence'), (e.target.size = Math.max(3, e.target.value.length)), save()),
              onkeydown: (e) => (e.stopPropagation(), e.key === 'Enter' && e.target.blur()),
              oncontextmenu: (e) => e.stopPropagation(),
            })
          : h('span', { class: 'gs-fence-name' }, f.name);
        const add = h('button', { class: 'gs-add' + (open ? ' open' : ''), title: open ? 'Close (Esc)' : 'Add a site to ' + g.word(), onclick: () => openAdder(g, el) }, '+');
        const x = editing
          ? h('button', { class: 'gs-fence-x' + (sure ? ' sure' : ''), title: sure ? 'Click again: the fence and its ' + f.items.length + ' shortcuts go' : 'Delete this fence', onclick: del }, sure ? 'Delete?' : '×')
          : null;
        const tiles = f.items.map((it) => tile(it, g));
        g.fresh = '';
        el.replaceChildren(
          ...[
            h('div', { class: 'gs-fence-head', onpointerdown: grab }, editing ? h('i', { class: 'gs-grip', 'aria-hidden': 'true' }) : null, name, add, x),
            h('div', { class: 'gs-fence-body' }, ...(tiles.length ? tiles : [h('span', { class: 'gs-empty' }, 'Add a site with +')]), g.undoPill()),
            editing ? h('i', { class: 'gs-fence-size', title: 'Drag to resize · double-click fits to tiles', onpointerdown: size, ondblclick: unsize }) : null,
          ].filter(Boolean),
        );
        placeFence(f);
      };
      fenceEls.set(f.id, { el, draw });
      wrap.append(el);
      draw();
      return el;
    };
    // Where a fence goes when nobody has put it anywhere: under the search block, one step along for each one.
    const spot = (i, n) => {
      const c = baseBox('center');
      const p = L.pos.center || { x: 0, y: 0 };
      const mid = c.x + p.x + c.w / 2;
      return { x: snap(n ? mid - 96 + (i - (n - 1) / 2) * 216 : mid - 96) + (n ? 0 : (i % 5) * GRID), y: snap(c.y + p.y + c.h + GRID) + (n ? 0 : (i % 5) * GRID) };
    };
    fillFences = (fill) => {
      let n = 0;
      for (const f of L.fences) if (fill(f.items)) n++, fenceEls.get(f.id) && fenceEls.get(f.id).draw();
      if (n) save();
    };
    const FENCE_NAMES = ['Dev', 'Social', 'Work', 'Read', 'Play'];
    const newFence = () => {
      const used = new Set(L.fences.map((f) => f.name));
      const n = L.fences.length;
      const f = { id: Date.now().toString(36) + n, name: FENCE_NAMES.find((x) => !used.has(x)) || 'Fence ' + (n + 1), ...spot(n), items: [] };
      L.fences.push(f);
      save();
      const input = mkFence(f).querySelector('input');
      if (input) input.focus(), input.select();
    };
    const drawFences = () => {
      for (const v of fenceEls.values()) v.el.remove();
      fenceEls.clear();
      L.fences.forEach(mkFence);
    };

    // Up next: drawn from the last copy in the first frame, asked of main after paint, the "in 18m" kept true each minute.
    const calSeen = cacheGet(CAL_CACHE) || {};
    let cal = { urls: Array.isArray(calSeen.urls) ? calSeen.urls : [], events: Array.isArray(calSeen.events) ? calSeen.events : [], errors: [] };
    let calOpen = false;
    let calBusy = false;
    let nextT = 0;
    const drawNext = () => {
      nextEl.hidden = !cal.urls.length;
      if (!cal.urls.length) return;
      const now = Date.now();
      const evs = cal.events.filter((e) => e.end >= now).slice(0, 3);
      const span = (e) => new Date(e.start).toLocaleString([], e.allDay ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }) + (e.allDay || e.end <= e.start ? '' : ' to ' + new Date(e.end).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
      nextEl.replaceChildren(
        h('span', { class: 'gs-next-h' }, 'Up next'),
        ...(evs.length
          ? evs.map((e) => h('div', { class: 'gs-ev' + (e.start <= now ? ' now' : ''), title: e.title + '\n' + span(e) + (e.where ? '\n' + e.where : '') }, h('b', null, evWhen(e, now)), h('span', null, e.title), h('i', null, evIn(e, now))))
          : [h('span', { class: 'gs-empty' }, cal.errors.length ? 'Could not read the calendar. Its address is under Edit, Calendar.' : calBusy ? 'Reading the calendar…' : 'Nothing in the next 7 days.')]),
      );
    };
    const loadCal = () => {
      calBusy = true;
      return api
        .invoke('cal:events')
        .then((r) => {
          calBusy = false;
          if (!r || !Array.isArray(r.urls)) return;
          cal = { urls: r.urls, events: Array.isArray(r.events) ? r.events : [], errors: Array.isArray(r.errors) ? r.errors : [] };
          cacheSet(CAL_CACHE, { urls: cal.urls, events: cal.events.slice(0, 6) });
          clearInterval(nextT);
          if (cal.urls.length) nextT = setInterval(drawNext, 60e3);
        })
        .catch(() => (calBusy = false))
        .then(() => (drawNext(), fit(), settle(), editing && drawBar()));
    };
    const setCal = (urls) => {
      api.send('settings:set', { calendarUrls: urls });
      cal = { urls, events: cal.events, errors: [] };
      if (!urls.length) cal.events = [];
      loadCal();
      drawNext();
      drawBar();
      settle();
    };
    const calPanel = () => {
      const input = h('input', { class: 'gs-pick-q', placeholder: 'Paste a calendar address (https://… .ics)', spellcheck: 'false' });
      const note = h('span', { class: 'gs-meta' }, 'Google Calendar: Settings, your calendar, "Secret address in iCal format". iCloud, Outlook and Fastmail have one too.');
      const add = () => {
        const u = input.value.trim().replace(/^webcals?:\/\//i, 'https://');
        if (!/^https:\/\/[^\s/]+\.[^\s/]+\/\S+/i.test(u)) return (note.textContent = 'That needs to be the https:// address of an .ics feed.'), input.focus();
        if (cal.urls.includes(u)) return (note.textContent = 'That calendar is already here.'), input.focus();
        setCal([...cal.urls, u]);
      };
      input.addEventListener('keydown', (e) => (e.stopPropagation(), e.key === 'Enter' && add()));
      return h(
        'div',
        { class: 'gs-calpop', oncontextmenu: (e) => e.stopPropagation() },
        h('div', { class: 'gs-calrow' }, input, h('button', { class: 'gs-pick-go', onclick: add }, 'Add')),
        // the address is a secret: only where it lives is shown
        ...cal.urls.map((u) => {
          const err = cal.errors.find((x) => x.url === u);
          return h('div', { class: 'gs-calrow' + (err ? ' bad' : '') }, h('span', null, hostOf(u) || 'Calendar'), h('span', { class: 'gs-meta' }, err ? err.error : calBusy ? 'reading…' : 'connected'), h('button', { class: 'gs-fence-x', title: 'Remove this calendar', onclick: () => setCal(cal.urls.filter((x) => x !== u)) }, '×'));
        }),
        note,
      );
    };

    let wallOpen = false;
    const wallPanel = () =>
      h(
        'div',
        { class: 'gs-calpop gs-wallpop', oncontextmenu: (e) => e.stopPropagation() },
        h(
          'div',
          { class: 'gs-walls' },
          ...['', ...Object.keys(WALLS)].map((k) =>
            h('button', { class: 'gs-wallpick' + (L.wallpaper === k ? ' on' : ''), title: k ? WALLS[k] : 'No wallpaper: the plain Look', onclick: () => ((L.wallpaper = k), save(), drawWall(), drawBar()) }, k ? h('img', { src: 'wallpapers/' + k + '.jpg', alt: '', draggable: 'false', loading: 'lazy' }) : h('i', { 'aria-hidden': 'true' }), h('span', null, k ? WALLS[k] : 'None')),
          ),
        ),
        h(
          'div',
          { class: 'gs-calrow' },
          h('span', null, 'Sync tint'),
          h('span', { class: 'gs-meta' }, 'Washes the picture with your Look colour'),
          h('span', { class: 'gs-eb-size gs-wall-tint' }, ...[true, false].map((v) => h('button', { class: L.wallpaperTint === v ? 'on' : '', onclick: () => ((L.wallpaperTint = v), save(), drawWall(), drawBar()) }, v ? 'On' : 'Off'))),
        ),
      );

    // The bar at the top while editing, and Reset (which can be undone for a few seconds).
    const barEl = h('div', { class: 'gs-editbar', role: 'toolbar', 'aria-label': 'Edit Home' });
    let resetUndo = '';
    let resetT = 0;
    const relay = () => {
      for (const k in BLOCKS) shift(k, L.pos[k]);
      drawSize();
      fit();
      settle();
      setTimeout(fit, 240); // the tiles take a moment to reach their new size
    };
    const reset = () => {
      resetUndo = JSON.stringify(L);
      for (const k in BLOCKS) shift(k, null);
      L.pos = {};
      L.size = 'm';
      L.fences.forEach((f, i) => (delete f.w, Object.assign(f, spot(i, L.fences.length))));
      save();
      relay();
      clearTimeout(resetT);
      resetT = setTimeout(() => ((resetUndo = ''), drawBar()), 8000);
      drawBar();
    };
    const undoReset = () => {
      try { localStorage.setItem(LAYOUT_KEY, resetUndo); } catch {}
      resetUndo = '';
      clearTimeout(resetT);
      closeAdder();
      L = layoutGet();
      drawWall();
      drawFences();
      relay();
      drawBar();
    };
    const drawBar = () =>
      barEl.replaceChildren(
        h('b', null, 'Edit Home'),
        h('button', { title: 'A named box of shortcuts you can put anywhere', onclick: newFence }, '+ New Fence'),
        h(
          'span',
          { class: 'gs-eb-size', title: 'How big the tiles are, in the dock and in fences' },
          h('span', null, 'Dock'),
          ...Object.keys(SIZES).map((k) => h('button', { class: L.size === k ? 'on' : '', title: SIZES[k] + 'px icons', onclick: () => ((L.size = k), save(), relay(), drawBar()) }, k.toUpperCase())),
        ),
        h('button', { class: wallOpen || L.wallpaper ? 'on' : '', title: 'Put a picture behind home', onclick: () => ((wallOpen = !wallOpen), (calOpen = false), drawBar()) }, 'Wallpaper'),
        h('button', { class: calOpen ? 'on' : '', title: 'Show what is next in your calendar on home', onclick: () => ((calOpen = !calOpen), (wallOpen = false), drawBar(), calOpen && barEl.querySelector('.gs-calpop input').focus()) }, cal.urls.length ? 'Calendar · ' + cal.urls.length : '+ Calendar'),
        resetUndo ? h('button', { class: 'gs-eb-undo', onclick: undoReset }, 'Undo reset') : h('button', { title: 'Everything back to the centred layout, medium tiles. Fences keep their shortcuts.', onclick: reset }, 'Reset layout'),
        h('button', { class: 'gs-eb-done', title: 'Leave edit mode (Esc)', onclick: () => setEdit(false) }, 'Done'),
        ...(calOpen ? [calPanel()] : wallOpen ? [wallPanel()] : []),
      );
    let editEls = null; // the dot grid, the bar and the two frames: they exist only while editing
    const setEdit = (on) => {
      editing = on;
      closeAdder();
      wrap.classList.toggle('edit', on);
      editBtn.classList.toggle('on', on);
      if (editEls) editEls.forEach((x) => x.remove());
      editEls = null;
      editEsc = () => {};
      for (const k in BLOCKS) BLOCKS[k].frame = null;
      if (on) {
        editEls = [h('div', { class: 'gs-grid', 'aria-hidden': 'true' }), barEl];
        for (const k in BLOCKS) {
          BLOCKS[k].frame = h('div', { class: 'gs-grab', title: 'Drag to move', onpointerdown: grabBlock(k) }, h('span', null, h('i', { class: 'gs-grip', 'aria-hidden': 'true' }), BLOCKS[k].label));
          editEls.push(BLOCKS[k].frame);
          shift(k, L.pos[k]);
        }
        drawBar();
        wrap.append(...editEls);
        frames();
        editEsc = (e) => wrap.isConnected && wrap.clientWidth && (e.preventDefault(), e.stopPropagation(), setEdit(false));
      } else calOpen = wallOpen = false;
      for (const v of fenceEls.values()) v.draw();
    };
    editBtn.onclick = () => setEdit(!editing);
    for (const k in L.pos) shift(k, L.pos[k]);
    drawFences();
    if (cal.urls.length) drawNext();
    afterPaint(loadCal);
    if (editing) setEdit(true);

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
      fit();
      align();
      place();
      if (first && wrap.clientWidth) (first = false), requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.remove('still')));
    });
    ro.observe(slot);
    ro.observe(wrap);
    ro.observe(dockEl); // a dock that was moved is put back on the grid when its tiles change
    wrap.addEventListener('scroll', align, { passive: true });
    requestAnimationFrame(align);
    const stop = new MutationObserver(() => {
      if (wrap.isConnected) return;
      ro.disconnect();
      stop.disconnect();
      clearInterval(nextT);
    });
    requestAnimationFrame(() => wrap.parentNode && stop.observe(wrap.parentNode, { childList: true }));

    return wrap;
  }

  window.KaniHomeBento = { create, DEFAULT_DOCK: DOCK, dockGet, dockSet, MODELS };
})();
