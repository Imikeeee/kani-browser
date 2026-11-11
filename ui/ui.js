/* global Motion, PAIRS, api */
const M = Motion;
const SP = { type: 'spring', bounce: 0.24, visualDuration: 0.42 };
const SOFT = { type: 'spring', bounce: 0, visualDuration: 0.22 };
const NOW = { type: 'tween', duration: 0 };
const GAP = 8;

const $ = (s, r = document) => r.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Page titles and addresses come from the web. They only ever go in as text, never as markup.
const h = (tag, props, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
};
const hostOf = (u) => {
  try {
    return new URL(u).host.replace(/^www\./, '');
  } catch {
    return '';
  }
};

const ICONS = {
  back: '<path d="M10 3 5 8l5 5"/>',
  fwd: '<path d="m6 3 5 5-5 5"/>',
  reload: '<path d="M13 8a5 5 0 1 1-1.6-3.7"/><path d="M13 2.8v2.7h-2.7"/>',
  plus: '<path d="M8 3v10M3 8h10"/>',
  over: '<path d="M2.5 2.5H7V7H2.5zM9 2.5h4.5V7H9zM2.5 9H7v4.5H2.5zM9 9h4.5v4.5H9z"/>',
  marks: '<path d="M4 2.5h8v11l-4-3-4 3z"/>',
  pass: '<circle cx="5" cy="8" r="2.5"/><path d="M7.5 8H14M12 8v2.5"/>',
  look: '<circle cx="8" cy="8" r="5.5"/><path class="fill" d="M8 2.5a5.5 5.5 0 0 1 0 11z"/>',
  min: '<path d="M3 8h10"/>',
  max: '<path d="M3.5 3.5h9v9h-9z"/>',
  close: '<path d="m3.5 3.5 9 9M12.5 3.5l-9 9"/>',
};
const ico = (name) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 16 16');
  s.innerHTML = ICONS[name];
  return s;
};
document.querySelectorAll('[data-i]').forEach((b) => b.append(ico(b.dataset.i)));

function fav(src, label) {
  const letter = () => h('span', { class: 'fav' }, (label || '?').trim().charAt(0) || '?');
  if (!src) return letter();
  const img = h('img', { class: 'fav', src, alt: '' });
  img.addEventListener('error', () => img.replaceWith(letter()));
  return img;
}

const stage = $('#stage');
const panes = $('#panes');
const tabsEl = $('#tabs');
const barEl = $('#bar');
const q = $('#q');
const list = $('#list');
const homeEl = $('#home');
const sheet = $('#sheet');
const scrim = $('#scrim');
const findEl = $('#find');
const findq = $('#findq');

let S = null; // state from the main process
let ui = null; // which surface is open: bar, over, marks, look
let mode = 'page'; // page: the tiles. over: every tab as a card.
let thumbs = {};
const tabEls = new Map();
const paneEls = new Map();
const covers = new Set();
let coverP = null;

const active = () => S && S.tabs.find((t) => t.id === S.activeId);

/* ---------- look ---------- */

function applyLook() {
  const { pair, hue, swap } = S.settings;
  const p = PAIRS[pair] || PAIRS[0];
  const shift = (c) => (hue ? `oklch(from ${c} l c calc(h + ${hue}))` : c);
  const root = document.documentElement.style;
  root.setProperty('--a', shift(swap ? p.b : p.a));
  root.setProperty('--b', shift(swap ? p.a : p.b));
  root.setProperty('--c', shift(p.c && !swap ? p.c : swap ? p.a : p.b));
}

/* ---------- cover: pages are native and always sit on top, so they hide while the UI draws over them ---------- */

async function setShot(id, src) {
  const el = paneEls.get(id);
  if (!el || !src) return;
  const img = $('img.page', el);
  if (img.src !== src) {
    img.src = src;
    await img.decode().catch(() => {});
  }
  el.classList.add('has');
}

function coverOn(why) {
  covers.add(why);
  if (!coverP) {
    coverP = (async () => {
      if (S.shown.length) {
        const shots = await api.invoke('freeze');
        await Promise.all(Object.entries(shots).map(([id, src]) => setShot(+id, src)));
      }
      if (covers.size) api.send('ui:cover', true);
    })();
  }
  return coverP;
}

function coverOff(why) {
  covers.delete(why);
  if (covers.size) return;
  coverP = null;
  sendRects();
  api.send('ui:cover', false);
}

/* ---------- geometry ---------- */

