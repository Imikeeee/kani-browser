// Interactive Markdown reader v2 for Kani (kani-md://doc/<token>).
// Features: proper tables, live checkbox progress bar, collapsible sections,
// one-click Copy on code/blockquotes/DM blurbs, inline Edit & Save (Ctrl+S),
// clickable links, sticky Table of Contents, and live auto-reload.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { fileURLToPath } = require('url');

const byToken = new Map();
const byPath = new Map();

function isMdFileUrl(u) {
  return /^file:\/\/.+\.(md|markdown)(\?.*|#.*)?$/i.test(String(u || ''));
}

function register(filePath) {
  const abs = path.resolve(filePath);
  if (byPath.has(abs)) return 'kani-md://doc/' + byPath.get(abs);
  const tok = crypto.randomBytes(8).toString('hex');
  byToken.set(tok, abs);
  byPath.set(abs, tok);
  return 'kani-md://doc/' + tok;
}

function fromFileUrl(u) {
  try {
    const clean = String(u).split('#')[0].split('?')[0];
    const hash = String(u).includes('#') ? '#' + String(u).split('#').slice(1).join('#') : '';
    const p = fileURLToPath(clean);
    if (!/\.(md|markdown)$/i.test(p)) return u;
    if (!fs.existsSync(p) || !fs.statSync(p).isFile()) return u;
    return register(p) + hash;
  } catch {
    return u;
  }
}

function fileOf(tok) {
  return byToken.get(tok) || null;
}

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function inlineMd(raw, tok) {
  let s = esc(raw);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, href) => {
    const u = href.trim();
    if (/^https?:\/\//i.test(u)) {
      return `<a href="${u}" target="_blank" rel="noopener">${label}</a>`;
    }
    if (/\.(md|markdown)(#.*)?$/i.test(u) && !/^[a-z]+:/i.test(u)) {
      return `<a href="kani-md://doc/${tok}/rel?to=${encodeURIComponent(u)}">${label}</a>`;
    }
    return label;
  });
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (_m, pre, url) => {
    const clean = url.replace(/[.,;:!?]+$/, '');
    const trail = url.slice(clean.length);
    return `${pre}<a href="${clean}" target="_blank" rel="noopener">${clean}</a>${trail}`;
  });
  return s;
}

const splitCells = (line) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());

const isTableSep = (line) => /^\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(line.trim());

