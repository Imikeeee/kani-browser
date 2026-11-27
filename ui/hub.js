// AI Hub module for Kani: live Agents & Tasks overview + Playbooks/Docs (.md) launcher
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
        window.api.send('nav:go', { url: p, newTab: true });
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

  function create({ h, api, tasksAll, working, onOpenTasks, onOpenTab }) {
    const box = h('div', { class: 'tasks', hidden: '' });
    let docsCache = [];
    let query = '';

    const sectionTitle = (label, right) =>
      h(
        'div',
        { style: 'display:flex;justify-content:space-between;align-items:center;margin:10px 0 6px;font-size:11px;text-transform:uppercase;letter-spacing:.06em;opacity:.65' },
        h('span', null, label),
        right || null
      );

    const render = () => {
      const tasks = (tasksAll ? tasksAll() : []).slice(0, 5);
      const taskNodes = tasks.length
        ? tasks.map((t) => {
            const live = working ? working(t) : false;
            const model = t.modelLabel || t.model || 'Claude';
            const group = t.groupLabel || '';
            return h(
              'div',
              {
                style:
                  'display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:8px;background:var(--a2);border:1px solid color-mix(in oklch, var(--b) 10%, transparent)',
              },
              h(
                'div',
                { style: 'min-width:0;flex:1' },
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
                  { style: 'font-size:11px;opacity:.65;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' },
                  [model, group, live ? 'working' : t.state || 'done'].filter(Boolean).join(' · ')
                )
              ),
              h(
                'div',
                { style: 'display:flex;gap:4px;flex:none' },
                t.tab && onOpenTab
                  ? h('button', { class: 'opt', style: 'padding:3px 7px;font-size:11px', onclick: () => onOpenTab(t.tab) }, 'Tab')
                  : null,
                onOpenTasks
                  ? h('button', { class: 'opt', style: 'padding:3px 7px;font-size:11px', onclick: () => onOpenTasks(t) }, 'View')
                  : null
              )
            );
          })
        : [h('div', { style: 'opacity:.55;font-size:12px;padding:4px 2px' }, 'No recent tasks yet. Press Ctrl+Shift+E to start one.')];

      const q = query.trim().toLowerCase();
      const list = q ? docsCache.filter((d) => d.name.toLowerCase().includes(q) || d.dir.toLowerCase().includes(q)) : docsCache;
      const docNodes = list.length
        ? list.map((d) =>
            h(
              'button',
              {
                class: 'opt',
                style: 'display:flex;justify-content:space-between;align-items:center;width:100%;text-align:left;padding:7px 10px;gap:8px',
                title: d.path,
                onclick: () => api.send('nav:go', { url: d.url, newTab: true }),
              },
              h('span', { style: 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500' }, d.name),
              h('span', { style: 'opacity:.6;font-size:12px;flex:none' }, d.dir + ' · ' + ago(d.mtime))
            )
          )
        : [h('div', { style: 'opacity:.6;padding:10px 4px;font-size:13px' }, q ? 'No matching .md files' : 'No .md files found')];

      const search = h('input', {
        value: query,
        placeholder: 'Filter .md playbooks & docs (or drop any .md onto Kani)...',
        style: 'width:100%;padding:8px 10px;border-radius:8px;background:var(--a2);margin-bottom:6px;user-select:text;font-size:13px',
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
        h('div', { style: 'display:flex;flex-direction:column;gap:5px;margin-bottom:14px' }, ...taskNodes),
        sectionTitle('Playbooks & Docs (.md)', refreshBtn),
        search,
        h('div', { style: 'display:flex;flex-direction:column;gap:4px' }, ...docNodes)
      );
    };

    const load = async () => {
      box.replaceChildren(h('div', { style: 'opacity:.6;padding:12px 4px;font-size:13px' }, 'Loading Hub...'));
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