function tileRects(ids) {
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  const n = ids.length;
  const out = new Map();
  if (n === 1) out.set(ids[0], { x: 0, y: 0, w: W, h: H });
  else if (n === 2 || S.settings.tile === 'grid') {
    const c = n === 2 ? 2 : Math.ceil(Math.sqrt(n));
    const r = Math.ceil(n / c);
    const w = (W - GAP * (c - 1)) / c;
    const hh = (H - GAP * (r - 1)) / r;
    ids.forEach((id, i) => out.set(id, { x: (i % c) * (w + GAP), y: Math.floor(i / c) * (hh + GAP), w, h: hh }));
  } else if (n > 2) {
    const main = Math.round(W * 0.58);
    const hh = (H - GAP * (n - 2)) / (n - 1);
    out.set(ids[0], { x: 0, y: 0, w: main, h: H });
    ids.slice(1).forEach((id, i) => out.set(id, { x: main + GAP, y: i * (hh + GAP), w: W - main - GAP, h: hh }));
  }
  return out;
}

function overRects() {
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  const ids = S.tabs.map((t) => t.id);
  const n = ids.length;
  // The cards fill the whole stage. Pick the column count that keeps them closest to the shape of a page.
  const pad = 12;
  const gap = 10;
  const cap = 38;
  let c = 1;
  let bestOff = Infinity;
  for (let k = 1; k <= n; k++) {
    const r = Math.ceil(n / k);
    const w = (W - pad * 2 - gap * (k - 1)) / k;
    const hh = (H - pad * 2 - gap * (r - 1)) / r - cap;
    const off = Math.abs(Math.log(w / Math.max(1, hh) / (W / H)));
    if (off < bestOff) {
      bestOff = off;
      c = k;
    }
  }
  const r = Math.ceil(n / c);
  const hh = (H - pad * 2 - gap * (r - 1)) / r;
  const out = new Map();
  ids.forEach((id, i) => {
    const row = Math.floor(i / c);
    const inRow = row === r - 1 ? n - row * c : c; // a short last row stretches to fill
    const w = (W - pad * 2 - gap * (inRow - 1)) / inRow;
    out.set(id, { x: pad + (i - row * c) * (w + gap), y: pad + row * (hh + gap), w, h: hh });
  });
  out.cols = c;
  return out;
}

function sendRects() {
  if (!S) return;
  const st = stage.getBoundingClientRect();
  const rects = {};
  for (const [id, r] of tileRects(S.shown)) {
    rects[id] = { x: Math.round(st.left + r.x), y: Math.round(st.top + r.y), width: Math.round(r.w), height: Math.round(r.h) };
  }
  api.send('ui:rects', { rects, full: { x: Math.round(st.left), y: Math.round(st.top), width: Math.round(st.width), height: Math.round(st.height) } });
}

/* ---------- panes: one per page on screen, or one per tab when stepped back ---------- */

const put = (el, r, o) => M.animate(el, { x: r.x, y: r.y, width: r.w, height: r.h }, o);

function makePane(id) {
  const el = h(
    'div',
    { class: 'pane' },
    h('div', { class: 'shot' }, h('img', { class: 'page', alt: '' }), h('div', { class: 'blank' }, h('b'), h('span'))),
    h('div', { class: 'cap' }, h('span', { class: 'fav' }), h('span', { class: 'name' }), h('span', { class: 'host' }), h('button', { class: 'x', title: 'Close tab' }, ico('close'))),
  );
  el.addEventListener('click', (e) => {
    if (mode !== 'over') return;
    if (e.target.closest('.x')) api.send('tab:close', id);
    else pick(id);
  });
  return el;
}

function layoutPanes(anim) {
  const T = mode === 'over' ? overRects() : tileRects(S.shown);
  panes.classList.toggle('over', mode === 'over');
  for (const [id, el] of paneEls) {
    if (T.has(id)) continue;
    paneEls.delete(id);
    if (anim) M.animate(el, { opacity: 0, scale: 0.94 }, SOFT).then(() => el.remove());
    else el.remove();
  }
  let i = 0;
  for (const [id, r] of T) {
    const tab = S.tabs.find((t) => t.id === id);
    let el = paneEls.get(id);
    if (!el) {
      el = makePane(id);
      paneEls.set(id, el);
      panes.append(el);
      if (thumbs[id]) setShot(id, thumbs[id]);
      put(el, r, NOW);
      if (anim) M.animate(el, { opacity: [0, 1], scale: [0.9, 1] }, { ...SP, delay: mode === 'over' ? i * 0.02 : 0 });
    } else put(el, r, anim ? SP : NOW);
    const host = hostOf(tab.url);
    $('.blank b', el).textContent = (host || tab.title).charAt(0);
    $('.blank span', el).textContent = tab.title;
    $('.cap .name', el).textContent = tab.title;
    $('.cap .host', el).textContent = host;
    if (el.dataset.fav !== (tab.favicon || host)) {
      el.dataset.fav = tab.favicon || host;
      $('.cap .fav', el).replaceWith(fav(tab.favicon, host || tab.title));
    }
    el.classList.toggle('card', mode === 'over');
    el.classList.toggle('on', id === S.activeId);
    el.style.zIndex = id === S.activeId ? 2 : 1;
    i++;
  }
}

