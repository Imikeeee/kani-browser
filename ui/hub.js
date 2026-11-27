// AI Dashboard / Hub module for Kani: live Agents & Tasks grid + Playbooks/Docs (.md) grid
// + drag-and-drop .md files directly onto the browser window.

(function () {
  // Global drag-and-drop for .md files onto Kani's chrome/window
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

  function create({ h, api, tasksAll, working, onOpenTasks, onOpenTab, onOpenDoc }) {
    const box = h('div', { class: 'tasks hub-wrap', hidden: '' });
    let docsCache = [];
    let query = '';
    let folder = 'All';

    const sectionTitle = (label, right) =>
      h(
        'div',
        { style: 'display:flex;justify-content:space-between;align-items:center;margin:12px 0 8px;font-size:11px;text-transform:uppercase;letter-spacing:.07em;opacity:.65' },
        h('span', null, label),
        right || null
      );

    const openDoc = (d, e) => {
      if (onOpenDoc) onOpenDoc(d.url, e);
      else api.send('nav:go', { text: d.url, newTab: true, beside: !!(e && e.shiftKey) });
    };

    const render = () => {
      const tasks = (tasksAll ? tasksAll() : []).slice(0, 6);
      const taskNodes = tasks.length
        ? tasks.map((t) => {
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
                  h('span', { style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, t.title || t.text || 'Task')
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
        : [h('div', { style: 'opacity:.55;font-size:12px;padding:4px 2px' }, 'No recent tasks yet. Press Ctrl+Shift+E to start one.')];

      // Folder filter buttons (top 7 folders by frequency)
      const counts = new Map();
      for (const d of docsCache) counts.set(d.dir, (counts.get(d.dir) || 0) + 1);
      const topFolders = ['All', ...[...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7).map((x) => x[0])];
      if (!topFolders.includes(folder)) folder = 'All';
      const folderBar = h(
        'div',
        { style: 'display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px' },
        ...topFolders.map((f) =>
          h(
            'button',
            {
              class: 'opt' + (folder === f ? ' sel' : ''),
              style: 'padding:3px 9px;font-size:11px;border-radius:6px',
              onclick: () => {
                folder = f;
                render();
              },
            },
            f
          )
        )
      );

      const q = query.trim().toLowerCase();
      const list = docsCache.filter((d) => {
        if (folder !== 'All' && d.dir !== folder) return false;
        if (!q) return true;
        return d.name.toLowerCase().includes(q) || d.dir.toLowerCase().includes(q);
      });

      const docNodes = list.length
        ? list.map((d) =>
            h(
              'button',
              {
                class: 'opt',
                style:
                  'display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;text-align:left;padding:10px 12px;gap:6px;border-radius:10px;min-height:62px;border:1px solid color-mix(in oklch, var(--b) 12%, transparent)',
                title: d.path + ' (Shift+click to open beside)',
                onclick: (e) => openDoc(d, e),
              },
              h('span', { style: 'width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500;font-size:13px' }, d.name),
              h(
                'div',
                { style: 'display:flex;justify-content:space-between;width:100%;font-size:11px;opacity:.62;gap:8px' },
                h('span', { style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, d.dir),
                h('span', { style: 'flex:none' }, ago(d.mtime))
              )
            )
          )
        : [h('div', { style: 'opacity:.6;padding:10px 4px;font-size:13px' }, q ? 'No matching .md files' : 'No .md files found')];

      const search = h('input', {
        value: query,
        placeholder: 'Filter .md playbooks & docs (click to open, Shift+click beside, or drop any .md onto Kani)...',
        style: 'width:100%;padding:8px 12px;border-radius:8px;background:var(--a2);margin-bottom:8px;user-select:text;font-size:13px',
        oninput: (e) => {
          query = e.target.value;
          render();
        },
      });

      const refreshBtn = h(
        'button',
        {
          style: 'font-size:11px;opacity:.8;cursor:pointer',
          onclick: () => load(),
        },
        'Refresh'
      );

      box.replaceChildren(
        sectionTitle('Agents & Tasks'),
        h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px;margin-bottom:16px' }, ...taskNodes),
        sectionTitle('Playbooks & Docs (.md)', refreshBtn),
        search,
        folderBar,
        h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px' }, ...docNodes)
      );
    };

    const load = async () => {
      box.replaceChildren(h('div', { style: 'opacity:.6;padding:12px 4px;font-size:13px' }, 'Loading AI Dashboard...'));
      try {
        docsCache = (await api.invoke('md:list')) || [];
      } catch {
        docsCache = [];
      }
      render();
    };

    return { box, load, render };
  }

  window.KaniHub = { create };
})();
