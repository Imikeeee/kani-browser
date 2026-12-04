// AI Dashboard / Hub module for Kani:
// - Persistent search bar (never loses focus on keystroke)
// - The control room (11-30): every task and every page chat in one list, live ones first. Open one for its latest
//   messages and steps, and to Steer it, Pause / Resume or Stop it (tasks), go to its tab, or open the whole chat
//   full page (kani://ai). Finished ones can be dismissed (✕, Clear done).
// - Clean Playbooks & Docs grid (hides boilerplate README/HANDOFF/VERIFY by default, with toggle + ★ Pin)
// - Drag-and-drop .md files directly onto the browser window
// - Connect any AI (12-01): one card that says whether an AI app is connected to Kani over MCP, copies the lines
//   for that app's MCP config (with kani-mcp.js's real place on this PC), and names the two steps

(function () {
  window.addEventListener('dragover', (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
      e.preventDefault();
    }
  });
  window.addEventListener('drop', (e) => {
    const files = e.dataTransfer && e.dataTransfer.files;
    if (!files || !files.length || !window.api || !window.api.filePath) return;
    let opened = false;
    for (const f of Array.from(files)) {
      const p = window.api.filePath(f);
      if (p && /\.(md|markdown)$/i.test(p)) {
        window.api.send('nav:go', { text: p, newTab: true });
        opened = true;
      }
    }
    if (opened) e.preventDefault();
  });

  const ago = (ms) => {
    const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + 'm ago';
    if (s < 86400) return Math.round(s / 3600) + 'h ago';
    return Math.round(s / 86400) + 'd ago';
  };

  const BOILERPLATE = /^(readme|handoff|verify|claude|notes|skill|rules|license|changelog)\.md$/i;
  const loadSet = (k) => {
    try { return new Set(JSON.parse(localStorage.getItem(k) || '[]')); } catch { return new Set(); }
  };
  const saveSet = (k, s) => {
    try { localStorage.setItem(k, JSON.stringify([...s])); } catch {}
  };

  function create({ h, api, tasksAll, working, mdNodes, agent, chats, onOpenFull, onOpenTasks, onOpenTab, onOpenDoc }) {
    const box = h('div', { class: 'tasks hub-wrap', hidden: '' });
    let docsCache = [];
    let query = '';
    let folder = 'All';
    let showRepo = false;
    const dismissed = loadSet('kani-hub-dismissed');
    const pinnedDocs = loadSet('kani-hub-pinned');
    const hiddenFolders = loadSet('kani-hub-hidden-folders');

    const tasksWrap = h('div', { class: 'hub-sess' });
    const folderBar = h('div', { style: 'display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap' });
    const docsGrid = h('div', { style: 'display:flex;flex-direction:column' });

    // Persistent search input (created once, never replaced on oninput!)
    const search = h('input', {
      placeholder: 'Search playbooks & docs (click to open, Shift+click beside, or drop any .md)...',
      style: 'width:100%;padding:8px 12px;border-radius:8px;background:var(--a2);margin-bottom:8px;user-select:text;font-size:13px',
      oninput: (e) => {
        query = e.target.value;
        renderDocs();
      },
    });

    const repoToggle = h(
      'button',
      {
        style: 'font-size:11px;opacity:.75;cursor:pointer;margin-right:10px',
        onclick: () => {
          showRepo = !showRepo;
          repoToggle.textContent = showRepo ? 'Hide repo docs' : 'Show repo docs';
          renderDocs();
        },
      },
      'Show repo docs'
    );

    const refreshBtn = h(
      'button',
      {
        style: 'font-size:11px;opacity:.8;cursor:pointer',
        onclick: () => load(),
      },
      'Refresh'
    );

    const docsHead = h(
      'div',
      { style: 'display:flex;justify-content:space-between;align-items:center;margin:12px 0 8px;font-size:11px;text-transform:uppercase;letter-spacing:.07em;opacity:.65' },
      h('span', null, 'Playbooks & Docs (.md)'),
      h('div', { style: 'display:flex;align-items:center' }, repoToggle, refreshBtn)
    );

    /* ---------- Connect any AI (MCP) ---------- */
    // Kani's MCP server (kani-mcp.js) is what lets an AI app see and use this browser. m is what main.js says of it:
    // { path, json, hands, open, clients, last }. Open until an app has connected or he closes it; then as he left it.
    const mcpWrap = h('section', { class: 'hs mcp' });
    const APPS = [[/claude/i, 'Claude Code'], [/cursor/i, 'Cursor'], [/windsurf|codeium/i, 'Windsurf'], [/antigravity/i, 'Antigravity'], [/codex/i, 'Codex'], [/t3/i, 'T3 Code']];
    const appName = (n) => (APPS.find(([re]) => re.test(n)) || [0, n || 'An AI app'])[1];
    let mcp = null;
    let mcpOpen = null; // null: he has not chosen yet
    try {
      const v = localStorage.getItem('kani-hub-mcp');
      if (v === '1' || v === '0') mcpOpen = v === '1';
    } catch {}
    let mcpCopied = 0;
    let mcpDrawn = '';
    const mcpDraw = () => {
      const m = mcp;
      mcpWrap.hidden = !m; // nothing to say until Kani has answered (a moment)
      if (!m) return;
      const names = [...new Set((m.clients || []).map(appName))];
      const recent = !!m.last && Date.now() - m.last < 5 * 60000; // an older copy of the script does not say who it is
      const on = !!(m.open && (names.length || recent));
      const state = !m.open ? 'Off' : on ? 'Connected' : 'Ready';
      const open = mcpOpen == null ? !on : mcpOpen;
      const copied = Date.now() - mcpCopied < 2500;
      const sig = JSON.stringify([state, names, open, copied, m.path, m.hands]);
      if (sig === mcpDrawn) return;
      mcpDrawn = sig;
      mcpWrap.className = 'hs mcp' + (on ? ' on' : '') + (open ? ' open' : '');
      mcpWrap.replaceChildren(
        h(
          'button',
          { class: 'hs-row', 'aria-expanded': String(open), title: open ? 'Close' : 'How to connect an AI app to Kani', onclick: () => {
              mcpOpen = !open;
              try { localStorage.setItem('kani-hub-mcp', mcpOpen ? '1' : '0'); } catch {}
              mcpDraw();
            } },
          h('span', { class: 'ag-state' }, h('i'), state),
          h('span', { class: 'hs-title' }, 'Connect any AI (MCP)'),
          h('span', { class: 'hs-meta' }, on && names.length ? names.join(' · ') : 'Claude Code · T3 Code · Antigravity · Cursor · Windsurf'),
        ),
        open
          ? h(
              'div',
              { class: 'hs-body' },
              h(
                'ol',
                { class: 'mcp-steps' },
                h('li', null, h('b', null, 'Paste into your AI client’s MCP config.'), h('span', null, 'Copy MCP JSON below, add it to the app’s MCP servers, and restart the app. It needs Node on this PC.')),
                h('li', null, h('b', null, 'Keep Browser access On in Tasks.'), h('span', null, !m.hands ? 'It is Off now: the AI can read and point, but not open, click or type.' : 'It is On: the AI may open, click and type. Pause or Scroll Lock stops it from any app.')),
              ),
              m.path ? h('code', { class: 'mcp-path', title: 'Where Kani’s MCP server is on this PC' }, m.path) : '',
              !m.open ? h('p', { class: 'note' }, 'Kani’s door for AI apps is not open in this window (a test run). Open Kani the usual way.') : '',
              h(
                'div',
                { class: 'ag-acts' },
                h('button', { class: 'opt sel', title: 'The lines for Claude Code, T3 Code, Antigravity, Cursor or Windsurf, with this PC’s real path', onclick: async () => {
                    const r = await api.invoke('mcp', { do: 'copy' }).catch(() => null);
                    if (!r) return;
                    mcp = r;
                    mcpCopied = Date.now();
                    mcpDraw();
                    setTimeout(mcpDraw, 2600);
                  } }, copied ? 'Copied' : 'Copy MCP JSON'),
                onOpenTasks ? h('button', { class: 'opt quiet', title: 'Browser access is switched in Tasks', onclick: () => onOpenTasks() }, 'Open Tasks') : '',
              ),
            )
          : '',
      );
    };
    const mcpLoad = async () => {
      if (!visible()) return;
      const r = await api.invoke('mcp', {}).catch(() => null);
      if (r) mcp = r;
      mcpDraw();
    };

    box.replaceChildren(tasksWrap, mcpWrap, docsHead, search, folderBar, docsGrid);

    const openDoc = (d, e) => {
      if (onOpenDoc) onOpenDoc(d.url, e);
      else api.send('nav:go', { text: d.url, newTab: true, beside: !!(e && e.shiftKey) });
    };

    /* ---------- the control room: tasks and page chats ---------- */
    const A = agent || { state: (t) => (working && working(t) ? 'working' : 'done'), label: { working: 'Working', done: 'Done' }, paused: () => false, model: () => '' };
    let chatList = []; // the page chats, as T3 lists them
    let openKey = ''; // the one session that is open
    let showAll = false;
    let drawn = '';
    let chatsT = 0;
    const detail = new Map(); // session key -> { messages, busy, error }: what T3 last said of its chat
    const steers = new Map(); // session key -> its Steer field, kept so its words and caret stay through redraws
    const visible = () => box.isConnected && !box.hidden;

    const sessionList = () => {
      const tasks = (tasksAll ? tasksAll() : []).map((t) => {
        const st = A.state(t);
        return { kind: 'task', key: 'k:' + t.at, task: t, thread: t.thread || '', project: t.project || '', title: t.text || 'Task', at: t.endAt || t.at || 0, live: ['working', 'waiting', 'approval', 'paused'].includes(st), state: st, model: A.model(t.by) };
      });
      const taken = new Set(tasks.map((s) => s.thread).filter(Boolean));
      const talks = chatList
        .filter((c) => !taken.has(c.id))
        .map((c) => {
          const d = detail.get('c:' + c.id);
          const live = d ? !!d.busy : c.status === 'running';
          return { kind: 'chat', key: 'c:' + c.id, thread: c.id, project: c.project || '', title: c.title || 'Untitled chat', at: c.at || 0, live, state: live ? 'working' : 'done', model: A.model(c.model ? { model: c.model } : null) };
        });
      return [...tasks, ...talks].filter((s) => s.live || s.key === openKey || !dismissed.has(s.key)).sort((a, b) => b.live - a.live || b.at - a.at);
    };

    const loadDetail = async (s) => {
      if (!s.thread) return;
      const r = await api.invoke('t3', { do: 'show', thread: s.thread }).catch(() => null);
      const was = detail.get(s.key) || {};
      if (r && !r.error) detail.set(s.key, { messages: (r.messages || []).slice(-6), busy: !!r.busy, error: '' });
      else detail.set(s.key, { messages: was.messages || [], busy: false, error: (r && r.error) || 'T3 is not open, so this chat could not be read.' });
      renderTasks();
      // while it works and stays open, its chat is read again every few seconds
      if (r && r.busy && openKey === s.key && visible()) setTimeout(() => openKey === s.key && visible() && loadDetail(s), 4000);
    };
    const loadChats = async () => {
      if (!chats || !visible()) return;
      const list = await Promise.resolve(chats()).catch(() => null);
      if (Array.isArray(list)) chatList = list;
      renderTasks();
    };

    const steer = async (s, text) => {
      text = String(text || '').trim();
      if (!text || !s.thread) return;
      const d = detail.get(s.key) || { messages: [] };
      detail.set(s.key, { ...d, messages: [...(d.messages || []), { who: 'me', text }].slice(-6), busy: true, error: '' });
      renderTasks();
      if (s.kind === 'task' && A.steer) await A.steer(s.task, text);
      else {
        const r = await api.invoke('agent', { do: 'steer', thread: s.thread, text }).catch(() => null);
        if (!r || r.error) detail.set(s.key, { ...detail.get(s.key), busy: false, error: (r && r.error) || 'T3 is not open, so it was not sent.' });
      }
      renderTasks();
      setTimeout(() => openKey === s.key && loadDetail(s), 2500);
    };
    const steerOf = (s) => {
      let el = steers.get(s.key);
      if (el) return el;
      el = h('input', { spellcheck: 'false' });
      el.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const text = el.value;
        el.value = '';
        steer(el.sess, text);
      });
      steers.set(s.key, el);
      return el;
    };

    const when = (ms) => (ms > 0 ? ago(ms) : '');
    const body = (s) => {
      const d = detail.get(s.key);
      const t = s.task;
      const st = s.state;
      const live = s.kind === 'task' ? working && working(t) : s.live;
      const steps = t ? (t.steps || []).slice(-4) : [];
      const input = steerOf(s);
      input.sess = s;
      input.placeholder = st === 'paused' ? 'Steer it (it reads this when it goes on)' : live ? (s.kind === 'task' ? 'Steer it while it works' : 'Write to it (it reads this as its next turn)') : 'Follow up in the same chat';
      const msgs = d ? d.messages || [] : [];
      return h(
        'div',
        { class: 'hs-body' },
        st === 'waiting' && t.wait ? h('p', { class: 'ag-why' }, h('b', null, 'Needs you.'), ' It ' + (A.waitText ? A.waitText(t) : t.wait) + ' Answer on its page.') : '',
        st === 'approval' && t.ask ? h('p', { class: 'ag-why' }, h('b', null, 'Needs you.'), ' T3 is holding it until you allow ' + (t.ask.what || 'its next step') + '. Allow or deny it in T3.') : '',
        steps.length
          ? h('ol', { class: 'steps' }, ...steps.map((x) => h('li', { class: (x.live ? 'now' : '') + (x.error ? ' bad' : '') + (x.verb === 'You said' ? ' me' : '') }, h('b', null, x.verb), h('span', null, x.what || ''), h('i', null, x.live ? 'now' : x.error ? 'could not' : x.how || ''))))
          : '',
        h(
          'div',
          { class: 'hs-talk' },
          ...(msgs.length
            ? msgs.map((m) => {
                const text = String(m.text || '').trim();
                const cut = text.length > 1400 ? text.slice(0, 1400) + '…' : text;
                return h('div', { class: 'hs-msg ' + (m.who === 'me' ? 'me' : 'ai') }, h('b', null, m.who === 'me' ? 'You' : s.model || 'AI'), m.who !== 'me' && mdNodes ? h('div', { class: 'md' }, ...mdNodes(cut)) : h('p', null, cut));
              })
            : [h('p', { class: 'note' }, d ? (d.error ? '' : 'Nothing said in it yet.') : s.thread ? 'Reading its chat…' : 'It has no chat yet.')]),
          d && d.error ? h('p', { class: 'note' }, d.error) : '',
          d && d.busy && msgs.length && msgs[msgs.length - 1].who === 'me' ? h('p', { class: 'note' }, 'Working on it…') : '',
        ),
        h(
          'div',
          { class: 'ag-acts' },
          s.kind === 'task' && (live || st === 'paused') && t.group && A.pause ? h('button', { class: 'opt' + (st === 'paused' ? ' sel' : ''), title: st === 'paused' ? 'Let it go on' : 'Hold this one at its next browser step', onclick: () => A.pause(t) }, st === 'paused' ? 'Resume' : 'Pause') : '',
          s.kind === 'task' && (live || st === 'paused') && A.stop ? h('button', { class: 'opt stop', title: 'Stop this one. The others keep working', onclick: () => A.stop(t) }, 'Stop') : '',
          st === 'approval' && t.link && A.t3 ? h('button', { class: 'opt sel', title: 'Its chat in T3, where Allow once and Deny are', onclick: () => A.t3(t) }, 'Open in T3') : '',
          s.kind === 'task' && t.tab && A.focus ? h('button', { class: 'opt' + (st === 'waiting' ? ' sel' : ''), title: 'Go to the tab it works in', onclick: () => A.focus(t) }, 'Focus') : '',
          s.thread && onOpenFull ? h('button', { class: 'opt', title: 'The whole chat, full page (kani://ai)', onclick: () => onOpenFull(s) }, 'Open in full') : '',
          s.kind === 'task' && onOpenTasks ? h('button', { class: 'opt quiet', title: 'Its card in Tasks, with the live picture of its tab', onclick: () => onOpenTasks(t) }, 'In Tasks') : '',
          !s.live
            ? h('button', { class: 'opt quiet', title: 'Take it off this list (the chat stays in T3)', onclick: () => {
                dismissed.add(s.key);
                saveSet('kani-hub-dismissed', dismissed);
                openKey = '';
                renderTasks();
              } }, 'Dismiss')
            : '',
        ),
        s.thread
          ? h('div', { class: 'ag-steer' }, input, h('button', { title: 'Send (Enter)', onclick: () => {
              const text = input.value;
              input.value = '';
              steer(s, text);
            } }, 'Send'))
          : '',
      );
    };

    const renderTasks = () => {
      if (!visible()) return;
      const all = sessionList();
      const liveItems = all.filter((s) => s.live);
      const recentCount = all.length - liveItems.length;
      const shown = showAll ? all : liveItems;
      if (openKey && !all.some((s) => s.key === openKey)) openKey = '';
      const open = shown.find((s) => s.key === openKey) || null;
      const d = open ? detail.get(open.key) : null;
      const sig = JSON.stringify([
        showAll, all.length, openKey,
        shown.map((s) => [s.key, s.title, s.state, s.model, when(s.at)]),
        open && [d && d.messages, d && d.busy, d && d.error, open.task && [(open.task.steps || []).length, open.task.wait, (open.task.steps || []).slice(-1).map((x) => [x.verb, x.what, x.live, x.how, x.error]), !!open.task.tab]],
      ]);
      if (sig === drawn) return;
      drawn = sig;
      const liveN = liveItems.length;
      const idle = shown.filter((s) => !s.live);
      const head = h(
        'div',
        { class: 'hub-head' },
        h('span', null, 'Agents'),
        liveN ? h('i', null, liveN + ' live') : '',
        recentCount
          ? h('button', { title: showAll ? 'Hide finished sessions' : 'Show finished sessions', onclick: () => ((showAll = !showAll), renderTasks()) }, showAll ? 'Hide recent' : `Recent (${recentCount})`)
          : '',
        idle.length
          ? h('button', { title: 'Take the finished ones off this list (the chats stay in T3)', onclick: () => {
              for (const s of idle) dismissed.add(s.key);
              saveSet('kani-hub-dismissed', dismissed);
              renderTasks();
            } }, 'Clear done')
          : '',
        onOpenTasks ? h('button', { title: 'Start a task in Tasks', onclick: () => onOpenTasks() }, '+ New task') : '',
      );
      const at = document.activeElement;
      const had = at && tasksWrap.contains(at) && at.tagName === 'INPUT' ? at : null;
      tasksWrap.replaceChildren(
        head,
        ...(shown.length
          ? shown.map((s) => {
              const isOpen = s.key === openKey;
              return h(
                'section',
                { class: 'hs ' + s.state + (isOpen ? ' open' : '') },
                h(
                  'button',
                  { class: 'hs-row', title: s.title, onclick: () => {
                      openKey = isOpen ? '' : s.key;
                      renderTasks();
                      if (!isOpen) loadDetail(s);
                    } },
                  h('span', { class: 'ag-state' }, h('i'), A.label[s.state] || 'Done'),
                  h('span', { class: 'hs-title' }, s.title),
                  h('span', { class: 'hs-meta' }, [s.kind === 'task' ? 'Task' : 'Page chat', s.model, when(s.at)].filter(Boolean).join(' · ')),
                ),
                isOpen ? body(s) : '',
              );
            })
          : [h('p', { class: 'hint' }, recentCount ? 'No live agents right now.' : 'No tasks or page chats yet. Start one with + New task, or press Ctrl+E.')]),
      );
      if (had && had.isConnected) had.focus();
      // the open chat shows its latest words
      const talk = tasksWrap.querySelector('.hs-talk');
      if (talk) talk.scrollTop = talk.scrollHeight;
    };

    const renderDocs = () => {
      const q = query.trim().toLowerCase();
      const visibleBase = docsCache.filter((d) => !hiddenFolders.has(d.dir));
      const base = showRepo || q ? visibleBase : visibleBase.filter((d) => pinnedDocs.has(d.path) || !BOILERPLATE.test(d.name));

      const counts = new Map();
      for (const d of base) counts.set(d.dir, (counts.get(d.dir) || 0) + 1);
      const folders = [...counts.entries()].sort((a, b) => b[1] - a[1]);
      const folderNames = ['All', ...folders.map((x) => x[0])];
      if (!folderNames.includes(folder)) folder = 'All';

      const sel = h(
        'select',
        {
          style: 'background:var(--a2);color:var(--b);border:0;border-radius:6px;padding:4px 8px;font:inherit;font-size:12px;cursor:pointer;max-width:210px',
          onchange: (e) => {
            folder = e.target.value;
            renderDocs();
          },
        },
        h('option', { value: 'All', ...(folder === 'All' ? { selected: '' } : {}) }, `All folders (${base.length})`),
        ...folders.map(([f, n]) => h('option', { value: f, ...(folder === f ? { selected: '' } : {}) }, `${f} (${n})`)),
      );
      const hideBtn = folder !== 'All'
        ? h('button', {
            class: 'opt quiet',
            style: 'height:24px;padding:0 8px;font-size:11.5px',
            title: `Hide "${folder}" from Hub`,
            onclick: () => {
              hiddenFolders.add(folder);
              saveSet('kani-hub-hidden-folders', hiddenFolders);
              folder = 'All';
              renderDocs();
            },
          }, 'Hide folder')
        : '';
      const restoreBtn = hiddenFolders.size
        ? h('button', {
            class: 'opt quiet',
            style: 'height:24px;padding:0 8px;font-size:11.5px;margin-left:auto',
            title: 'Show all hidden folders again',
            onclick: () => {
              hiddenFolders.clear();
              saveSet('kani-hub-hidden-folders', hiddenFolders);
              renderDocs();
            },
          }, `Show ${hiddenFolders.size} hidden`)
        : '';
      folderBar.replaceChildren(sel, hideBtn, restoreBtn);

      const list = base
        .filter((d) => {
          if (folder !== 'All' && d.dir !== folder) return false;
          if (!q) return true;
          return d.name.toLowerCase().includes(q) || d.dir.toLowerCase().includes(q);
        })
        .sort((a, b) => {
          const ap = pinnedDocs.has(a.path) ? 1 : 0;
          const bp = pinnedDocs.has(b.path) ? 1 : 0;
          return bp - ap || b.mtime - a.mtime;
        });

      const docNodes = list.length
        ? list.map((d, i) => {
            const isPin = pinnedDocs.has(d.path);
            return h(
              'div',
              {
                style:
                  'display:flex;align-items:center;gap:8px;padding:7px 4px;cursor:pointer;' +
                  (i > 0 ? 'border-top:1px solid color-mix(in oklch, var(--b) 10%, transparent);' : ''),
                title: d.path + ' (Shift+click to open beside)',
                onclick: (e) => {
                  if (e.target.closest('.hub-pin')) return;
                  openDoc(d, e);
                },
              },
              h(
                'button',
                {
                  class: 'hub-pin',
                  title: isPin ? 'Unpin' : 'Pin to top',
                  style: `font-size:12px;flex:none;cursor:pointer;color:${isPin ? 'var(--c)' : 'inherit'};opacity:${isPin ? '1' : '.35'}`,
                  onclick: (e) => {
                    e.stopPropagation();
                    if (isPin) pinnedDocs.delete(d.path);
                    else pinnedDocs.add(d.path);
                    saveSet('kani-hub-pinned', pinnedDocs);
                    renderDocs();
                  },
                },
                isPin ? '★' : '☆'
              ),
              h('span', { style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;font-size:13px;flex:1;min-width:0' }, d.name),
              h('span', { style: 'font-size:11.5px;opacity:.55;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:110px' }, d.dir),
              h('span', { style: 'font-size:11px;opacity:.5;flex:none;font-variant-numeric:tabular-nums' }, ago(d.mtime))
            );
          })
        : [h('div', { style: 'opacity:.6;padding:10px 4px;font-size:13px' }, q ? 'No matching .md files' : 'No playbooks found (click Show repo docs to see READMEs)')];

      docsGrid.replaceChildren(...docNodes);
    };

    const render = () => {
      renderTasks();
      renderDocs();
    };

    const load = async () => {
      drawn = '';
      renderTasks();
      loadChats();
      mcpLoad();
      // the page chats are listed again every so often while Hub is on screen, and the MCP card asked again
      if (!chatsT)
        chatsT = setInterval(() => {
          if (!box.isConnected) return clearInterval(chatsT), (chatsT = 0);
          loadChats();
          mcpLoad();
        }, 10000);
      docsGrid.replaceChildren(h('div', { style: 'opacity:.6;padding:12px 4px;font-size:13px' }, 'Loading playbooks...'));
      try {
        docsCache = (await api.invoke('md:list')) || [];
      } catch {
        docsCache = [];
      }
      renderDocs();
    };

    return { box, load, render, sessions: renderTasks };
  }

  window.KaniHub = { create };
})();