/* ---------- tabs that make room ---------- */

function makeTab(t) {
  const el = h(
    'div',
    { class: 'tab' },
    h('span', { class: 'fav' }),
    h('span', { class: 'name' }),
    h('span', { class: 'host' }),
    h('button', { class: 'x', title: 'Close tab (Ctrl+W)' }, ico('close')),
  );
  el.addEventListener('click', async (e) => {
    const id = t.id;
    if (e.target.closest('.x')) return api.send('tab:close', id);
    const me = S.tabs.find((x) => x.id === id);
    if (e.shiftKey) {
      if (ui) await closeUi();
      return retile(S.shown.includes(id) && me.group ? 'untile' : 'tile', id);
    }
    if (ui === 'over') return pick(id);
    if (id === S.activeId) return ui === 'bar' ? closeUi() : openBar('edit');
    if (ui) await closeUi();
    api.send('tab:activate', id);
  });
  el.addEventListener('auxclick', (e) => e.button === 1 && api.send('tab:close', t.id));
  el.addEventListener('contextmenu', () => api.send('tab:menu', t.id));
  return el;
}

function renderTabs(anim) {
  const n = S.tabs.length;
  const k = S.shown.length;
  const used = ['#nav', '#plus', '#tools', '#win'].reduce((a, s) => a + $(s).offsetWidth, 0) + (findEl.hidden ? 0 : 240);
  const avail = $('#strip').clientWidth - used - 130 - n * 4;
  let wide = k ? Math.min(k === 1 ? 340 : 240, Math.max(120, (avail - (n - k) * 36) / k)) : 0;
  let small = 36;
  if (k * wide + (n - k) * small > avail) {
    wide = 120;
    small = Math.max(18, (avail - k * wide) / Math.max(1, n - k));
  }
  for (const [id, el] of tabEls) {
    if (S.tabs.some((t) => t.id === id)) continue;
    tabEls.delete(id);
    M.animate(el, { width: 0, opacity: 0 }, SOFT).then(() => el.remove());
  }
  let prev = null;
  for (const t of S.tabs) {
    let el = tabEls.get(t.id);
    const fresh = !el;
    if (fresh) {
      el = makeTab(t);
      tabEls.set(t.id, el);
      el.style.width = '0px';
    }
    const after = prev ? prev.nextSibling : tabsEl.firstChild;
    if (el !== after) tabsEl.insertBefore(el, after);
    prev = el;
    const shown = S.shown.includes(t.id);
    const host = hostOf(t.url);
    if (el.dataset.fav !== (t.favicon || host)) {
      el.dataset.fav = t.favicon || host;
      $('.fav', el).replaceWith(fav(t.favicon, host || t.title));
    }
    $('.name', el).textContent = t.title;
    $('.host', el).textContent = host;
    el.title = t.title;
    el.classList.toggle('on', t.id === S.activeId);
    el.classList.toggle('shown', shown);
    el.classList.toggle('loading', t.loading);
    el.style.paddingLeft = Math.max(1, Math.min(10, (small - 16) / 2)) + 'px';
    const w = shown ? wide : small;
    if (+el.dataset.w !== Math.round(w)) {
      el.dataset.w = Math.round(w);
      M.animate(el, { width: w }, anim === false ? NOW : SP);
    }
  }
  const a = active();
  $('#back').disabled = !a || !a.canBack;
  $('#fwd').disabled = !a || !a.canFwd;
  $('#reload').disabled = !a;
  $('#b-pass').hidden = S.pass.state !== 'ready';
  $('#b-over').classList.toggle('live', ui === 'over');
  $('#b-marks').classList.toggle('live', ui === 'marks');
  $('#b-look').classList.toggle('live', ui === 'look');
}

/* ---------- tiling ---------- */

async function retile(kind, id) {
  await coverOn('tile');
  thumbs = await api.invoke('thumbs');
  api.send('tab:' + kind, id);
  await wait(540);
  coverOff('tile');
}

/* ---------- step back ---------- */

