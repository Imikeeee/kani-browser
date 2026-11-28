// AI Dashboard / Hub module for Kani:
// - Persistent search bar (never loses focus on keystroke)
// - Dismissible Agents & Tasks cards (✕ + Clear done)
// - Clean Playbooks & Docs grid (hides boilerplate README/HANDOFF/VERIFY by default, with toggle + ★ Pin)
// - Drag-and-drop .md files directly onto the browser window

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

  function create({ h, api, tasksAll, working, onOpenTasks, onOpenTab, onOpenDoc }) {
    const box = h('div', { class: 'tasks hub-wrap', hidden: '' });
    let docsCache = [];
    let query = '';
    let folder = 'All';
    let showRepo = false;
    const dismissed = loadSet('kani-hub-dismissed');
    const pinnedDocs = loadSet('kani-hub-pinned');

    const tasksWrap = h('div', { style: 'margin-bottom:14px' });
    const folderBar = h('div', { style: 'display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px' });
    const docsGrid = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px' });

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

    box.replaceChildren(tasksWrap, docsHead, search, folderBar, docsGrid);

    const openDoc = (d, e) => {
      if (onOpenDoc) onOpenDoc(d.url, e);
      else api.send('nav:go', { text: d.url, newTab: true, beside: !!(e && e.shiftKey) });
    };

    const taskKey = (t) => t.id || t.thread || (t.title || t.text || '').slice(0, 60);

    const renderTasks = () => {
      const all = (tasksAll ? tasksAll() : []).filter((t) => (working && working(t)) || !dismissed.has(taskKey(t)));
      const shown = all.slice(0, 6);
      const hasDone = shown.some((t) => !(working && working(t)));
      const clearBtn = hasDone
        ? h(
            'button',
            {
              style: 'font-size:11px;opacity:.75;cursor:pointer',
              onclick: () => {
                for (const t of shown) if (!(working && working(t))) dismissed.add(taskKey(t));
                saveSet('kani-hub-dismissed', dismissed);
                renderTasks();
              },
            },
            'Clear done'
          )
        : null;

      const head = h(
        'div',
        { style: 'display:flex;justify-content:space-between;align-items:center;margin:12px 0 8px;font-size:11px;text-transform:uppercase;letter-spacing:.07em;opacity:.65' },
        h('span', null, 'Agents & Tasks'),
        clearBtn
      );

      const nodes = shown.length
        ? shown.map((t) => {
            const live = working ? working(t) : false;
            const model = t.modelLabel || t.model || 'Claude';
            const group = t.groupLabel || '';
            return h(
              'div',
              {
                style:
                  'display:flex;flex-direction:column;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:10px;background:var(--a2);border:1px solid color-mix(in oklch, var(--b) 10%, transparent)',
              },
              h(
                'div',
                { style: 'min-width:0' },
                h(
                  'div',
                  { style: 'display:flex;align-items:center;gap:6px;font-size:13px;font-weight:500' },
                  h('span', {
                    style: `width:7px;height:7px;border-radius:50%;flex:none;background:${live ? 'var(--c)' : 'color-mix(in oklch, var(--b) 35%, transparent)'}`,
                  }),
                  h('span', { style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1' }, t.title || t.text || 'Task'),
                  !live
                    ? h(
                        'button',
                        {
                          title: 'Dismiss task',
                          style: 'font-size:12px;opacity:.5;padding:0 4px;cursor:pointer',
                          onclick: () => {
                            dismissed.add(taskKey(t));
                            saveSet('kani-hub-dismissed', dismissed);
                            renderTasks();
                          },
                        },
                        '✕'
                      )
                    : null
                ),
                h(
                  'div',
                  { style: 'font-size:11px;opacity:.65;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' },
                  [model, group, live ? 'working' : t.state || 'done'].filter(Boolean).join(' · ')
                )
              ),
              h(
                'div',
                { style: 'display:flex;gap:6px;justify-content:flex-end' },
                t.tab && onOpenTab
                  ? h('button', { class: 'opt', style: 'padding:3px 8px;font-size:11px', onclick: () => onOpenTab(t.tab) }, 'Open tab')
                  : null,
                onOpenTasks
                  ? h('button', { class: 'opt', style: 'padding:3px 8px;font-size:11px', onclick: () => onOpenTasks(t) }, 'View')
                  : null
              )
            );
          })
        : [h('div', { style: 'opacity:.55;font-size:12px;padding:4px 2px' }, 'No active tasks. Press Ctrl+Shift+E to start one.')];

      tasksWrap.replaceChildren(
        head,
        h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px' }, ...nodes)
      );
    };

    const renderDocs = () => {
      const q = query.trim().toLowerCase();
      const base = showRepo || q ? docsCache : docsCache.filter((d) => pinnedDocs.has(d.path) || !BOILERPLATE.test(d.name));

      const counts = new Map();
      for (const d of base) counts.set(d.dir, (counts.get(d.dir) || 0) + 1);
      const topFolders = ['All', ...[...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7).map((x) => x[0])];
      if (!topFolders.includes(folder)) folder = 'All';

      folderBar.replaceChildren(
        ...topFolders.map((f) =>
          h(
            'button',
            {
              class: 'opt' + (folder === f ? ' sel' : ''),
              style: 'padding:3px 9px;font-size:11px;border-radius:6px',
              onclick: () => {
                folder = f;
                renderDocs();
              },
            },
            f
          )
        )
      );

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
        ? list.map((d) => {
            const isPin = pinnedDocs.has(d.path);
            return h(
              'div',
              {
                class: 'opt',
                style:
                  'display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;text-align:left;padding:10px 12px;gap:6px;border-radius:10px;min-height:62px;border:1px solid ' +
                  (isPin ? 'color-mix(in oklch, var(--c) 45%, transparent)' : 'color-mix(in oklch, var(--b) 12%, transparent)') +
                  ';cursor:pointer',
                title: d.path + ' (Shift+click to open beside)',
                onclick: (e) => {
                  if (e.target.closest('.hub-pin')) return;
                  openDoc(d, e);
                },
              },
              h(
                'div',
                { style: 'display:flex;align-items:center;justify-content:space-between;width:100%;gap:6px' },
                h('span', { style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;font-size:13px' }, d.name),
                h(
                  'button',
                  {
                    class: 'hub-pin',
                    title: isPin ? 'Unpin' : 'Pin to top',
                    style: `font-size:12px;flex:none;cursor:pointer;color:${isPin ? 'var(--c)' : 'inherit'};opacity:${isPin ? '1' : '.4'}`,
                    onclick: (e) => {
                      e.stopPropagation();
                      if (isPin) pinnedDocs.delete(d.path);
                      else pinnedDocs.add(d.path);
                      saveSet('kani-hub-pinned', pinnedDocs);
                      renderDocs();
                    },
                  },
                  isPin ? '★' : '☆'
                )
              ),
              h(
                'div',
                { style: 'display:flex;justify-content:space-between;width:100%;font-size:11px;opacity:.62;gap:8px' },
                h('span', { style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, d.dir),
                h('span', { style: 'flex:none' }, ago(d.mtime))
              )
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
      renderTasks();
      docsGrid.replaceChildren(h('div', { style: 'opacity:.6;padding:12px 4px;font-size:13px' }, 'Loading playbooks...'));
      try {
        docsCache = (await api.invoke('md:list')) || [];
      } catch {
        docsCache = [];
      }
      renderDocs();
    };

    return { box, load, render };
  }

  window.KaniHub = { create };
})();