function renderMarkdown(text, tok) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  const toc = [];
  let inCode = false;
  let codeLang = '';
  let codeBuf = [];
  let inList = null;
  let inSec = false;
  let totalTasks = 0;
  let doneTasks = 0;

  const closeList = () => {
    if (inList) {
      out.push(`</${inList}>`);
      inList = null;
    }
  };
  const closeSec = () => {
    if (inSec) {
      out.push('</div></section>');
      inSec = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^```/.test(line)) {
      closeList();
      if (!inCode) {
        inCode = true;
        codeLang = line.slice(3).trim();
        codeBuf = [];
      } else {
        const rawCode = codeBuf.join('\n');
        out.push(
          `<div class="code-wrap"><button class="copy-btn" data-copy="${esc(rawCode)}">Copy</button><pre><code${
            codeLang ? ` class="lang-${esc(codeLang)}"` : ''
          }>${esc(rawCode)}</code></pre></div>`
        );
        inCode = false;
        codeLang = '';
      }
      continue;
    }
    if (inCode) {
      codeBuf.push(line);
      continue;
    }
    if (/^\s*$/.test(line)) {
      closeList();
      continue;
    }
    if (/^---+$|^\*\*\*+$/.test(line.trim())) {
      closeList();
      out.push('<hr>');
      continue;
    }
    // Markdown table
    if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      closeList();
      const headers = splitCells(line);
      i += 1; // skip separator
      const rows = [];
      while (i + 1 < lines.length && lines[i + 1].includes('|') && !/^\s*$/.test(lines[i + 1])) {
        i += 1;
        rows.push(splitCells(lines[i]));
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${inlineMd(h, tok)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${headers.map((_, idx) => `<td>${inlineMd(r[idx] || '', tok)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      out.push(`<div class="tbl-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }
    // Headings
    const hm = /^(#{1,4})\s+(.+)$/.exec(line);
    if (hm) {
      closeList();
      const lvl = hm[1].length;
      const title = hm[2].trim();
      const id = 'h-' + i;
      if (lvl <= 3) toc.push({ lvl, title, id });
      if (lvl === 1) {
        closeSec();
        out.push(`<h1 id="${id}">${inlineMd(title, tok)}</h1>`);
      } else if (lvl === 2) {
        closeSec();
        inSec = true;
        out.push(
          `<section class="md-sec"><h2 id="${id}" class="sec-head" title="Click to collapse/expand"><span class="chev">▾</span><span>${inlineMd(
            title,
            tok
          )}</span></h2><div class="sec-body">`
        );
      } else {
        out.push(`<h${lvl} id="${id}">${inlineMd(title, tok)}</h${lvl}>`);
      }
      continue;
    }
    // Blockquote
    if (/^>\s?/.test(line)) {
      closeList();
      const qLines = [line.replace(/^>\s?/, '')];
      while (i + 1 < lines.length && /^>\s?/.test(lines[i + 1])) {
        i++;
        qLines.push(lines[i].replace(/^>\s?/, ''));
      }
      const rawQ = qLines.join('\n');
      out.push(
        `<blockquote class="quote-wrap"><button class="copy-btn" data-copy="${esc(rawQ)}">Copy</button><div>${qLines
          .map((l) => inlineMd(l, tok))
          .join('<br>')}</div></blockquote>`
      );
      continue;
    }
    // Task checkbox item
    const cm = /^(\s*)[-*+]\s+\[([ xX])\]\s+(.+)$/.exec(line);
    if (cm) {
      if (inList !== 'ul') {
        closeList();
        inList = 'ul';
        out.push('<ul class="tasks">');
      }
      const checked = cm[2].toLowerCase() === 'x';
      totalTasks++;
      if (checked) doneTasks++;
      out.push(
        `<li class="task${checked ? ' done' : ''}"><label><input type="checkbox" data-line="${i}"${
          checked ? ' checked' : ''
        }><span>${inlineMd(cm[3], tok)}</span></label></li>`
      );
      continue;
    }
    // Bullet item
    const um = /^(\s*)[-*+]\s+(.+)$/.exec(line);
    if (um) {
      if (inList !== 'ul') {
        closeList();
        inList = 'ul';
        out.push('<ul>');
      }
      const body = um[2];
      const dm = /^(?:\*\*)?(?:DM|DM\/note|Note|Message|Outreach|Pitch|Subject|Reply)(?:\*\*)?:\s*"([^"]+)"/i.exec(body);
      if (dm) {
        out.push(
          `<li class="has-copy">${inlineMd(body, tok)} <button class="copy-inline" data-copy="${esc(dm[1])}">Copy DM</button></li>`
        );
      } else {
        out.push(`<li>${inlineMd(body, tok)}</li>`);
      }
      continue;
    }
    // Numbered list
    const om = /^(\s*)\d+\.\s+(.+)$/.exec(line);
    if (om) {
      if (inList !== 'ol') {
        closeList();
        inList = 'ol';
        out.push('<ol>');
      }
      out.push(`<li>${inlineMd(om[2], tok)}</li>`);
      continue;
    }
    closeList();
    out.push(`<p>${inlineMd(line, tok)}</p>`);
  }
  closeList();
  closeSec();
  return { html: out.join('\n'), toc, totalTasks, doneTasks };
}

function buildPage(filePath, raw, tok, theme, mtime) {
  const { html, toc, totalTasks, doneTasks } = renderMarkdown(raw, tok);
  const name = path.basename(filePath);
  const dir = path.dirname(filePath);
  const a = (theme && theme.a) || '#111512';
  const b = (theme && theme.b) || '#e8ece9';
  const c = (theme && theme.c) || '#aefb00';
  const tocHtml = toc.length > 1
    ? `<nav id="toc"><div class="toc-title">On this page</div>${toc
        .map((t) => `<a class="l${t.lvl}" href="#${t.id}">${esc(t.title)}</a>`)
        .join('')}</nav>`
    : '';
  const pct = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const progHtml = totalTasks
    ? `<div id="prog" title="Checklist progress"><span id="prog-txt">${doneTasks}/${totalTasks}</span><div class="bar"><div id="prog-fill" style="width:${pct}%"></div></div></div>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(name)}</title>
<style>
  :root {
    --a: ${a};
    --b: ${b};
    --c: ${c};
    --surface: color-mix(in oklch, var(--a) 88%, var(--b));
    --surface2: color-mix(in oklch, var(--a) 82%, var(--b));
    --border: color-mix(in oklch, var(--b) 14%, transparent);
    --muted: color-mix(in oklch, var(--b) 65%, var(--a));
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0;
    background: var(--a); color: var(--b);
    font-family: 'Segoe UI Variable Text', 'Segoe UI', sans-serif;
    font-size: 15px; line-height: 1.65;
  }
  #topbar {
    position: sticky; top: 0; z-index: 10;
    display: flex; align-items: center; gap: 10px;
    padding: 10px 24px;
    background: color-mix(in oklch, var(--a) 92%, transparent);
    backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--border);
  }
  #topbar .file { font-family: Bahnschrift, 'Segoe UI', sans-serif; font-size: 15px; font-weight: 600; }
  #topbar .dir { font-size: 12px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; }
  #prog { display: flex; align-items: center; gap: 7px; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
  #prog .bar { width: 64px; height: 6px; border-radius: 99px; background: var(--surface2); overflow: hidden; }
  #prog-fill { height: 100%; background: var(--c); transition: width .2s ease; }
  #topbar button {
    font: inherit; font-size: 12px; color: var(--b);
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 6px; padding: 4px 10px; cursor: pointer;
  }
  #topbar button:hover { border-color: var(--c); color: var(--c); }
  #topbar button.primary { background: color-mix(in oklch, var(--c) 18%, var(--surface)); border-color: color-mix(in oklch, var(--c) 45%, transparent); color: var(--c); }
  #layout {
    display: flex; max-width: 1180px; margin: 0 auto; padding: 28px 24px 80px; gap: 40px;
  }
  #toc {
    width: 220px; flex: none; position: sticky; top: 64px; align-self: flex-start;
    max-height: calc(100vh - 84px); overflow-y: auto; font-size: 13px;
  }
  #toc .toc-title { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); margin-bottom: 8px; }
  #toc a { display: block; color: var(--muted); text-decoration: none; padding: 3px 0 3px 10px; border-left: 2px solid transparent; }
  #toc a:hover { color: var(--b); border-left-color: var(--c); }
  #toc a.l2 { padding-left: 16px; }
  #toc a.l3 { padding-left: 24px; font-size: 12px; }
  @media (max-width: 900px) { #toc { display: none; } }
  main { flex: 1; min-width: 0; max-width: 820px; }
  h1, h2, h3, h4 {
    font-family: Bahnschrift, 'Segoe UI Variable Display', 'Segoe UI', sans-serif;
    line-height: 1.25; margin: 1.5em 0 0.6em; font-weight: 600;
  }
  h1 { font-size: 28px; margin-top: 0; }
  h2.sec-head {
    font-size: 20px; padding-bottom: 6px; border-bottom: 1px solid var(--border);
    display: flex; align-items: center; gap: 8px; cursor: pointer; user-select: none;
  }
  h2.sec-head .chev { font-size: 13px; color: var(--muted); transition: transform .15s ease; display: inline-block; }
  section.md-sec.closed h2.sec-head .chev { transform: rotate(-90deg); }
  section.md-sec.closed .sec-body { display: none; }
  h3 { font-size: 17px; }
  p { margin: 0 0 12px; }
  a { color: var(--c); text-decoration: none; border-bottom: 1px solid color-mix(in oklch, var(--c) 35%, transparent); }
  a:hover { border-bottom-color: var(--c); }
  ul, ol { margin: 0 0 14px; padding-left: 22px; }
  li { margin: 5px 0; }
  ul.tasks { list-style: none; padding-left: 2px; }
  li.task label { display: flex; align-items: flex-start; gap: 9px; cursor: pointer; }
  li.task input[type=checkbox] { margin-top: 5px; accent-color: var(--c); width: 15px; height: 15px; cursor: pointer; }
  li.task.done span { text-decoration: line-through; opacity: .55; }
  code {
    font-family: 'Cascadia Code', Consolas, monospace; font-size: 0.88em;
    background: var(--surface); padding: 2px 6px; border-radius: 5px; border: 1px solid var(--border);
  }
  .tbl-wrap { overflow-x: auto; margin: 16px 0; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); }
  table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
  th, td { padding: 9px 13px; text-align: left; border-bottom: 1px solid var(--border); }
  th { font-family: Bahnschrift, 'Segoe UI', sans-serif; font-weight: 600; background: var(--surface2); color: var(--b); }
  tr:last-child td { border-bottom: 0; }
  tbody tr:hover { background: color-mix(in oklch, var(--b) 4%, transparent); }
  .code-wrap, .quote-wrap {
    position: relative; margin: 14px 0;
    background: var(--surface); border: 1px solid var(--border); border-radius: 10px;
  }
  .code-wrap pre { margin: 0; padding: 14px 16px; overflow-x: auto; }
  .code-wrap code { background: none; border: 0; padding: 0; font-size: 13px; }
  .quote-wrap { border-left: 3px solid var(--c); padding: 12px 16px; color: var(--b); }
  .copy-btn {
    position: absolute; top: 8px; right: 8px;
    font: inherit; font-size: 11px; color: var(--b);
    background: var(--a); border: 1px solid var(--border);
    border-radius: 6px; padding: 3px 8px; cursor: pointer; opacity: .75;
  }
  .copy-btn:hover { opacity: 1; border-color: var(--c); color: var(--c); }
  .copy-inline {
    margin-left: 6px; font: inherit; font-size: 11px; color: var(--c);
    background: color-mix(in oklch, var(--c) 12%, transparent);
    border: 1px solid color-mix(in oklch, var(--c) 30%, transparent);
    border-radius: 5px; padding: 1px 7px; cursor: pointer; vertical-align: middle;
  }
  .copy-inline:hover { background: color-mix(in oklch, var(--c) 22%, transparent); }
  hr { border: 0; border-top: 1px solid var(--border); margin: 24px 0; }
  #editor-wrap { display: none; max-width: 960px; margin: 20px auto; padding: 0 24px; }
  #editor-wrap.on { display: block; }
  #editor {
    width: 100%; min-height: calc(100vh - 120px); padding: 18px;
    background: var(--surface); color: var(--b); border: 1px solid var(--border); border-radius: 12px;
    font-family: 'Cascadia Code', Consolas, monospace; font-size: 13.5px; line-height: 1.6;
    resize: vertical; outline: none;
  }
  #editor:focus { border-color: var(--c); }