let pickAt = 0;
async function openOver() {
  if (ui === 'over') return closeUi();
  if (!S.tabs.length) return;
  if (ui) await closeUi(true);
  ui = 'over';
  await coverOn('ui');
  thumbs = await api.invoke('thumbs');
  mode = 'over';
  pickAt = S.tabs.findIndex((t) => t.id === S.activeId);
  layoutPanes(true);
  markPick();
  renderTabs();
}

function markPick() {
  S.tabs.forEach((t, i) => paneEls.get(t.id) && paneEls.get(t.id).classList.toggle('pick', i === pickAt));
}

async function pick(id) {
  if (ui !== 'over') return;
  ui = null;
  mode = 'page';
  const el = paneEls.get(id);
  if (el) el.style.zIndex = 3;
  if (id !== S.activeId) api.send('tab:activate', id);
  else layoutPanes(true);
  renderTabs();
  await wait(430);
  coverOff('ui');
}

/* ---------- one bar ---------- */

const bar = { mode: 'edit', items: [], sel: 0, touched: false, seq: 0, h: 0 };

const looksLikeUrl = (s) => /^https?:\/\//i.test(s) || /^localhost(:\d+)?(\/|$)/i.test(s) || (!/\s/.test(s) && /^[^\s/:]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(s));
const ENGINES = { ddg: 'DuckDuckGo', google: 'Google', brave: 'Brave', kagi: 'Kagi' };

function goTo(text, mods) {
  api.send('nav:go', { text, newTab: bar.mode === 'new' || !!(mods && mods.ctrl), beside: !!(mods && mods.shift) });
}

function actions() {
  const t = active();
  const a = [];
  const add = (title, key, run, more) => a.push({ kind: 'Action', title, sub: key, run, ...more });
  if (S.tabs.length > 1) add('Step back', 'Ctrl+Space', () => openOver(), { stay: true });
  if (t && S.shown.length < 4) {
    S.tabs.filter((x) => !S.shown.includes(x.id)).slice(0, 4).forEach((x) => add('Tile beside: ' + x.title, '', () => retile('tile', x.id), { icon: x.favicon, host: hostOf(x.url) }));
  }
  if (t && t.group) add('Untile this page', '', () => retile('untile', t.id));
  if (t) add(t.marked ? 'Remove bookmark' : 'Bookmark this page', 'Ctrl+D', () => api.send('marks:toggle'));
  add('Bookmarks', 'Ctrl+B', () => openSheet('marks'), { stay: true });
  add('Look and settings', 'Ctrl+,', () => openSheet('look'), { stay: true });
  if (S.pass.state === 'ready') add('Proton Pass', 'Ctrl+Shift+X', () => api.send('pass:open'));
  if (t) add('Find on this page', 'Ctrl+F', () => openFind());
  if (t) add('Close tab', 'Ctrl+W', () => api.send('tab:close', t.id));
  add('Reopen closed tab', 'Ctrl+Shift+T', () => api.send('tab:reopen'));
  PAIRS.forEach((p, i) => add('Colour: ' + p.name, '', () => api.send('settings:set', { pair: i, swap: false, hue: 0 }), { pair: p }));
  add('Import bookmarks from Vivaldi', '', () => api.send('marks:import'));
  return a;
}

async function fill() {
  const text = q.value.trim();
  const seq = ++bar.seq;
  const typed = bar.mode === 'new' || bar.touched;
  const items = [];
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (s) => words.every((w) => s.toLowerCase().includes(w));
  if (text) {
    const url = looksLikeUrl(text);
    items.push({ kind: url ? 'Go' : 'Search ' + (ENGINES[S.settings.search] || ''), title: text, sub: '', host: url ? hostOf(/^https?:/i.test(text) ? text : 'https://' + text) : '', run: (m) => goTo(text, m) });
  }
  if (typed && text) {
    S.tabs.filter((t) => t.id !== S.activeId && hit(t.title + ' ' + t.url)).slice(0, 3).forEach((t) =>
      items.push({ kind: 'Open tab', title: t.title, sub: hostOf(t.url), icon: t.favicon, host: hostOf(t.url), run: () => api.send('tab:activate', t.id) }));
    const sug = await api.invoke('suggest', text);
    if (seq !== bar.seq) return;
    sug.forEach((s) => items.push({ kind: s.kind, title: s.title, sub: s.url.replace(/^https?:\/\/(www\.)?/, ''), icon: s.icon, host: hostOf(s.url), url: s.url, run: (m) => goTo(s.url, m) }));
    actions().filter((x) => hit(x.title)).slice(0, 5).forEach((x) => items.push(x));
  } else if (bar.mode === 'edit') {
    actions().filter((x) => !x.pair).slice(0, 7).forEach((x) => items.push(x));
  }
  bar.items = items.slice(0, 10);
  bar.sel = 0;
  drawList();
}

