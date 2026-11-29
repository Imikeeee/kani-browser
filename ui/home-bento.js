// Kani Home v2 — Bento Command Center (Quick-Launch Logo Dock + 3-Column Frosted Glass Bento Grid)

(function () {
  const DOCK = [
    { name: 'X', url: 'https://x.com', domain: 'x.com', fallback: '𝕏' },
    { name: 'GitHub', url: 'https://github.com', domain: 'github.com', fallback: 'GH' },
    { name: 'Cloudflare', url: 'https://dash.cloudflare.com', domain: 'cloudflare.com', fallback: 'CF' },
    { name: 'Vercel', url: 'https://vercel.com', domain: 'vercel.com', fallback: '▲' },
    { name: 'fal.ai', url: 'https://fal.ai', domain: 'fal.ai', fallback: 'fal' },
    { name: 'The Grid', url: 'http://localhost:4200', domain: '', fallback: '⊞' },
    { name: 'LinkedIn', url: 'https://www.linkedin.com', domain: 'linkedin.com', fallback: 'in' },
    { name: 'YouTube', url: 'https://www.youtube.com', domain: 'youtube.com', fallback: '▶' },
    { name: 'Stockist', url: 'https://stockist.dev', domain: 'stockist.dev', fallback: 'S' },
  ];

  const ago = (ms) => {
    const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (s < 60) return 'now';
    if (s < 3600) return Math.round(s / 60) + 'm';
    if (s < 86400) return Math.round(s / 3600) + 'h';
    return Math.round(s / 86400) + 'd';
  };

  function create({ h, api, leaveTo, tasksAll, working, onOpenMail, onOpenHub, dockItems, onRemoveDock }) {
    const wrap = h('div', { class: 'hb-wrap' });
    const items = Array.isArray(dockItems) && dockItems.length ? dockItems : DOCK;

    // 1. Quick-launch logo dock
    const dock = h(
      'div',
      { class: 'hb-dock' },
      ...items.map((item) => {
        const iconBox = h('div', { class: 'hb-logo' });
        const dom = item.domain || (() => { try { return new URL(item.url).hostname; } catch { return ''; } })();
        const fb = item.fallback || (item.name || '?')[0].toUpperCase();
        if (dom && dom !== 'localhost') {
          const img = h('img', {
            src: `https://www.google.com/s2/favicons?domain=${dom}&sz=64`,
            alt: '',
            onerror: () => iconBox.replaceChildren(h('span', null, fb)),
          });
          iconBox.append(img);
        } else {
          iconBox.append(h('span', null, fb));
        }
        return h(
          'button',
          {
            class: 'hb-app',
            title: item.url + ' (Shift+click beside · right-click to unpin)',
            onclick: (e) => leaveTo(item.url, e),
            oncontextmenu: (e) => {
              if (!onRemoveDock) return;
              e.preventDefault();
              e.stopPropagation();
              onRemoveDock(item.url);
            },
          },
          iconBox,
          h('span', { class: 'hb-lbl' }, item.name)
        );
      })
    );

    // 2. Bento Grid (3 frosted glass cards)
    const mailBody = h('div', { class: 'hb-list' }, h('div', { class: 'hb-empty' }, 'Loading mail...'));
    const aiBody = h('div', { class: 'hb-list' }, h('div', { class: 'hb-empty' }, 'Loading playbooks...'));

    const mailCard = h(
      'div',
      { class: 'hb-card' },
      h(
        'div',
        { class: 'hb-head' },
        h('span', { class: 'hb-title' }, 'Mail'),
        h('button', { class: 'hb-act', onclick: () => onOpenMail && onOpenMail() }, 'Open · Ctrl+M')
      ),
      mailBody
    );

    const tasks = (tasksAll ? tasksAll() : []).slice(0, 2);
    const liveCount = tasks.filter((t) => working && working(t)).length;
    const aiCard = h(
      'div',
      { class: 'hb-card' },
      h(
        'div',
        { class: 'hb-head' },
        h('span', { class: 'hb-title' }, 'AI & Playbooks'),
        h(
          'button',
          { class: 'hb-act' + (liveCount ? ' live' : ''), onclick: () => onOpenHub && onOpenHub() },
          liveCount ? `● ${liveCount} live` : 'Hub · Ctrl+E'
        )
      ),
      aiBody
    );

    const localBody = h('div', { class: 'hb-list', style: 'max-height:210px;overflow-y:auto;padding-right:2px' }, h('div', { class: 'hb-empty' }, 'Checking localhost...'));
    let managingLocal = false;
    let localCache = [];
    const loadHidden = () => {
      try { return new Set(JSON.parse(localStorage.getItem('kani-local-hidden') || '[]')); } catch { return new Set(); }
    };
    const saveHidden = (s) => {
      try { localStorage.setItem('kani-local-hidden', JSON.stringify([...s])); } catch {}
    };
    const hiddenLocal = loadHidden();

    const manageBtn = h(
      'button',
      {
        class: 'hb-act',
        onclick: () => {
          managingLocal = !managingLocal;
          manageBtn.textContent = managingLocal ? 'Done' : 'Manage';
          renderLocal();
        },
      },
      'Manage'
    );

    const renderLocal = () => {
      if (!localCache.length) {
        localBody.replaceChildren(h('div', { class: 'hb-empty' }, 'No local projects found'));
        return;
      }
      if (managingLocal) {
        localBody.replaceChildren(
          ...localCache.map((s) => {
            const vis = !hiddenLocal.has(s.id);
            return h(
              'button',
              {
                class: 'hb-row',
                onclick: () => {
                  if (vis) hiddenLocal.add(s.id);
                  else hiddenLocal.delete(s.id);
                  saveHidden(hiddenLocal);
                  renderLocal();
                },
              },
              h('span', { class: 'hb-rname' }, (vis ? '✓ ' : '○ ') + s.name),
              h('span', { class: 'hb-rmeta' }, ':' + s.port)
            );
          })
        );
        return;
      }
      const shown = localCache.filter((s) => !hiddenLocal.has(s.id));
      if (!shown.length) {
        localBody.replaceChildren(h('div', { class: 'hb-empty' }, 'All hidden — click Manage'));
        return;
      }
      localBody.replaceChildren(
        ...shown.map((s) =>
          h(
            'div',
            { class: 'hb-row', style: 'cursor:pointer', onclick: (e) => { if (!e.target.closest('.hb-pwr')) leaveTo(s.url, e); } },
            h(
              'span',
              { class: 'hb-rname', style: 'display:flex;align-items:center;gap:6px' },
              h('i', { class: 'hb-dot', style: `margin:0;background:${s.on ? 'var(--c)' : 'color-mix(in oklch, var(--b) 28%, transparent)'}` }),
              s.name,
              h('span', { class: 'hb-rmeta', style: 'margin-left:2px' }, ':' + s.port)
            ),
            h(
              'button',
              {
                class: 'hb-act hb-pwr' + (s.on ? ' live' : ''),
                style: 'padding:1px 7px;font-size:10.5px',
                onclick: async (e) => {
                  e.stopPropagation();
                  const btn = e.currentTarget;
                  btn.textContent = s.on ? 'Stopping…' : 'Starting…';
                  await api.invoke('local:servers', { do: s.on ? 'stop' : 'start', id: s.id }).catch(() => {});
                  setTimeout(refreshLocal, s.on ? 600 : 1800);
                },
              },
              s.on ? 'Stop' : 'Start'
            )
          )
        )
      );
    };

    const refreshLocal = () => {
      api
        .invoke('local:servers')
        .then((res) => {
          localCache = Array.isArray(res) ? res : [];
          renderLocal();
        })
        .catch(() => {
          localBody.replaceChildren(h('div', { class: 'hb-empty' }, 'Could not check localhost'));
        });
    };

    const gridCard = h(
      'div',
      { class: 'hb-card' },
      h('div', { class: 'hb-head' }, h('span', { class: 'hb-title' }, 'Localhost'), manageBtn),
      localBody
    );
    refreshLocal();

    const bento = h('div', { class: 'hb-bento' }, mailCard, aiCard, gridCard);
    wrap.append(dock, bento);

    // Hydrate Mail asynchronously using Kani's cached inbox only (never block New Tab with live IMAP)
    Promise.all([
      api.invoke('mail', { do: 'accounts' }).catch(() => []),
      api.invoke('mail', { do: 'inbox', cached: true }).catch(() => null),
    ])
      .then(([accts, res]) => {
        accts = Array.isArray(accts) ? accts : [];
        const msgs = (res && res.messages) || [];
        if (!accts.length) {
          mailBody.replaceChildren(
            h('button', { class: 'hb-row', onclick: () => onOpenMail && onOpenMail() }, h('span', { class: 'hb-rname' }, 'Connect Gmail in Mail'), h('span', { class: 'hb-rmeta' }, 'Ctrl+M'))
          );
          return;
        }
        const nodes = [];
        for (const a of accts.slice(0, 2)) {
          const mine = msgs.filter((m) => m.acct === a.id).slice(0, 2);
          const unread = msgs.filter((m) => m.acct === a.id && !m.seen).length;
          nodes.push(
            h(
              'div',
              { class: 'hb-acct' },
              h(
                'div',
                { class: 'hb-acct-top' },
                h('span', null, h('i', { class: 'hb-dot', style: `background:${a.color || 'var(--c)'}` }), a.label || a.name || a.email || 'Mail'),
                unread ? h('span', { class: 'hb-cnt' }, String(unread)) : null
              ),
              ...(mine.length
                ? mine.map((m) =>
                    h(
                      'button',
                      { class: 'hb-msg', onclick: () => onOpenMail && onOpenMail() },
                      h('b', null, (m.from || '').split('<')[0].trim() || 'Mail'),
                      ' · ' + (m.subject || '(no subject)')
                    )
                  )
                : [h('div', { class: 'hb-empty' }, 'All caught up')])
            )
          );
        }
        mailBody.replaceChildren(...nodes);
      })
      .catch(() => {
        mailBody.replaceChildren(
          h('button', { class: 'hb-row', onclick: () => onOpenMail && onOpenMail() }, h('span', { class: 'hb-rname' }, 'Open Mail inbox'), h('span', { class: 'hb-rmeta' }, 'Ctrl+M'))
        );
      });

    // Hydrate AI & Playbooks asynchronously
    api
      .invoke('md:list')
      .then((docs) => {
        const nodes = [];
        for (const t of tasks) {
          const live = working && working(t);
          nodes.push(
            h(
              'button',
              { class: 'hb-row', onclick: () => onOpenHub && onOpenHub() },
              h('span', { class: 'hb-rname' }, (live ? '● ' : '✦ ') + (t.title || t.text || 'AI Task')),
              h('span', { class: 'hb-rmeta' }, live ? 'live' : t.modelLabel || 'done')
            )
          );
        }
        for (const d of (docs || []).slice(0, Math.max(2, 4 - nodes.length))) {
          nodes.push(
            h(
              'button',
              { class: 'hb-row', title: d.path, onclick: (e) => leaveTo(d.url, e) },
              h('span', { class: 'hb-rname' }, d.name),
              h('span', { class: 'hb-rmeta' }, ago(d.mtime))
            )
          );
        }
        aiBody.replaceChildren(...(nodes.length ? nodes : [h('div', { class: 'hb-empty' }, 'No recent playbooks yet')]));
      })
      .catch(() => {
        aiBody.replaceChildren(h('div', { class: 'hb-empty' }, 'Open AI Hub (Ctrl+E)'));
      });

    return wrap;
  }

  window.KaniHomeBento = { create, DEFAULT_DOCK: DOCK };
})();