</style>
</head>
<body>
<header id="topbar">
  <span class="file">${esc(name)}</span>
  <span class="dir" title="${esc(filePath)}">${esc(dir)}</span>
  ${progHtml}
  <span id="live-dot" title="Auto-reloads when updated on disk" style="font-size:11px;color:var(--c);opacity:.85">● Live</span>
  <button id="btn-edit">Edit</button>
  <button id="btn-save" class="primary" style="display:none">Save (Ctrl+S)</button>
  <button id="btn-copy-all">Copy</button>
  <button id="btn-reload">Reload</button>
</header>
<div id="layout">
  ${tocHtml}
  <main>${html}</main>
</div>
<div id="editor-wrap">
  <textarea id="editor" spellcheck="false"></textarea>
</div>
<script>
  const RAW = ${JSON.stringify(raw)};
  const TOK = ${JSON.stringify(tok)};
  let MTIME = ${Number(mtime || 0)};
  let editing = false;
  const SCROLL_KEY = 'kani-md-scroll:' + TOK;
  try {
    const savedY = sessionStorage.getItem(SCROLL_KEY);
    if (savedY) { window.scrollTo(0, +savedY); sessionStorage.removeItem(SCROLL_KEY); }
  } catch {}
  const flash = (btn, label) => {
    const prev = btn.textContent;
    btn.textContent = label;
    setTimeout(() => (btn.textContent = prev), 1200);
  };
  const updateProg = () => {
    const all = document.querySelectorAll('input[type=checkbox][data-line]');
    if (!all.length) return;
    let done = 0;
    all.forEach((c) => { if (c.checked) done++; });
    const txt = document.getElementById('prog-txt');
    const fill = document.getElementById('prog-fill');
    if (txt) txt.textContent = done + '/' + all.length;
    if (fill) fill.style.width = Math.round((done / all.length) * 100) + '%';
  };
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-copy]');
    if (btn) {
      await navigator.clipboard.writeText(btn.getAttribute('data-copy') || '');
      flash(btn, 'Copied!');
      return;
    }
    const secHead = e.target.closest('h2.sec-head');
    if (secHead) {
      secHead.closest('section.md-sec').classList.toggle('closed');
    }
  });
  document.getElementById('btn-copy-all').addEventListener('click', async (e) => {
    await navigator.clipboard.writeText(editing ? document.getElementById('editor').value : RAW);
    flash(e.target, 'Copied!');
  });
  document.getElementById('btn-reload').addEventListener('click', () => {
    try { sessionStorage.setItem(SCROLL_KEY, String(window.scrollY)); } catch {}
    location.reload();
  });
  const editBtn = document.getElementById('btn-edit');
  const saveBtn = document.getElementById('btn-save');
  const layout = document.getElementById('layout');
  const edWrap = document.getElementById('editor-wrap');
  const ed = document.getElementById('editor');
  const toggleEdit = () => {
    editing = !editing;
    if (editing) {
      ed.value = RAW;
      layout.style.display = 'none';
      edWrap.classList.add('on');
      editBtn.textContent = 'Cancel';
      saveBtn.style.display = '';
      ed.focus();
    } else {
      edWrap.classList.remove('on');
      layout.style.display = '';
      editBtn.textContent = 'Edit';
      saveBtn.style.display = 'none';
    }
  };
  const saveEdit = async () => {
    if (!editing) return;
    try {
      const r = await fetch('kani-md://doc/' + TOK + '/save', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ content: ed.value })
      });
      if (r.ok) {
        try { sessionStorage.setItem(SCROLL_KEY, String(window.scrollY)); } catch {}
        location.reload();
      }
    } catch {}
  };
  editBtn.addEventListener('click', toggleEdit);
  saveBtn.addEventListener('click', saveEdit);
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && editing) {
      e.preventDefault();
      saveEdit();
    }
  });
  document.addEventListener('change', async (e) => {
    const cb = e.target.closest('input[type=checkbox][data-line]');
    if (!cb) return;
    const line = +cb.getAttribute('data-line');
    const checked = cb.checked;
    cb.closest('li.task').classList.toggle('done', checked);
    updateProg();
    try {
      const r = await fetch('kani-md://doc/' + TOK + '/toggle', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ line, checked })
      });
      if (r.ok) {
        const d = await r.json().catch(() => null);
        if (d && d.mtime) MTIME = d.mtime;
      }
    } catch {}
  });
  setInterval(async () => {
    if (document.hidden || editing) return;
    try {
      const r = await fetch('kani-md://doc/' + TOK + '/mtime');
      if (!r.ok) return;
      const d = await r.json();
      if (d && d.mtime && d.mtime !== MTIME) {
        const sel = window.getSelection && String(window.getSelection());
        if (sel) return;
        try { sessionStorage.setItem(SCROLL_KEY, String(window.scrollY)); } catch {}
        location.reload();
      }
    } catch {}
  }, 2000);