function drawList() {
  list.replaceChildren(
    ...bar.items.map((it, i) => {
      const lead = it.pair
        ? h('span', { class: 'dot', style: `background:linear-gradient(135deg, ${it.pair.a} 50%, ${it.pair.c || it.pair.b} 50%)` })
        : it.host || it.icon ? fav(it.icon, it.host) : h('span', { class: 'fav' }, it.kind === 'Action' ? '›' : '⌕');
      const li = h('li', { class: i === bar.sel ? 'sel' : '' }, lead, h('span', { class: 'name' }, it.title), h('span', { class: 'sub' }, it.sub || ''), h('span', { class: 'kind' }, it.kind));
      li.addEventListener('mousemove', () => i !== bar.sel && ((bar.sel = i), markSel()));
      li.addEventListener('click', (e) => runItem(it, { ctrl: e.ctrlKey, shift: e.shiftKey }));
      return li;
    }),
  );
  const to = bar.items.length * 40;
  barEl.classList.toggle('empty', !bar.items.length);
  homeEl.classList.toggle('typing', bar.mode === 'new' && !!bar.items.length);
  if (to !== bar.h) M.animate(list, { height: [bar.h, to] }, SOFT);
  bar.h = to;
}
const markSel = () => [...list.children].forEach((li, i) => li.classList.toggle('sel', i === bar.sel));

async function runItem(it, mods) {
  if (!it) return;
  await closeUi(!!it.stay);
  it.run(mods);
}

async function openBar(m) {
  if (ui === 'bar' && bar.mode === m) return q.select();
  if (ui) await closeUi(true);
  ui = 'bar';
  bar.mode = m;
  bar.touched = false;
  if (S.tabs.length) await coverOn('ui');
  const a = active();
  barEl.className = m;
  barEl.hidden = false;
  q.value = m === 'edit' && a ? a.url : '';
  bar.h = 0;
  list.style.height = '0px';
  if (m === 'new') showHome();
  else scrim.hidden = false;
  q.focus();
  q.select();
  fill();
  const from = ((m === 'edit' && tabEls.get(S.activeId)) || $('#plus')).getBoundingClientRect();
  const to = barEl.getBoundingClientRect();
  M.animate(barEl, { x: [from.left + from.width / 2 - (to.left + to.width / 2), 0], y: [from.top - to.top, 0], width: [Math.max(from.width, 120), to.width], opacity: [0.2, 1] }, SP).then(() => (barEl.style.width = ''));
  if (m === 'edit') M.animate(scrim, { opacity: [0, 1] }, SOFT);
}

