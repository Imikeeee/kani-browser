// The AI setup wizard: connect DeepSeek, OpenRouter, Groq, a local server (Ollama, LM Studio, llama.cpp, vLLM),
// OpenCode, or any OpenAI-compatible endpoint, and make it what the panel talks to. It is a page of its own so the
// panel stays small; the main process keeps the keys (providers.js) and the engine is ai.js.
// Opened from Settings > AI, the first-run prompt, or window.KaniAI.open().
(() => {
  const api = window.api;
  if (!api) return;
  const el = (tag, props, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) n.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) n.append(kid);
    return n;
  };
  const css = `
  #kai { position: fixed; inset: 0; z-index: 9999; display: grid; place-items: center; padding: 24px;
    background: color-mix(in oklch, var(--a) 72%, transparent); backdrop-filter: blur(7px); }
  .kai-card { width: min(760px, 100%); max-height: 100%; overflow: auto; color: var(--b);
    background: color-mix(in oklch, var(--a) 90%, var(--b)); border: 1px solid color-mix(in oklch, var(--b) 20%, transparent);
    border-radius: 18px; box-shadow: 0 28px 90px rgba(0,0,0,.5); }
  .kai-head { display: flex; align-items: center; gap: 12px; padding: 18px 22px; border-bottom: 1px solid color-mix(in oklch, var(--b) 14%, transparent); }
  .kai-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--c); box-shadow: 0 0 0 4px color-mix(in oklch, var(--c) 18%, transparent); flex: none; }
  .kai-title { font-family: Bahnschrift, 'Segoe UI Variable Display', 'Segoe UI', sans-serif; font-size: 19px; font-weight: 600; }
  .kai-sub { color: var(--b2); font-size: 12.5px; margin-top: 2px; }
  .kai-x { margin-left: auto; width: 30px; height: 30px; border-radius: 8px; color: var(--b2); font-size: 20px; line-height: 1; }
  .kai-x:hover { background: var(--a2); color: var(--b); }
  .kai-body { padding: 18px 22px 8px; }
  .kai-foot { display: flex; align-items: center; gap: 8px; padding: 14px 22px 20px; }
  .kai-foot .kai-grow { flex: 1; }
  .kai-btn { padding: 9px 14px; border-radius: 9px; font-size: 13px; font-weight: 550; color: var(--b);
    background: color-mix(in oklch, var(--b) 10%, transparent); }
  .kai-btn:hover { background: color-mix(in oklch, var(--b) 17%, transparent); }
  .kai-btn.pri { background: var(--c); color: color-mix(in oklch, var(--a) 80%, #000); }
  .kai-btn.pri:hover { filter: brightness(1.06); }
  .kai-btn.ghost { background: none; color: var(--b2); }
  .kai-btn:disabled { opacity: .45; pointer-events: none; }
  .kai-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .kai-pick { text-align: left; padding: 14px; border-radius: 12px; color: var(--b);
    background: color-mix(in oklch, var(--a) 80%, var(--b)); border: 1px solid color-mix(in oklch, var(--b) 15%, transparent); }
  .kai-pick:hover { border-color: color-mix(in oklch, var(--c) 55%, transparent); background: color-mix(in oklch, var(--c) 9%, var(--a2)); }
  .kai-pick b { display: flex; align-items: center; gap: 8px; font-size: 14px; }
  .kai-pick span { display: block; margin-top: 5px; color: var(--b2); font-size: 12px; line-height: 1.45; }
  .kai-tag { margin-left: auto; font-size: 10.5px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase;
    color: var(--c); background: color-mix(in oklch, var(--c) 14%, transparent); padding: 2px 7px; border-radius: 999px; }
  .kai-list { display: grid; gap: 8px; margin-bottom: 16px; }
  .kai-row { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 10px;
    background: color-mix(in oklch, var(--a) 78%, var(--b)); border: 1px solid color-mix(in oklch, var(--b) 12%, transparent); }
  .kai-row .kai-on { color: var(--c); font-size: 11px; font-weight: 600; }
  .kai-row .kai-grow { flex: 1; min-width: 0; }
  .kai-row b { font-size: 13.5px; }
  .kai-row i { display: block; color: var(--b2); font-style: normal; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .kai-lab { display: block; font-size: 12px; font-weight: 600; color: var(--b2); margin: 14px 0 6px; }
  .kai-in, .kai-sel { width: 100%; padding: 10px 12px; border-radius: 9px; font-size: 13.5px; color: var(--b);
    background: color-mix(in oklch, var(--a) 74%, var(--b)); border: 1px solid color-mix(in oklch, var(--b) 18%, transparent); }
  .kai-in:focus, .kai-sel:focus { border-color: color-mix(in oklch, var(--c) 65%, transparent); }
  .kai-sel { appearance: auto; }
  .kai-hint { margin-top: 6px; color: var(--b2); font-size: 12px; line-height: 1.45; }
  .kai-inline { display: flex; align-items: center; gap: 8px; }
  .kai-inline .kai-in { flex: 1; }
  .kai-check { display: flex; align-items: center; gap: 8px; margin-top: 12px; font-size: 13px; color: var(--b2); }
  .kai-check input { width: 16px; height: 16px; accent-color: var(--c); }
  .kai-note { margin-top: 12px; padding: 10px 12px; border-radius: 9px; font-size: 12.5px; line-height: 1.45; }
  .kai-note.ok { color: var(--c); background: color-mix(in oklch, var(--c) 12%, transparent); }
  .kai-note.bad { color: #ff8f8f; background: rgba(255,90,90,.12); }
  .kai-note.info { color: var(--b2); background: color-mix(in oklch, var(--b) 8%, transparent); }
  .kai-step { display: flex; gap: 6px; margin-left: auto; }
  .kai-step i { width: 6px; height: 6px; border-radius: 50%; background: color-mix(in oklch, var(--b) 25%, transparent); }
  .kai-step i.on { background: var(--c); }
  .kai-done { text-align: center; padding: 18px 8px 10px; }
  .kai-done .kai-big { font-size: 34px; color: var(--c); }
  .kai-done h3 { font-size: 18px; margin: 8px 0 6px; }
  .kai-done p { color: var(--b2); font-size: 13px; line-height: 1.5; }
  @media (max-width: 560px) { .kai-grid { grid-template-columns: 1fr; } }
  `;
  const style = el('style', { text: css });
  document.head.append(style);

  let overlay = null;
  let st = { step: 0, preset: null, draft: {}, models: [], test: null, providers: [], active: '', loading: false, err: '', busy: '' };

  // Native page views sit above this window's own page, so the pages are hidden (and frozen into pictures) while
  // the wizard is open. ui.js owns that; if it is not there yet, the raw channel still hides them.
  const cover = (on) => {
    try {
      if (window.KaniCover) window.KaniCover[on ? 'on' : 'off']('ai-setup');
      else api.send('ui:cover', on);
    } catch {}
  };

  const close = () => {
    if (overlay) overlay.remove();
    overlay = null;
    cover(false);
    document.removeEventListener('keydown', esc, true);
  };
  const esc = (e) => {
    if (e.key === 'Escape' && overlay) {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };
  const openWizard = async (opts = {}) => {
    st = { step: opts.provider ? 1 : 0, preset: null, draft: {}, models: [], test: null, providers: [], active: '', loading: false, err: '', busy: '' };
    if (overlay) close();
    overlay = el('div', { id: 'kai', role: 'dialog', 'aria-label': 'Connect an AI' });
    document.body.append(overlay);
    cover(true);
    document.addEventListener('keydown', esc, true);
    await refresh();
    if (opts.provider) await edit(opts.provider);
    render();
  };
  const refresh = async () => {
    try {
      const r = await api.invoke('ai:providers');
      if (r) {
        st.providers = r.providers || [];
        st.presets = r.presets || [];
        st.active = r.active || '';
      }
    } catch {}
  };
  const edit = async (id) => {
    const p = st.providers.find((x) => x.id === id);
    if (!p) return;
    st.draft = { id: p.id, preset: p.kind === 'opencode' ? 'opencode' : 'custom', name: p.name, kind: p.kind, baseUrl: p.baseUrl, model: p.model, models: p.models, context: p.context, image: p.image, needsKey: p.needsKey, local: p.local };
    st.models = p.models || [];
    st.step = 1;
  };
  const pick = (preset) => {
    st.preset = preset;
    st.models = [...(preset.models || [])];
    st.draft = {
      preset: preset.id,
      name: preset.name,
      kind: preset.kind,
      baseUrl: preset.baseUrl,
      model: (preset.models || [])[0] || '',
      models: [...(preset.models || [])],
      context: preset.context,
      image: preset.image,
      needsKey: preset.needsKey,
      local: preset.local,
    };
    st.test = null;
    st.err = '';
    st.step = 1;
    render();
  };

  const found = async () => {
    st.busy = 'models';
    render();
    try {
      const r = await api.invoke('ai:modelsDraft', st.draft);
      if (r && r.models) {
        st.models = r.models;
        if (!st.draft.model) st.draft.model = st.models[0] || '';
        st.note = r.models.length ? `Found ${r.models.length} model${r.models.length === 1 ? '' : 's'}.` : 'Connected, but it lists no models. Type one below.';
      } else st.note = (r && r.error) || 'Could not list the models.';
    } catch (e) {
      st.note = String(e.message || e);
    }
    st.busy = '';
    render();
  };

  const tryTest = async () => {
    st.busy = 'test';
    st.err = '';
    st.note = '';
    render();
    try {
      const r = await api.invoke('ai:testDraft', st.draft);
      st.test = r;
      if (r && r.ok) {
        st.models = r.models && r.models.length ? r.models : st.models;
        if (r.model) st.draft.model = r.model;
        if (!st.draft.model) st.draft.model = st.models[0] || '';
        if (st.draft.alsoTasks == null) st.draft.alsoTasks = true;
        st.step = 2;
      } else st.err = (r && r.error) || 'Could not connect.';
    } catch (e) {
      st.err = String(e.message || e);
    }
    st.busy = '';
    render();
  };

  const save = async () => {
    st.busy = 'save';
    st.err = '';
    render();
    try {
      const body = { ...st.draft, models: st.models, model: st.draft.model || st.models[0] || '', active: true };
      const r = await api.invoke('ai:save', body);
      if (!r || r.error) {
        st.err = (r && r.error) || 'Could not save.';
        st.busy = '';
        return render();
      }
      if (st.draft.alsoTasks) await api.invoke('ai:active', { provider: r.provider.id, model: body.model, task: true });      st.saved = r.provider;
      st.step = 3;
      window.dispatchEvent(new CustomEvent('kani-ai-changed'));
    } catch (e) {
      st.err = String(e.message || e);
    }
    st.busy = '';
    render();
  };

  const remove = async (p) => {
    st.busy = 'remove:' + p.id;
    render();
    try {
      await api.invoke('ai:remove', p.id);
      await refresh();
      window.dispatchEvent(new CustomEvent('kani-ai-changed'));
    } catch {}
    st.busy = '';
    render();
  };

  function header(title, sub) {
    return el(
      'div',
      { class: 'kai-head' },
      el('span', { class: 'kai-dot' }),
      el('div', null, el('div', { class: 'kai-title', text: title }), sub ? el('div', { class: 'kai-sub', text: sub }) : null),
      el('div', { class: 'kai-step' }, [0, 1, 2].map((i) => el('i', { class: i <= Math.min(st.step, 2) ? 'on' : '' }))),
      el('button', { class: 'kai-x', title: 'Close', onclick: close }, '×'),
    );
  }

  function chooseView() {
    const body = el('div', { class: 'kai-body' });
    if (st.providers.length) {
      body.append(el('div', { class: 'kai-lab', text: 'Connected' }));
      body.append(
        el(
          'div',
          { class: 'kai-list' },
          ...st.providers.map((p) =>
            el(
              'div',
              { class: 'kai-row' },
              el('div', { class: 'kai-grow' }, el('b', null, p.name, st.active === p.id ? el('span', { class: 'kai-on' }, '  in use') : ''), el('i', { text: (p.kind === 'opencode' ? 'OpenCode' : p.baseUrl || 'OpenAI-compatible') + (p.model ? '  ·  ' + p.model : '') })),
              el('button', { class: 'kai-btn', onclick: async () => { await api.invoke('ai:active', { provider: p.id, model: p.model || (p.models || [])[0] || '' }); await refresh(); render(); window.dispatchEvent(new CustomEvent('kani-ai-changed')); } }, st.active === p.id ? 'Using' : 'Use'),
              el('button', { class: 'kai-btn ghost', onclick: () => edit(p.id).then(render) }, 'Edit'),
              el('button', { class: 'kai-btn ghost', onclick: () => remove(p) }, 'Remove'),
            ),
          ),
        ),
      );
      body.append(el('div', { class: 'kai-lab', text: 'Connect another' }));
    }
    body.append(
      el(
        'div',
        { class: 'kai-grid' },
        ...(st.presets || []).map((p) =>
          el(
            'button',
            { class: 'kai-pick', onclick: () => pick(p) },
            el('b', null, p.name, el('span', { class: 'kai-tag' }, p.kind === 'opencode' ? 'Agent' : p.local ? 'Local' : 'Cloud')),
            el('span', { text: p.hint }),
          ),
        ),
      ),
    );
    return [
      header('Connect an AI', 'The panel and its tasks can use any of these. Your key stays on this PC.'),
      body,
      el(
        'div',
        { class: 'kai-foot' },
        el('span', { class: 'kai-grow' }),
        el('button', { class: 'kai-btn ghost', onclick: close }, 'Keep Claude Code'),
        el('button', { class: 'kai-btn ghost', onclick: close }, 'Skip for now'),
      ),
    ];
  }

  function connectView() {
    const d = st.draft;
    const opencode = d.kind === 'opencode';
    const body = el('div', { class: 'kai-body' });
    const field = (label, input, hint) => el('div', null, el('label', { class: 'kai-lab', text: label }), input, hint ? el('div', { class: 'kai-hint', text: hint }) : null);
    const inp = (key, props = {}) => el('input', { class: 'kai-in', value: d[key] == null ? '' : d[key], oninput: (e) => (d[key] = e.target.value), ...props });
    body.append(field('Name', inp('name', { placeholder: 'DeepSeek' })));
    if (!opencode) {
      body.append(field('Base URL', inp('baseUrl', { placeholder: 'https://api.deepseek.com/v1', spellcheck: 'false' }), 'Everything before /chat/completions. Usually ends in /v1.'));
      body.append(
        field(
          'API key',
          el('input', { class: 'kai-in', type: 'password', value: '', placeholder: d.id && st.providers.find((p) => p.id === d.id)?.hasKey ? 'A key is saved. Type another to replace it.' : d.needsKey === false ? 'Not needed for a local server' : 'sk-…', oninput: (e) => (d.key = e.target.value), spellcheck: 'false', autocomplete: 'off' }),
          'Stored in Kani’s profile, encrypted with your system keyring when there is one. Never sent to a page.',
        ),
      );
    } else {
      body.append(el('div', { class: 'kai-note info' }, 'OpenCode uses the models and sign-in already on this PC. It can use only Kani’s browser tools, never files or a shell.'));
    }
    const modelInput = el('input', { class: 'kai-in', value: d.model || '', placeholder: 'deepseek-chat', oninput: (e) => (d.model = e.target.value), spellcheck: 'false' });
    const modelSelect = st.models.length
      ? el('select', { class: 'kai-sel', onchange: (e) => (d.model = e.target.value) }, ...st.models.map((m) => el('option', { value: m, selected: m === d.model }, m)))
      : null;
    body.append(field('Model', el('div', { class: 'kai-inline' }, modelSelect || modelInput, el('button', { class: 'kai-btn', onclick: found, disabled: st.busy === 'models' }, st.busy === 'models' ? 'Finding…' : 'Find models')), st.models.length ? 'Pick one, or type another.' : 'Type the model name, or use Find models.'));
    if (st.models.length && d.model && !st.models.includes(d.model)) body.append(el('div', { class: 'kai-hint', text: 'Typed model: ' + d.model + ' (not in the list; it will still be used).' }));
    body.append(
      field(
        'Context window',
        el('input', { class: 'kai-in', type: 'number', min: '1024', value: d.context || 128000, oninput: (e) => (d.context = Number(e.target.value) || 0) }),
        'Only used for the “how full” line. Leave the default if you are not sure.',
      ),
    );
    body.append(el('label', { class: 'kai-check' }, el('input', { type: 'checkbox', checked: d.image ? '' : null, onchange: (e) => (d.image = e.target.checked) }), 'This model can see pictures (send screenshots of the page)'));
    if (st.note) body.append(el('div', { class: 'kai-note info', text: st.note }));
    if (st.err) body.append(el('div', { class: 'kai-note bad', text: st.err }));
    return [
      header('Connect ' + (d.name || 'an AI'), opencode ? 'OpenCode on this PC' : d.baseUrl || 'OpenAI-compatible endpoint'),
      body,
      el(
        'div',
        { class: 'kai-foot' },
        el('button', { class: 'kai-btn ghost', onclick: () => ((st.step = 0), render()) }, 'Back'),
        el('span', { class: 'kai-grow' }),
        el('button', { class: 'kai-btn pri', onclick: tryTest, disabled: st.busy === 'test' }, st.busy === 'test' ? 'Connecting…' : 'Test connection'),
      ),
    ];
  }

  function readyView() {
    const d = st.draft;
    const body = el('div', { class: 'kai-body' });
    body.append(el('div', { class: 'kai-note ok', text: 'Connected to ' + (d.kind === 'opencode' ? 'OpenCode' : d.name) + (st.test && st.test.note ? '. ' + st.test.note : '.') }));
    if (st.models.length > 1) {
      body.append(el('label', { class: 'kai-lab', text: 'Default model' }));
      body.append(el('select', { class: 'kai-sel', onchange: (e) => (d.model = e.target.value) }, ...st.models.map((m) => el('option', { value: m, selected: m === (d.model || st.models[0]) }, m))));
    } else if (st.models.length === 1) {
      body.append(el('label', { class: 'kai-lab', text: 'Model' }));
      body.append(el('div', { class: 'kai-note info', text: st.models[0] }));
    }
    if (!st.models.length && !d.model) body.append(el('div', { class: 'kai-note bad', text: 'No model was listed. Go back and type one.' }));
    body.append(el('label', { class: 'kai-check' }, el('input', { type: 'checkbox', checked: d.alsoTasks !== false ? '' : null, onchange: (e) => (d.alsoTasks = e.target.checked) }), 'Also use it for tasks (Ctrl+Shift+E)'));
    body.append(el('div', { class: 'kai-hint', text: 'You can connect more later from Settings, then AI.' }));
    if (st.err) body.append(el('div', { class: 'kai-note bad', text: st.err }));
    return [
      header('Ready', 'One more click and the panel uses it.'),
      body,
      el(
        'div',
        { class: 'kai-foot' },
        el('button', { class: 'kai-btn ghost', onclick: () => ((st.step = 1), render()) }, 'Back'),
        el('span', { class: 'kai-grow' }),
        el('button', { class: 'kai-btn pri', onclick: save, disabled: st.busy === 'save' }, st.busy === 'save' ? 'Saving…' : 'Use this AI'),
      ),
    ];
  }

  function doneView() {
    const p = st.saved || {};
    return [
      header('Connected', p.name || 'AI'),
      el(
        'div',
        { class: 'kai-body' },
        el(
          'div',
          { class: 'kai-done' },
          el('div', { class: 'kai-big' }, '✓'),
          el('h3', { text: (p.name || 'Your AI') + ' is ready' }),
          el('p', { text: 'Press Ctrl+E to ask it about this page, or Ctrl+Shift+E to give it a task. The model picker under the message box switches between this and Claude Code.' }),
        ),
      ),
      el(
        'div',
        { class: 'kai-foot' },
        el('button', { class: 'kai-btn ghost', onclick: () => ((st.step = 0), render()) }, 'Connect another'),
        el('span', { class: 'kai-grow' }),
        el('button', { class: 'kai-btn pri', onclick: close }, 'Done'),
      ),
    ];
  }

  function render() {
    if (!overlay) return;
    const card = el('div', { class: 'kai-card' });
    const parts = st.step === 0 ? chooseView() : st.step === 1 ? connectView() : st.step === 2 ? readyView() : doneView();
    card.append(...parts);
    overlay.replaceChildren(card);
    const first = card.querySelector('input.kai-in');
    if (st.step === 1 && first && !st.busy) setTimeout(() => first.focus(), 30);
  }

  window.KaniAI = { open: openWizard, close, refresh };
})();