</script>
</body>
</html>`;
}

async function serve(req, getTheme) {
  try {
    const u = new URL(req.url);
    const parts = u.pathname.replace(/^\/+/, '').split('/');
    const tok = parts[0];
    const sub = parts[1] || '';
    const filePath = fileOf(tok);
    if (!filePath || !fs.existsSync(filePath)) return new Response('Markdown file not found', { status: 404 });

    if (sub === 'rel') {
      const to = u.searchParams.get('to') || '';
      const hash = to.includes('#') ? '#' + to.split('#').slice(1).join('#') : '';
      const relPath = path.resolve(path.dirname(filePath), to.split('#')[0]);
      if (/\.(md|markdown)$/i.test(relPath) && fs.existsSync(relPath) && fs.statSync(relPath).isFile()) {
        return Response.redirect(register(relPath) + hash, 302);
      }
      return new Response('Linked file not found', { status: 404 });
    }

    if (sub === 'mtime') {
      const mtime = fs.statSync(filePath).mtimeMs;
      return new Response(JSON.stringify({ mtime }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (sub === 'save' && req.method === 'POST') {
      const body = await req.json().catch(() => null);
      if (!body || typeof body.content !== 'string') return new Response('Bad request', { status: 400 });
      fs.writeFileSync(filePath, body.content, 'utf8');
      const mtime = fs.statSync(filePath).mtimeMs;
      return new Response(JSON.stringify({ ok: true, mtime }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (sub === 'toggle' && req.method === 'POST') {
      const body = await req.json().catch(() => null);
      if (!body || typeof body.line !== 'number') return new Response('Bad request', { status: 400 });
      const raw = fs.readFileSync(filePath, 'utf8');
      const eol = raw.includes('\r\n') ? '\r\n' : '\n';
      const lines = raw.split(/\r?\n/);
      const idx = body.line;
      if (idx >= 0 && idx < lines.length && /^(\s*[-*+]\s+\[)[ xX](\])/.test(lines[idx])) {
        lines[idx] = lines[idx].replace(/^(\s*[-*+]\s+\[)[ xX](\])/, `$1${body.checked ? 'x' : ' '}$2`);
        fs.writeFileSync(filePath, lines.join(eol), 'utf8');
        const mtime = fs.statSync(filePath).mtimeMs;
        return new Response(JSON.stringify({ ok: true, mtime }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response('Line mismatch', { status: 409 });
    }

    const raw = fs.readFileSync(filePath, 'utf8');
    const mtime = fs.statSync(filePath).mtimeMs;
    const html = buildPage(filePath, raw, tok, typeof getTheme === 'function' ? getTheme() : null, mtime);
    return new Response(html, {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src kani-md:;",
      },
    });
  } catch (e) {
    return new Response('Error reading markdown: ' + String((e && e.message) || e), { status: 500 });
  }
}

let docsCache = null;
let docsCacheAt = 0;

function listDocs(roots, force) {
  if (!force && docsCache && Date.now() - docsCacheAt < 60000) return docsCache;
  const seen = new Set();
  const found = [];
  const skip = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.cache', 'shots', 'venv', '.venv', '__pycache__']);
  let dirs = 0;
  const walk = (dir, depth) => {
    if (depth > 3 || ++dirs > 250) return;
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (ent.name.startsWith('.') || skip.has(ent.name)) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full, depth + 1);
      } else if (ent.isFile() && /\.(md|markdown)$/i.test(ent.name)) {
        const abs = path.resolve(full);
        if (seen.has(abs)) continue;
        seen.add(abs);
        try {
          const st = fs.statSync(abs);
          found.push({
            name: ent.name,
            path: abs,
            dir: path.basename(path.dirname(abs)),
            mtime: st.mtimeMs,
            url: register(abs),
          });
        } catch {}
      }
    }
  };
  for (const r of roots || []) {
    if (r && fs.existsSync(r)) walk(r, 0);
  }
  for (const [abs] of byPath) {
    if (!seen.has(abs) && fs.existsSync(abs)) {
      try {
        const st = fs.statSync(abs);
        found.push({
          name: path.basename(abs),
          path: abs,
          dir: path.basename(path.dirname(abs)),
          mtime: st.mtimeMs,
          url: register(abs),
        });
      } catch {}
    }
  }
  found.sort((a, b) => b.mtime - a.mtime);
  docsCache = found.slice(0, 50);
  docsCacheAt = Date.now();
  return docsCache;
}

module.exports = { isMdFileUrl, register, fromFileUrl, serve, listDocs };