q.addEventListener('input', () => {
  bar.touched = true;
  fill();
});
q.addEventListener('keydown', (e) => {
  const n = bar.items.length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (n) bar.sel = (bar.sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
    markSel();
  } else if (e.key === 'Tab') {
    e.preventDefault();
    const it = bar.items[bar.sel];
    if (it && it.url) {
      q.value = it.url;
      bar.touched = true;
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    runItem(bar.items[bar.sel], { ctrl: e.ctrlKey || e.altKey, shift: e.shiftKey });
  }
});

/* ---------- home: the new tab surface, and what you see with nothing open ---------- */

async function showHome() {
  homeEl.hidden = false;
  homeEl.classList.remove('typing');
  const d = await api.invoke('home');
  const date = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const sites = d.sites.filter((s) => !/placeholder/.test(s.host)).map((s) => {
    const card = h(
      'div',
      { class: 'site', title: s.url },
      h('div', { class: 'shot' }, s.shot ? h('img', { src: s.shot, alt: '' }) : h('b', null, s.host.charAt(0))),
      h('div', { class: 'name' }, fav(s.icon, s.host), h('span', null, s.title)),
      h('div', { class: 'host' }, s.host),
    );
    card.addEventListener('click', (e) => openSite(card, s.url, e));
    return card;
  });
  const news = h('ol', { class: 'news' });
  homeEl.replaceChildren(
    h(
      'div',
      { class: 'col' },
      h('h1', null, date),
      h(
        'div',
        { class: 'body' },
        h(
          'div',
          null,
          h('h2', null, 'Your sites'),
          sites.length ? h('div', { class: 'sites' }, sites) : h('p', { class: 'none' }, 'The sites you visit most will show here, as you last saw them.'),
          d.folders.length > 0 &&
            h('div', { class: 'folders' }, h('h2', null, 'Bookmark folders'), h('div', null, d.folders.map((f) => h('button', { class: 'opt', onclick: () => openSheet('marks', f.title) }, f.title, h('i', null, String(f.count)))))),
        ),
        h('div', null, h('h2', null, 'Hacker News front page'), news),
      ),
    ),
  );
  M.animate(homeEl, { opacity: [0, 1] }, SOFT);
  if (sites.length) M.animate(sites, { opacity: [0, 1], y: [22, 0] }, { ...SP, delay: M.stagger(0.035) });
  const items = await api.invoke('news');
  news.replaceChildren(
    ...items.map((n) => h('li', { onclick: (e) => leaveTo(n.url, e) }, h('div', { class: 't' }, n.title), h('div', { class: 'm' }, `${n.host}, ${n.points} points`))),
  );
  if (!items.length) news.append(h('li', { class: 'm' }, 'No headlines right now.'));
  else M.animate([...news.children], { opacity: [0, 1], x: [14, 0] }, { ...SP, delay: M.stagger(0.025) });
}

async function leaveTo(url, e) {
  const beside = !!(e && e.shiftKey) && S.tabs.length > 0;
  await closeUi();
  api.send('nav:go', { text: url, newTab: true, beside });
}

// A site card grows into the page it opens.
async function openSite(card, url, e) {
  if (e.shiftKey && S.tabs.length) return leaveTo(url, e);
  const st = stage.getBoundingClientRect();
  const r = $('.shot', card).getBoundingClientRect();
  const fly = h('div', { class: 'fly' });
  const img = $('.shot img', card);
  if (img) fly.append(h('img', { src: img.src, alt: '' }));
  stage.append(fly);
  M.animate(fly, { x: r.left - st.left, y: r.top - st.top, width: r.width, height: r.height }, NOW);
  M.animate(fly, { x: 0, y: 0, width: st.width, height: st.height }, SP);
  await wait(260);
  api.send('nav:go', { text: url, newTab: true });
  await wait(240);
  await closeUi();
  fly.remove();
}

/* ---------- sheets ---------- */

async function openSheet(kind, arg) {
  if (ui === kind) return closeUi();
  if (ui) await closeUi(true);
  ui = kind;
  await coverOn('ui');
  scrim.hidden = false;
  scrim.classList.add('top');
  sheet.className = kind;
  if (kind === 'marks') await buildMarks(arg);
  else buildLook();
  sheet.hidden = false;
  M.animate(sheet, { y: [36, 0], scale: [0.97, 1], opacity: [0, 1] }, SP);
  M.animate(scrim, { opacity: [0, 1] }, SOFT);
  renderTabs();
}

async function buildMarks(startFolder) {
  const { tree, icons } = await api.invoke('marks:get');
  const folders = [];
  const all = [];
  const walk = (nodes, depth, trail) => {
    const own = [];
    for (const n of nodes) {
      if (n.children) {
        const f = { title: n.title, depth, items: [], total: 0 };
        folders.push(f);
        const before = all.length;
        f.items = walk(n.children, depth + 1, trail.concat(n.title));
        f.total = all.length - before;
      } else if (!/placeholder\.url/.test(n.url)) {
        own.push(n);
        all.push(n);
      }
    }
    return own;
  };
  const loose = walk(tree, 0, []);
  const top = { title: 'All bookmarks', depth: 0, items: all, total: all.length };
  const lists = [top, ...(loose.length && folders.length ? [{ title: 'Unsorted', depth: 0, items: loose, total: loose.length }] : []), ...folders];
  let cur = lists.find((f) => f.title === startFolder) || top;

  const rows = h('div', { class: 'rows' });
  const nav = h('nav');
  const filter = h('input', { id: 'filter', placeholder: 'Filter bookmarks', spellcheck: 'false' });
  const draw = (stagger) => {
    const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
    const src = words.length ? all : cur.items;
    const shown = src.filter((m) => words.every((w) => (m.title + ' ' + m.url).toLowerCase().includes(w))).slice(0, 240);
    rows.replaceChildren(
      ...shown.map((m) => {
        const host = hostOf(m.url);
        return h('div', { class: 'row', title: m.url, onclick: (e) => leaveTo(m.url, e) }, fav(icons[host], host || m.title), h('div', null, h('div', { class: 'name' }, m.title), h('div', { class: 'host' }, host)));
      }),
    );
    if (!shown.length) rows.append(h('p', { class: 'none' }, words.length ? 'Nothing matches.' : 'Nothing in this folder itself. Pick a folder inside it.'));
    else if (stagger) M.animate([...rows.children].slice(0, 30), { opacity: [0, 1], y: [10, 0] }, { ...SOFT, delay: M.stagger(0.012) });
    [...nav.children].forEach((b, i) => b.classList.toggle('sel', !words.length && lists[i] === cur));
  };
  nav.append(
    ...lists.map((f) =>
      h('button', { style: `padding-left:${8 + f.depth * 14}px`, onclick: () => ((cur = f), (filter.value = ''), draw(true)) }, h('span', null, f.title), h('i', null, String(f.total)))),
  );
  filter.addEventListener('input', () => draw(false));
  sheet.replaceChildren(
    h('header', null, h('h1', null, 'Bookmarks'), h('p', null, `${all.length} saved. Shift+click opens one beside the page.`)),
    h('div', { class: 'marks' }, nav, h('div', { class: 'scroll' }, filter, rows)),
  );
  draw(true);
  setTimeout(() => filter.focus(), 50);
}

function buildLook() {
  const set = (patch) => api.send('settings:set', patch);
  const s = S.settings;
  const seg = (key, options) => {
    const box = h('div', { class: 'seg' });
    for (const [value, label] of options) {
      box.append(h('button', { class: 'opt' + (s[key] === value ? ' sel' : ''), onclick: (e) => {
        [...box.children].forEach((b) => b.classList.toggle('sel', b === e.currentTarget));
        set({ [key]: value });
      } }, label));
    }
    return box;
  };
  const hue = h('input', { type: 'range', min: '-180', max: '180', step: '1', value: String(s.hue) });
  const presets = h('div', null);
  let box = null;
  let group = '';
  PAIRS.forEach((p, i) => {
    if (p.g !== group) {
      group = p.g;
      box = h('div', { class: 'pairs' });
      presets.append(h('h3', null, group), box);
    }
    const btn = h('button', { class: 'pair' + (i === s.pair ? ' sel' : ''), title: p.name, style: `background:${p.a};color:${p.b}` }, h('u', { style: `background:${p.c || p.b}` }), h('span', null, p.name));
    btn.addEventListener('click', () => {
      presets.querySelectorAll('.pair').forEach((b) => b.classList.toggle('sel', b === btn));
      hue.value = 0;
      set({ pair: i, hue: 0, swap: false });
    });
    box.append(btn);
  });
  hue.addEventListener('input', () => set({ hue: +hue.value }));
  const keys = [
    ['The bar: search, addresses, commands', 'Ctrl+L'], ['New tab', 'Ctrl+T'], ['Step back', 'Ctrl+Space'], ['Bookmarks', 'Ctrl+B'],
    ['Bookmark this page', 'Ctrl+D'], ['Tile a tab beside this one', 'Shift+click it'], ['Find on page', 'Ctrl+F'], ['Close tab', 'Ctrl+W'],
    ['Reopen closed tab', 'Ctrl+Shift+T'], ['Next tab', 'Ctrl+Tab'], ['Proton Pass', 'Ctrl+Shift+X'],
  ];
  const pass = S.pass.state === 'ready' ? `Loaded, version ${S.pass.version}. Sign in once and it stays signed in.` : S.pass.state === 'error' ? 'Could not load: ' + S.pass.error : 'Not found. It is copied from Vivaldi when Vivaldi has it installed.';
  sheet.replaceChildren(
    h('header', null, h('h1', null, 'Look')),
    h(
      'div',
      { class: 'scroll look' },
      h(
        'div',
        null,
        h('h2', null, 'Colours'),
        h('div', { class: 'line' }, h('label', null, 'Shift hue'), hue, h('button', { class: 'opt', onclick: () => set({ swap: !S.settings.swap }) }, 'Swap'), h('button', { class: 'opt', onclick: () => ((hue.value = 0), set({ hue: 0, swap: false })) }, 'Reset')),
        presets,
      ),
      h(
        'div',
        null,
      h('h2', null, 'Tiles'),
      seg('tile', [['main', 'One big, rest stacked'], ['grid', 'Even grid']]),
      h('h2', null, 'Search with'),
      seg('search', Object.entries(ENGINES)),
      h('h2', null, 'Proton Pass'),
      h('p', null, pass),
      S.pass.state === 'ready' && h('button', { class: 'opt', onclick: () => closeUi().then(() => api.send('pass:open')) }, 'Open Proton Pass'),
      h('h2', null, 'Bookmarks'),
      h('button', { class: 'opt', onclick: () => api.send('marks:import') }, 'Import again from Vivaldi'),
      h('h2', null, 'Keys'),
      h('div', { class: 'keys' }, keys.flatMap(([a, b]) => [h('span', null, a), h('span', null, b)])),
      ),
    ),
  );
}

/* ---------- closing whatever is open ---------- */

async function closeUi(keep) {
  const was = ui;
  if (!was) return;
  ui = null;
  if (was === 'bar' && keep && !S.tabs.length && bar.mode === 'new') {
    // Nothing is open, so home stays where it is and the next surface opens over it.
  } else if (was === 'bar') {
    await M.animate(barEl, { opacity: 0, y: -8 }, { type: 'tween', duration: 0.11 });
    barEl.hidden = true;
    M.animate(barEl, { y: 0 }, NOW);
    homeEl.hidden = true;
    scrim.hidden = true;
  } else if (was === 'over') {
    mode = 'page';
    layoutPanes(true);
    if (!keep) await wait(380);
  } else {
    await M.animate(sheet, { y: 24, opacity: 0 }, { type: 'tween', duration: 0.12 });
    sheet.hidden = true;
    scrim.hidden = true;
    scrim.classList.remove('top');
  }
  renderTabs();
  if (!keep) coverOff('ui');
  if (!keep && !S.tabs.length) {
    if (homeEl.hidden) openBar('new');
    else {
      ui = 'bar';
      q.focus();
    }
  }
}

/* ---------- find ---------- */

function openFind() {
  if (!active()) return;
  if (findEl.hidden) {
    findEl.hidden = false;
    M.animate(findEl, { width: [0, 236], opacity: [0, 1] }, SP);
    renderTabs();
  }
  findq.focus();
  findq.select();
}
function closeFind() {
  if (findEl.hidden) return;
  api.send('find:stop');
  findEl.hidden = true;
  $('#count').textContent = '';
  renderTabs();
}
findq.addEventListener('input', () => (findq.value ? api.send('find', findq.value, true) : api.send('find:stop')));
findEl.addEventListener('submit', (e) => e.preventDefault());
findq.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') api.send('find', findq.value, !e.shiftKey);
  if (e.key === 'Escape') {
    e.stopPropagation();
    closeFind();
  }
});
api.on('found', (r) => ($('#count').textContent = r.total ? `${r.active}/${r.total}` : 'none'));

/* ---------- wiring ---------- */

$('#back').onclick = () => api.send('nav:back');
$('#fwd').onclick = () => api.send('nav:forward');
$('#reload').onclick = () => api.send('nav:reload');
$('#plus').onclick = () => openBar('new');
$('#b-over').onclick = () => openOver();
$('#b-marks').onclick = () => openSheet('marks');
$('#b-look').onclick = () => openSheet('look');
$('#b-pass').onclick = () => api.send('pass:open');
$('#w-min').onclick = () => api.send('win:min');
$('#w-max').onclick = () => api.send('win:max');
$('#w-close').onclick = () => api.send('win:close');
$('#drag').ondblclick = () => api.send('win:max');
scrim.onclick = () => closeUi();
homeEl.addEventListener('mousedown', (e) => e.target === homeEl && S.tabs.length && closeUi());

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (ui === 'bar' && !S.tabs.length) return q.select();
    if (ui) return closeUi();
  }
  if (ui !== 'over') return;
  const n = S.tabs.length;
  const cols = overRects().cols || 1;
  const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
  if (step) {
    pickAt = Math.max(0, Math.min(n - 1, pickAt + step));
    markPick();
  } else if (e.key === 'Enter' && S.tabs[pickAt]) pick(S.tabs[pickAt].id);
  else if (e.key === 'Delete' && S.tabs[pickAt]) api.send('tab:close', S.tabs[pickAt].id);
});

api.on('cmd', (name, a) => {
  const run = {
    bar: () => openBar(a || 'edit'),
    overview: () => openOver(),
    marks: () => openSheet('marks'),
    look: () => openSheet('look'),
    find: async () => {
      if (ui) await closeUi();
      openFind();
    },
    tile: async () => {
      if (ui) await closeUi();
      retile('tile', a);
    },
    untile: async () => {
      if (ui) await closeUi();
      retile('untile', a);
    },
  }[name];
  if (run) run();
});

api.on('state', (s) => {
  const first = !S;
  S = s;
  applyLook();
  renderTabs(first ? false : undefined);
  if (ui === 'over' && !S.tabs.length) {
    ui = null;
    mode = 'page';
    coverOff('ui');
  }
  layoutPanes(covers.size > 0);
  if (ui === 'over') markPick();
  sendRects();
  if (!S.tabs.length && !ui) openBar('new');
});

new ResizeObserver(() => {
  if (!S) return;
  renderTabs(false);
  layoutPanes(false);
  sendRects();
}).observe(stage);

api.send('ui:ready');
