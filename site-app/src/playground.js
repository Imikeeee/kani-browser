// The Kani window, live in the page. Colours come from Kani's own engine: ui/roll.js and ui/pairs.js,
// loaded as text and run as-is so the site never drifts from the browser.
import rollSrc from '../../ui/roll.js?raw';
import pairsSrc from '../../ui/pairs.js?raw';
import './playground.css';

const Roll = new Function(`${rollSrc}\nreturn Roll;`)();
const PAIRS = new Function(`${pairsSrc}\nreturn PAIRS;`)();

/* ---------- icons: the same paths as ui/ui.js ---------- */
const I = {
  back: '<path d="M10 3 5 8l5 5"/>',
  fwd: '<path d="m6 3 5 5-5 5"/>',
  reload: '<path d="M13 8a5 5 0 1 1-1.6-3.7"/><path d="M13 2.8v2.7h-2.7"/>',
  plus: '<path d="M8 3v10M3 8h10"/>',
  mail: '<rect x="2" y="3.5" width="12" height="9" rx="1.5"/><path d="M2.5 5l5.5 4 5.5-4"/>',
  claude: '<path d="M2.5 4a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 13.5 4v5.5A1.5 1.5 0 0 1 12 11H7l-3 2.5V11a1.5 1.5 0 0 1-1.5-1.5z"/>',
  look: '<circle cx="8" cy="8" r="5.5"/><path class="fill" d="M8 2.5a5.5 5.5 0 0 1 0 11z"/>',
  min: '<path d="M3 8h10"/>',
  max: '<path d="M3.5 3.5h9v9h-9z"/>',
  close: '<path d="m3.5 3.5 9 9M12.5 3.5l-9 9"/>',
  down: '<path d="m4.5 6.5 3.5 3.5 3.5-3.5"/>',
  clip: '<path d="M12.5 7.5 8 12a3 3 0 0 1-4.2-4.2l4.6-4.6a2 2 0 0 1 2.8 2.8L6.7 10.5a1 1 0 0 1-1.4-1.4L9.5 5"/>',
  send: '<path d="M8 13V3M3.5 7.5 8 3l4.5 4.5"/>',
  dockL: '<rect x="2.5" y="3" width="11" height="10" rx="1.5"/><path d="M6.5 3v10"/>',
  dockR: '<rect x="2.5" y="3" width="11" height="10" rx="1.5"/><path d="M9.5 3v10"/>',
  float: '<rect x="2.5" y="3" width="11" height="10" rx="1.5"/><rect x="5" y="5.5" width="6" height="5" rx="1" class="fill"/>',
  full: '<rect x="2.5" y="3" width="11" height="10" rx="1.5" class="fill"/>',
  search: '<circle cx="7" cy="7" r="4"/><path d="m10 10 3 3"/>',
  check: '<path d="m3.5 8.5 3 3 6-7"/>',
  star: '<path d="m8 2.5 1.7 3.5 3.8.5-2.8 2.6.7 3.8L8 11.1 4.6 12.9l.7-3.8L2.5 6.5l3.8-.5z"/>',
  grid: '<rect x="2.5" y="3" width="4.5" height="4.5" rx="1"/><rect x="9" y="3" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="9.5" width="4.5" height="4.5" rx="1"/>',
  copy: '<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5"/>',
  ext: '<path d="M9 2.5h4.5V7M13.5 2.5 7.5 8.5M12 9.5v3a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3"/>',
  shield: '<path d="M8 2 3 4v4c0 3 2.1 5 5 6 2.9-1 5-3 5-6V4z"/>',
};
const svg = (k) => `<svg viewBox="0 0 16 16" aria-hidden="true">${I[k]}</svg>`;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* ---------- state ---------- */
const start = PAIRS.find((p) => p.name === 'Night pool') || PAIRS[0];
const S = {
  picked: { ...start },
  base: { ...start },
  hue: 0,
  surface: 'clear',
  tones: 0,
  rolled: [],
  kept: [],
  tabs: [],
  active: 1,
  bar: false,
  barQ: '',
  barSel: 0,
  barNote: false,
  tiled: null, // up to four tab ids, in the order they sit
  over: false, // the tab grid (Ctrl+G)
  os: 'win',
  look: false,
  ai: false,
  mail: false,
  aiTab: 'page',
  chatMenu: false,
  picker: false,
  browserOn: true,
  acct: 'SK',
  model: 'Opus 5.5',
  effort: 'Low',
  chat: [],
  busy: false,
  mailSel: 0,
  mailBox: 'all',
  mailLay: 'stream', // Stream | Split | Command, as in the real Mail header. Split needs Full.
  place: { mail: 'right', look: 'left', ai: 'right' }, // left | float | full | right, as in the real panel headers
  mailRead: false, // Stream and Command: a message is open over the list
  tabPos: 'top', // top | bottom | left | right, as Look > Settings > Tab bar
  compact: false, // Ctrl+Shift+S: the strip lies over the page and hides until the pointer is at its edge
  twin: false, // Ctrl+Shift+M: the tab as a desktop and a phone, side by side
  ws: 0, // the workspace in sight (Ctrl+Alt+1..9)
  shield: false,
  shieldOn: true,
  nextId: 1,
};

/* ---------- Sean's real sites ----------
   Only these hosts ever reach an <iframe>, always as https://<host> rebuilt from a parsed URL,
   never the raw text someone typed. Everything else gets a note instead. */
const SITES = {
  'prettierweb.com': { title: 'PrettierWeb', fav: 'P', about: 'PrettierWeb is Kani\'s own site in San Diego: everything being built right now, from the browser to the city map, in one place.' },
  'daygo.city': { title: 'Daygo City', fav: 'D', about: 'Daygo City is a free isometric 3D map of San Diego. Turn it, zoom in, search any street or park, and watch the city from sunrise to night. Every real building, street and tree, built from open data.' },
  'cantmute.me': { title: 'CantMute.me', fav: 'C', about: 'CantMute.me holds Kani\'s songs, each one a form in a living sky. Press play.' },
};
const FRAME_SANDBOX = 'allow-scripts allow-same-origin allow-forms';
// GitHub refuses to be framed (X-Frame-Options: DENY), so these open as a card with a real link out.
const REPOS = {
  atrium: { title: 'Atrium', fav: 'A', url: 'https://github.com/prettierweb/atrium', about: 'A file explorer for Windows that sits on the desktop\'s own glass.' },
  winv: { title: 'WinV', fav: 'W', url: 'https://github.com/prettierweb/winv', about: 'A better Win+V for Windows 11: clipboard history with pins, search, secret masking and a theme file.' },
};
const DOWNLOAD = 'https://kani.prettierweb.com';

function safeUrl(raw) {
  let s = String(raw || '').trim();
  if (!s || /\s/.test(s)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = `https://${s}`;
  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password || u.port) return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  if (!Object.hasOwn(SITES, host)) return null;
  return `https://${host}${u.pathname}${u.search}${u.hash}`;
}
const hostOf = (url) => new URL(url).hostname;

// What a tab is showing: { page: 'web', url } | { page: 'repo', key } | { page: 'log' } | { page: 'home' }
function meta(at) {
  if (at.page === 'web') { const h = hostOf(at.url); return { ...SITES[h], host: h }; }
  if (at.page === 'repo') return { ...REPOS[at.key], host: 'github.com' };
  if (at.page === 'log') return { title: 'Release notes', host: 'kani.prettierweb.com', fav: 'K' };
  if (at.page === 'md') return { title: 'launch.md', host: 'E:/vibecoding/kani', fav: 'M', about: 'A Markdown file Kani opened as a page: a launch checklist with live checkboxes, a code block with a copy button, and Edit to change it in place.' };
  if (at.page === 'peek') return { title: 'Reading list', host: 'kani.prettierweb.com', fav: 'R', about: 'A reading list. Rest on any link for half a second and Link Peek opens a live preview of it over the page.' };
  if (at.page === 'dev') return { title: 'Hearth Coffee', host: 'localhost:5173', fav: 'H', about: 'A coffee shop site in progress, served from localhost:5173. Press Ctrl+Shift+M and Kani shows it as a desktop and an iPhone side by side, scrolling and following links together.' };
  return { title: 'New tab', host: '', fav: 'N' };
}
const here = (t) => t.hist[t.pos];
const mkTab = (at) => ({ id: S.nextId++, hist: [at], pos: 0 });
S.tabs = [mkTab({ page: 'web', url: 'https://prettierweb.com/' }), mkTab({ page: 'web', url: 'https://daygo.city/' }), mkTab({ page: 'home' })];
// Essentials: pinned tabs, drawn as small tiles before the tabs and in sight in every workspace.
S.tabs.push({ ...mkTab({ page: 'log' }), pin: true }, { ...mkTab({ page: 'web', url: 'https://cantmute.me/' }), pin: true });
// Workspaces: named sets of tabs in one window. S.tabs is always the Essentials plus the tabs of the one in sight;
// the others wait here.
const SPACES = [
  { name: 'Main', hue: '', tabs: [] },
  { name: 'Dev', hue: '#ffb048', tabs: [mkTab({ page: 'dev', key: 'home' }), mkTab({ page: 'md' })] },
  { name: 'Reading', hue: '#ff5ca0', tabs: [mkTab({ page: 'peek' })] },
];

// The address bar's history: Sean's projects, in the order he would reach for them.
const SUGGEST = [
  { label: 'prettierweb.com', sub: 'PrettierWeb', name: 'PrettierWeb', fav: 'P', at: { page: 'web', url: 'https://prettierweb.com/' } },
  { label: 'daygo.city', sub: 'Daygo City', name: 'Daygo City', fav: 'D', at: { page: 'web', url: 'https://daygo.city/' } },
  { label: 'cantmute.me', sub: 'CantMute.me', name: 'CantMute.me', fav: 'C', at: { page: 'web', url: 'https://cantmute.me/' } },
  { label: 'Atrium · GitHub', sub: 'github.com/prettierweb/atrium', name: 'Atrium', fav: 'A', at: { page: 'repo', key: 'atrium' } },
  { label: 'WinV · GitHub', sub: 'github.com/prettierweb/winv', name: 'WinV', fav: 'W', at: { page: 'repo', key: 'winv' } },
  { label: 'Kani Release Notes', sub: 'kani.prettierweb.com', name: 'Kani Release Notes', fav: 'K', at: { page: 'log' } },
  { label: 'will google hire me if i burn a billion tokens a day', sub: 'Recent search · 2m ago', name: 'Token Burn', fav: '?', at: { page: 'log' } },
  { label: 'is building your own browser a cry for help', sub: 'Recent search · 1h ago', name: 'Browser Life', fav: '?', at: { page: 'log' } },
];
function resolve(q) {
  const l = q.trim().toLowerCase();
  if (!l) return null;
  const named = SUGGEST.find((x) => [x.label, x.sub, x.label.split(' · ')[0]].some((n) => n.toLowerCase() === l));
  if (named) return named.at;
  const gh = l.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/prettierweb\/(atrium|winv)\/?$/);
  if (gh) return { page: 'repo', key: gh[1] };
  const url = safeUrl(q);
  return url ? { page: 'web', url } : null;
}

/* ---------- colour ---------- */
const turnHex = (h, deg) => {
  if (!deg || !h) return h;
  const c = Roll.lch(h);
  return Roll.hex({ ...c, H: c.H + deg });
};
function palette() {
  const p = S.base;
  return { a: turnHex(p.a, S.hue), b: turnHex(p.b, S.hue), c: p.c ? turnHex(p.c, S.hue) : null, d: p.d ? turnHex(p.d, S.hue) : null, dark: p.dark, name: p.name };
}

/* ---------- build the window ---------- */
const desk = document.getElementById('desk');
const fit = document.getElementById('pgFit');
if (desk) {
  desk.addEventListener('pointerdown', () => desk.classList.add('is-active'));
  desk.addEventListener('pointerleave', () => desk.classList.remove('is-active'));
}

function build() {
  desk.innerHTML = `
    <div class="desk-wall" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <div class="desk-bar" aria-hidden="true"><span class="db-ws"><b>1</b><i>2</i><i>3</i><i>4</i></span><span class="db-mid">kani</span><span class="db-clock" id="kClock"></span></div>
    <p class="desk-toast" id="kToast" aria-live="polite"></p>
    <div class="kw" id="kw" role="application" aria-label="Kani Browser, interactive demo">
      <header class="k-strip">
        <button class="k-ws" data-k="ws" id="kWs" title="Workspace: click to switch (Ctrl+Alt+1 to 9)"><i></i><b></b></button>
        <div class="k-nav">
          <button data-k="back" title="Back (Alt+Left)">${svg('back')}</button>
          <button data-k="fwd" title="Forward (Alt+Right)" disabled>${svg('fwd')}</button>
          <button data-k="reload" title="Reload (Ctrl+R)">${svg('reload')}</button>
        </div>
        <div class="k-pins" id="kPins"></div>
        <div class="k-tabs" id="kTabs"></div>
        <button class="k-btn" data-k="plus" title="New tab (Ctrl+T)">${svg('plus')}</button>
        <button class="k-untile" data-k="untile" hidden title="Untile all tiled tabs">Untile</button>
        <div class="k-drag"></div>
        <div class="k-tools">
          <button data-k="over" id="kbOver" title="See every tab, the grid (Ctrl+G)">${svg('grid')}</button>
          <button data-k="mail" id="kbMail" title="Mail: every account in one inbox (Ctrl+M)">${svg('mail')}</button>
          <button data-k="shield" id="kbShield" title="Kani Shields: what is blocked on this site">${svg('shield')}</button>
          <button data-k="look" id="kbLook" title="Look, settings and every key (Ctrl+,)">${svg('look')}</button>
          <button data-k="ai" id="kbAi" class="k-sep" title="AI Dashboard: ask about this page, give a task (Ctrl+E)">${svg('claude')}</button>
        </div>
        <div class="k-win">
          <button data-k="min" title="Minimise">${svg('min')}</button>
          <button data-k="max" title="Maximise">${svg('max')}</button>
          <button data-k="close" class="k-close" title="Close">${svg('close')}</button>
        </div>
      </header>
      <div class="k-stage">
        <div class="k-overbar" id="kOverBar" hidden><b id="kOverN"></b><span>Click a card to go to it. Shift and click cards to tile up to four.</span><button class="kb sm" data-k="untile" id="kOverUntile">Untile all</button></div>
        <div class="k-panes" id="kPanes"></div>
        <div class="k-peek" id="kPeek" hidden></div>
        <div class="k-bar" id="kBar" hidden></div>
        <aside class="k-sheet k-look" id="kLook" hidden></aside>
        <aside class="k-sheet k-mail" id="kMail" hidden></aside>
        <aside class="k-dock" id="kAi" hidden></aside>
      </div>
      <div class="k-ctx" id="kCtx" role="menu" hidden></div>
      <div class="k-shield" id="kShield" hidden></div>
    </div>`;
  renderTabs();
  renderPanes();
  renderLook();
  renderAi();
  renderMail();
  layoutPanels();
  apply(true);
  wire();
  scale();
  new ResizeObserver(scale).observe(fit);
  setInterval(tickTasks, 1000);
}

const $ = (sel, el = desk) => el.querySelector(sel);
const $$ = (sel, el = desk) => [...el.querySelectorAll(sel)];

const DESK_W = 1200;
const DESK_H = 760;
let deskScale = 1;
function scale() {
  const s = Math.min(1, fit.clientWidth / DESK_W);
  deskScale = s;
  desk.style.transform = `scale(${s})`;
  fit.style.height = `${DESK_H * s}px`;
}

function apply(snap) {
  const kw = $('#kw');
  const p = palette();
  if (snap) kw.classList.add('snap');
  kw.style.setProperty('--a', p.a);
  kw.style.setProperty('--b', p.b);
  kw.style.setProperty('--c', p.c || p.b);
  kw.style.setProperty('--d', p.d || `color-mix(in oklch, ${p.a} 88%, ${p.b})`);
  kw.classList.toggle('clear', S.surface === 'clear');
  kw.classList.toggle('light', !p.dark);
  if (snap) requestAnimationFrame(() => requestAnimationFrame(() => kw.classList.remove('snap')));
  syncLook();
}

/* ---------- tabs and panes ---------- */
const tabById = (id) => S.tabs.find((t) => t.id === id);
function renderTabs() {
  const shown = S.tiled || [S.active];
  const ws = SPACES[S.ws];
  $('#kWs b').textContent = ws.name;
  $('#kWs').style.setProperty('--wsc', ws.hue);
  $('#kPins').innerHTML = S.tabs.filter((t) => t.pin).map((t) => {
    const m = meta(here(t));
    const on = t.id === S.active;
    return `<div class="k-tab k-pin${on ? ' on' : ''}${shown.includes(t.id) && !on ? ' shown' : ''}" data-tab="${t.id}" title="${esc(m.title)}, in Essentials: here in every workspace"><span class="fav">${esc(m.fav)}</span></div>`;
  }).join('');
  $('#kTabs').innerHTML = S.tabs.filter((t) => !t.pin).map((t) => {
    const m = meta(here(t));
    const on = t.id === S.active;
    return `
    <div class="k-tab${on ? ' on' : ''}${shown.includes(t.id) && !on ? ' shown' : ''}" data-tab="${t.id}" title="${esc(m.title)}${m.host ? ' · ' + esc(m.host) : ''}${on ? ' (click or Ctrl+L for the address bar)' : ''}">
      <span class="fav">${esc(m.fav)}</span>
      <span class="name">${esc(m.title)}</span>
      ${on && m.host ? `<span class="host">${esc(m.host)}</span>` : ''}
      <button class="x" data-x="${t.id}" title="Close tab (Ctrl+W)">${svg('close')}</button>
    </div>`;
  }).join('');
  $('.k-strip [data-k="untile"]').hidden = !S.tiled;
  $('#kbOver').classList.toggle('live', S.over);
  const t = tabById(S.active);
  $('[data-k="back"]').disabled = !t || t.pos === 0;
  $('[data-k="fwd"]').disabled = !t || t.pos >= t.hist.length - 1;
}

// Every tab keeps its own pane, so a live site is never reloaded by switching or tiling tabs.
const paneKey = (at) => `${at.page}|${at.url || at.key || ''}`;
function renderPanes() {
  const shown = S.over ? S.tabs.map((t) => t.id) : (S.tiled || [S.active]);
  const box = $('#kPanes');
  box.className = `k-panes${S.over ? ' over' : S.tiled ? ' tiled' : ''}`;
  box.dataset.n = String(shown.length);
  box.style.setProperty('--cols', String(shown.length <= 4 ? 2 : 3));
  const mine = new Set(S.tabs.map((t) => t.id));
  const live = new Set([...mine, ...SPACES.flatMap((s) => s.tabs.map((t) => t.id))]);
  $$('.k-pane', box).forEach((p) => {
    if (!live.has(+p.dataset.pane)) p.remove();
    else if (!mine.has(+p.dataset.pane)) { p.hidden = true; p.className = 'k-pane'; } // a tab of another workspace: kept, so its site is not reloaded
  });
  S.tabs.forEach((t) => {
    let p = $(`[data-pane="${t.id}"]`, box);
    if (!p) {
      p = document.createElement('div');
      p.dataset.pane = t.id;
      p.hidden = true;
      p.innerHTML = `<div class="k-cap"><span class="fav"></span><span class="name"></span><span class="host"></span><em class="num"></em><button class="x" data-x="${t.id}" title="Close tab">${svg('close')}</button></div>`;
      box.append(p);
    }
    const at = here(t);
    const key = paneKey(at);
    const m = meta(at);
    if (p.dataset.key !== key) {
      p.dataset.key = key;
      $('.pg', p)?.remove();
      p.insertAdjacentHTML('beforeend', `<div class="pg${at.page === 'web' ? ' pg-web' : ''}" data-lenis-prevent>${PAGES[at.page](at)}</div>`);
      if (at.page === 'repo') hydrateRepo(at.key);
    }
    $('.k-cap .fav', p).textContent = m.fav;
    $('.k-cap .name', p).textContent = m.title;
    $('.k-cap .host', p).textContent = m.host;
    const ti = S.tiled ? S.tiled.indexOf(t.id) : -1;
    const num = $('.k-cap .num', p);
    num.textContent = ti >= 0 ? String(ti + 1) : '';
    num.hidden = ti < 0;
    const i = shown.indexOf(t.id);
    const was = p.hidden;
    p.className = `k-pane${t.id === S.active ? ' on' : ''}${i === 0 ? ' lead' : ''}${S.over && ti >= 0 ? ' grouped' : ''}`;
    p.hidden = i < 0;
    p.style.order = String(Math.max(i, 0));
    p.style.setProperty('--i', String(Math.max(i, 0)));
    if (!p.hidden && (was || S.over !== p.wasOver)) { p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter'); }
    p.wasOver = S.over;
  });
  $('#kOverBar').hidden = !S.over;
  $('#kOverN').textContent = `${S.tabs.length} ${S.tabs.length === 1 ? 'tab' : 'tabs'}`;
  $('#kOverUntile').hidden = !S.tiled;
  renderTwin();
}

function setActive(id) {
  S.active = id;
  if (S.tiled && !S.tiled.includes(id)) S.tiled = null;
  renderTabs();
  renderPanes();
}
// Shift and click: add a tab to the tiled group (up to four), or take it out again.
function tile(id) {
  const g = S.tiled ? [...S.tiled] : [S.active];
  const at = g.indexOf(id);
  if (at >= 0) {
    if (g.length < 2) return;
    g.splice(at, 1);
    if (id === S.active) S.active = g[0];
  } else if (g.length >= 4) {
    g[3] = id;
    toast('Four tabs is the most Kani tiles at once');
  } else g.push(id);
  S.tiled = g.length > 1 ? g : null;
  renderTabs();
  renderPanes();
}
function untile() {
  S.tiled = null;
  renderTabs();
  renderPanes();
}
function closeTab(id) {
  const i = S.tabs.findIndex((t) => t.id === id);
  if (i < 0) return;
  if (S.tabs[i].pin) {
    const next = S.tabs.find((t) => !t.pin);
    toast('Essentials stay put. Unpin one to close it.');
    if (S.active === id && next) setActive(next.id);
    return;
  }
  S.tabs.splice(i, 1);
  if (!S.tabs.length) S.tabs.push(mkTab({ page: 'home' }));
  if (S.tiled && S.tiled.includes(id)) {
    S.tiled = S.tiled.filter((x) => x !== id);
    if (S.tiled.length < 2) S.tiled = null;
  }
  if (S.active === id) S.active = S.tabs[Math.min(i, S.tabs.length - 1)].id;
  renderTabs();
  renderPanes();
}
const MAX_TABS = 8;
function newTab() {
  if (S.tabs.length >= MAX_TABS) return setActive(S.tabs[S.tabs.length - 1].id);
  const t = mkTab({ page: 'home' });
  S.tabs.push(t);
  setActive(t.id);
  return openBar();
}
// The tab already showing this page, or a new one for it.
function tabFor(at) {
  const key = paneKey(at);
  let t = S.tabs.find((x) => paneKey(here(x)) === key);
  if (!t) {
    if (S.tabs.length >= MAX_TABS) closeTab(S.tabs.find((x) => x.id !== S.active && !x.pin).id);
    t = mkTab(at);
    S.tabs.push(t);
  }
  return t;
}
function navigate(at) {
  const t = tabById(S.active);
  if (!t) return;
  if (paneKey(here(t)) !== paneKey(at)) {
    t.hist = t.hist.slice(0, t.pos + 1);
    t.hist.push(at);
    t.pos = t.hist.length - 1;
  }
  closeBar();
  renderTabs();
  renderPanes();
}
function step(by) {
  const t = tabById(S.active);
  const pos = t.pos + by;
  if (pos < 0 || pos >= t.hist.length) return;
  t.pos = pos;
  renderTabs();
  renderPanes();
}

function duplicateTab(id) {
  const src = tabById(id);
  if (!src) return;
  if (S.tabs.length >= MAX_TABS) return toast(`Kani keeps ${MAX_TABS} tabs here at most`);
  const t = { id: S.nextId++, hist: src.hist.map((at) => ({ ...at })), pos: src.pos };
  S.tabs.splice(S.tabs.indexOf(src) + 1, 0, t);
  setActive(t.id);
}

/* ---------- right-click on a tab or a grid card ---------- */
let ctxId = 0;
function openCtx(id, x, y) {
  const t = tabById(id);
  if (!t) return;
  ctxId = id;
  const inGroup = !!S.tiled && S.tiled.includes(id);
  const alone = !S.tiled && id === S.active && S.tabs.length < 2;
  const item = (act, label, keys, off) => `<button role="menuitem" data-ctx="${act}"${off ? ' disabled' : ''}><span>${label}</span>${keys ? `<kbd>${keys}</kbd>` : ''}</button>`;
  const el = $('#kCtx');
  el.innerHTML = `
    <p class="ctx-head"><span class="fav">${esc(meta(here(t)).fav)}</span>${esc(meta(here(t)).title)}</p>
    ${inGroup ? item('untile', 'Untile', 'Shift+Click') : item('tile', 'Tile beside', 'Shift+Click', alone)}
    ${S.tiled ? item('untileall', 'Untile all') : ''}
    <hr>
    ${item(t.pin ? 'unpin' : 'pin', t.pin ? 'Unpin from Essentials' : 'Pin to Essentials')}
    ${t.pin ? '' : SPACES.map((s, i) => (i === S.ws ? '' : item(`move${i}`, `Move to ${esc(s.name)}`))).join('')}
    <hr>
    ${item('dup', 'Duplicate tab', '', S.tabs.length >= MAX_TABS)}
    ${item('close', 'Close tab', 'Ctrl+W')}`;
  placeCtx(x, y);
}
function placeCtx(x, y) {
  const el = $('#kCtx');
  el.hidden = false;
  const kw = $('#kw');
  const r = kw.getBoundingClientRect();
  const W = el.offsetWidth;
  const H = el.offsetHeight;
  const lx = (x - r.left) / deskScale;
  const ly = (y - r.top) / deskScale;
  el.style.left = `${Math.min(Math.max(lx, 6), kw.clientWidth - W - 6)}px`;
  el.style.top = `${ly + H > kw.clientHeight - 6 ? Math.max(6, ly - H) : ly}px`;
  el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
  $('button:not([disabled])', el)?.focus({ preventScroll: true });
}
function closeCtx() {
  const el = $('#kCtx');
  if (!el || el.hidden) return false;
  el.hidden = true;
  return true;
}
function ctxDo(act) {
  const id = ctxId;
  closeCtx();
  if (!tabById(id)) return undefined;
  if (act === 'tile') {
    // Tiling the tab you are on means bringing the next tab in beside it.
    if (!S.tiled && id === S.active) {
      const i = S.tabs.findIndex((t) => t.id === id);
      return tile(S.tabs[(i + 1) % S.tabs.length].id);
    }
    return tile(id);
  }
  if (act === 'untile') return tile(id);
  if (act === 'untileall') return untile();
  if (act === 'dup') return duplicateTab(id);
  if (act === 'close') return closeTab(id);
  if (act === 'pin' || act === 'unpin') {
    const t = tabById(id);
    if (act === 'pin') { t.pin = true; S.tiled = null; } else delete t.pin;
    toast(act === 'pin' ? 'Pinned to Essentials: here in every workspace' : 'Back among the tabs');
    renderTabs();
    return renderPanes();
  }
  if (act.startsWith('move')) return moveTab(id, +act.slice(4));
  return undefined;
}

/* ---------- workspaces (Ctrl+Alt+1..9) ---------- */
function setWs(i, quiet) {
  if (!SPACES[i] || i === S.ws) return;
  const from = SPACES[S.ws];
  from.tabs = S.tabs.filter((t) => !t.pin);
  from.active = S.active;
  from.tiled = S.tiled;
  const to = SPACES[i];
  if (!to.tabs.length) to.tabs = [mkTab({ page: 'home' })];
  S.ws = i;
  S.tabs = [...S.tabs.filter((t) => t.pin), ...to.tabs];
  S.active = S.tabs.some((t) => t.id === to.active) ? to.active : to.tabs[0].id;
  S.tiled = to.tiled && to.tiled.every((id) => tabById(id)) ? to.tiled : null;
  to.tabs = [];
  S.over = false;
  closeBar();
  closePeek();
  renderTabs();
  renderPanes();
  if (!quiet) toast(`${to.name} workspace · Ctrl+Alt+${i + 1}`);
}
function moveTab(id, i) {
  const at = S.tabs.findIndex((t) => t.id === id);
  if (at < 0 || !SPACES[i]) return;
  const [t] = S.tabs.splice(at, 1);
  SPACES[i].tabs.push(t);
  if (!S.tabs.some((x) => !x.pin)) S.tabs.push(mkTab({ page: 'home' }));
  if (S.tiled) { S.tiled = S.tiled.filter((x) => x !== id); if (S.tiled.length < 2) S.tiled = null; }
  if (S.active === id) S.active = (S.tabs.find((x) => !x.pin) || S.tabs[0]).id;
  toast(`Moved to ${SPACES[i].name}`);
  renderTabs();
  renderPanes();
}
function openWsMenu() {
  const el = $('#kCtx');
  el.innerHTML = `<p class="ctx-head">Workspaces</p>${SPACES.map((s, i) => `<button role="menuitem" data-wsgo="${i}"${i === S.ws ? ' class="sel"' : ''}><span><i class="ws-dot"${s.hue ? ` style="background:${s.hue}"` : ''}></i>${esc(s.name)}</span><kbd>Ctrl+Alt+${i + 1}</kbd></button>`).join('')}`;
  const r = $('#kWs').getBoundingClientRect();
  placeCtx(r.left, r.bottom + 6 * deskScale);
}

/* ---------- where the tab bar sits, and Compact (Ctrl+Shift+S) ---------- */
function setTabPos(p) {
  S.tabPos = p;
  $('#kw').dataset.tabpos = p;
}
let stripT = 0;
function stripShow(on) {
  clearTimeout(stripT);
  const kw = $('#kw');
  if (on) return kw.classList.add('strip-on');
  stripT = setTimeout(() => { if (!S.bar && $('#kCtx').hidden) kw.classList.remove('strip-on'); }, 320);
  return undefined;
}
function setCompact(on) {
  S.compact = on ?? !S.compact;
  const kw = $('#kw');
  kw.classList.toggle('compact', S.compact);
  kw.classList.toggle('strip-on', S.compact);
  clearTimeout(stripT);
  // let the strip be seen lying over the page, then let it go
  if (S.compact) stripT = setTimeout(() => stripShow(false), 1100);
}

/* ---------- Live Mobile Twin (Ctrl+Shift+M): the tab as a desktop and an iPhone ---------- */
function renderTwin() {
  const box = $('#kPanes');
  let el = $('#kTwin');
  const t = tabById(S.active);
  const show = S.twin && !S.over && !S.tiled && !!t;
  box.classList.toggle('twin', show);
  if (!show) { el?.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.className = 'k-twin';
    el.id = 'kTwin';
    el.innerHTML = `<p class="tw-cap"><b>iPhone</b><span>390 × 844</span><button data-k="twin" title="Close the twin (Ctrl+Shift+M)">${svg('close')}</button></p>
      <div class="tw-phone"><i class="tw-island"></i><div class="tw-fit"><div class="pg tw-screen" data-lenis-prevent></div></div></div>`;
    box.append(el);
  }
  const at = here(t);
  const key = paneKey(at);
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  const sc = $('.tw-screen', el);
  sc.className = `pg tw-screen${at.page === 'web' ? ' pg-web' : ''}`;
  sc.innerHTML = PAGES[at.page](at);
  sc.scrollTop = 0;
}
function setTwin(on) {
  S.twin = on ?? !S.twin;
  if (S.twin) { S.tiled = null; S.over = false; }
  renderTabs();
  renderPanes();
}
// Scroll either screen and the other follows, by how far down the page it is.
const twLock = { el: null, until: 0 };
function twinScroll(e) {
  if (!S.twin) return;
  const a = $('.k-pane.on > .pg');
  const b = $('#kTwin .tw-screen');
  const from = e.target;
  if (!a || !b || (from !== a && from !== b)) return;
  const now = performance.now();
  if (twLock.el === from && now < twLock.until) return;
  const to = from === a ? b : a;
  const max = from.scrollHeight - from.clientHeight;
  const top = max > 0 ? (from.scrollTop / max) * (to.scrollHeight - to.clientHeight) : 0;
  if (Math.abs(to.scrollTop - top) < 1) return;
  twLock.el = to;
  twLock.until = now + 140;
  to.scrollTop = top;
}

/* ---------- Kani Shields ---------- */
function openShield(demo) {
  const el = $('#kShield');
  const host = meta(atOf()).host || 'this tab';
  const on = S.shieldOn;
  const row = (b, s) => `<li>${svg('check')}<div><b>${b}</b><span>${s}</span></div></li>`;
  el.dataset.demo = demo ? '1' : '';
  el.innerHTML = `
    <div class="sd-head"><b>Kani Shields</b><span>${esc(host)}</span><button class="tog${on ? ' on' : ''}" data-k="shieldtog">${on ? 'On' : 'Off'}</button></div>
    ${demo && on ? '<p class="sd-link"><s>daygo.city/?utm_source=mail&amp;fbclid=Iw4r9</s><b>daygo.city/</b><span>Cleaned before the request left</span></p>' : ''}
    <ul class="sd-list${on ? '' : ' off'}">
      ${row('Ads and trackers blocked', '29 of 29 test addresses in the bench')}
      ${row('Tracking tags cut from links', 'utm, fbclid, gclid and the rest')}
      ${row('Sec-GPC: 1', 'Sent with every request: do not sell or share')}
      ${row('WebRTC IP lock', 'Calls cannot leak your real address')}
    </ul>`;
  const fresh = !S.shield;
  S.shield = true;
  el.hidden = false;
  $('#kbShield').classList.add('live');
  const kw = $('#kw');
  const kr = kw.getBoundingClientRect();
  const r = $('#kbShield').getBoundingClientRect();
  const W = el.offsetWidth;
  const H = el.offsetHeight;
  const x = (r.left + r.width / 2 - kr.left) / deskScale - W / 2;
  const below = (r.bottom - kr.top) / deskScale + 8;
  el.style.left = `${Math.min(Math.max(x, 8), kw.clientWidth - W - 8)}px`;
  el.style.top = `${Math.max(8, below + H > kw.clientHeight - 8 ? (r.top - kr.top) / deskScale - H - 8 : below)}px`;
  if (fresh) { el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter'); }
}
function closeShield() {
  if (!S.shield) return false;
  S.shield = false;
  $('#kShield').hidden = true;
  $('#kbShield').classList.remove('live');
  return true;
}

/* ---------- the tab grid (Ctrl+G) ---------- */
function setOver(on) {
  S.over = on ?? !S.over;
  if (S.over) {
    closeBar();
    closePeek();
    if (S.look) setOpen('look', false);
    if (S.mail) setOpen('mail', false);
  }
  renderTabs();
  renderPanes();
}
function pickCard(id, shift) {
  if (shift) return tile(id);
  S.over = false;
  return setActive(id);
}

/* ---------- Link Peek: rest on a link and a live preview opens over the page ---------- */
let peekT = 0;
let peekHost = '';
function openPeek(link) {
  const host = link.dataset.peek;
  const url = safeUrl(host);
  if (!url) return;
  const el = $('#kPeek');
  const stage = $('.k-stage');
  const r = link.getBoundingClientRect();
  const sr = stage.getBoundingClientRect();
  const W = 440;
  const H = 300;
  const x = Math.min(Math.max((r.left - sr.left) / deskScale - 40, 12), stage.clientWidth - W - 12);
  const below = (r.bottom - sr.top) / deskScale + 10;
  const y = below + H < stage.clientHeight - 8 ? below : Math.max(8, (r.top - sr.top) / deskScale - H - 10);
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  if (peekHost !== host) {
    const m = SITES[host];
    el.innerHTML = `
      <div class="pk-head"><span class="fav">${esc(m.fav)}</span><b>${esc(m.title)}</b><span>${esc(host)}</span><button data-peekopen="${esc(host)}" title="Open in a new tab">${svg('ext')}</button></div>
      <div class="pk-frame"><p class="pg-wait">Opening ${esc(host)}</p><iframe src="${esc(url)}" title="${esc(m.title)}, preview" sandbox="${FRAME_SANDBOX}" referrerpolicy="no-referrer"></iframe></div>`;
    peekHost = host;
  }
  el.hidden = false;
  el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
}
function closePeek() {
  clearTimeout(peekT);
  const el = $('#kPeek');
  if (el) el.hidden = true;
}

/* ---------- small things on the desk ---------- */
let toastT = 0;
function toast(text) {
  const el = $('#kToast');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), 2400);
}
function setOs(os) {
  S.os = os;
  desk.classList.toggle('linux', os === 'linux');
  const c = $('#kClock');
  if (c) c.textContent = new Date().toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  toast(os === 'linux' ? 'Omarchy Linux, tiled under Hyprland' : 'Windows 11, native acrylic glass');
}

/* ---------- GitHub projects: the real repo, read from GitHub's API ----------
   GitHub refuses frames, so Kani reads the repo and its README and draws them itself.
   One fetch per repo per visit; if GitHub says no (offline, rate limit), the plain card stays. */
function repoCard(key) {
  const r = REPOS[key];
  return `
    <div class="site-repo">
      <div class="repo-card">
        <p class="site-kick">${esc(r.url.replace('https://', ''))}</p>
        <h1>${esc(r.title)}</h1>
        <p class="site-lede">${esc(r.about)}</p>
        <a class="site-cta" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Open on GitHub</a>
        <p class="repo-why">GitHub does not open inside other pages, so Kani shows the project here and links straight to it.</p>
      </div>
    </div>`;
}
const repoCache = new Map();
function fetchRepo(key) {
  if (!repoCache.has(key)) {
    const api = `https://api.github.com/repos/prettierweb/${key}`;
    const get = (url, accept) => fetch(url, { headers: { Accept: accept } }).then((r) => (r.ok ? r : Promise.reject(new Error(String(r.status)))));
    const p = Promise.all([
      get(api, 'application/vnd.github+json').then((r) => r.json()),
      get(`${api}/readme`, 'application/vnd.github.raw+json').then((r) => r.text()).catch(() => ''),
    ]).then(([info, readme]) => ({ info, readme })).catch(() => { repoCache.delete(key); return null; });
    repoCache.set(key, p);
  }
  return repoCache.get(key);
}
function hydrateRepo(key) {
  fetchRepo(key).then((data) => {
    if (!data) return;
    const html = repoView(key, data);
    $$(`.repo-live[data-repo="${key}"]`).forEach((el) => {
      if (el.dataset.live) return;
      el.dataset.live = '1';
      el.innerHTML = html;
    });
  });
}
const count = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n || 0));
function repoView(key, { info, readme }) {
  const r = REPOS[key];
  const url = /^https:\/\/github\.com\//.test(info.html_url || '') ? info.html_url : r.url;
  const when = info.pushed_at ? new Date(info.pushed_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  const stars = info.stargazers_count || 0;
  const forks = info.forks_count || 0;
  const pills = [
    info.language && `<span class="rp-pill"><i class="rp-dot"></i>${esc(info.language)}</span>`,
    `<span class="rp-pill">${svg('star')}${count(stars)} ${stars === 1 ? 'star' : 'stars'}</span>`,
    `<span class="rp-pill">${count(forks)} ${forks === 1 ? 'fork' : 'forks'}</span>`,
    info.license?.spdx_id && info.license.spdx_id !== 'NOASSERTION' && `<span class="rp-pill">${esc(info.license.spdx_id)}</span>`,
    when && `<span class="rp-pill">Updated ${esc(when)}</span>`,
  ].filter(Boolean).join('');
  const body = readme ? md(readme, url) : '';
  const toc = [...body.matchAll(/<h2 id="([^"]+)">([^<]*)<\/h2>/g)].slice(0, 8);
  return `
    <div class="rp">
      <header class="rp-head">
        <p class="site-kick">github.com / prettierweb / ${esc(info.name || key)}</p>
        <div class="rp-title"><h1>${esc(r.title)}</h1><a class="site-cta" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open on GitHub ${svg('ext')}</a></div>
        <p class="rp-desc">${esc(info.description || r.about)}</p>
        <div class="rp-pills">${pills}</div>
        ${toc.length > 1 ? `<nav class="rp-toc">${toc.map((m) => `<button data-rptoc="${m[1]}">${m[2]}</button>`).join('')}</nav>` : ''}
      </header>
      ${body ? `<article class="rp-md"><p class="rp-file">README.md</p>${body}</article>` : '<p class="rp-none">This repo has no README yet.</p>'}
    </div>`;
}

// A small, safe Markdown reader for READMEs: all text is escaped, raw HTML tags are dropped,
// and only https links survive (relative ones point at the file on GitHub).
function md(src, repoUrl) {
  const link = (href) => {
    const h = String(href).trim();
    if (/^https:\/\//i.test(h)) return h;
    if (/^[a-z][a-z0-9+.-]*:/i.test(h) || h.startsWith('#') || h.startsWith('//')) return null;
    return `${repoUrl}/blob/HEAD/${h.replace(/^\.?\//, '')}`;
  };
  const inline = (t) => {
    const codes = [];
    let o = esc(t).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
    o = o.replace(/!\[([^\]]*)\]\([^)]*\)/g, (_, alt) => (alt ? `<em class="rp-img">${alt}</em>` : ''));
    o = o.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, label, href) => {
      const h = link(href.replace(/&amp;/g, '&'));
      return h ? `<a href="${esc(h)}" target="_blank" rel="noopener noreferrer">${label}</a>` : label;
    });
    o = o.replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (_, a, b) => `<b>${a || b}</b>`);
    o = o.replace(/(^|[\s(])\*([^*\s][^*]*)\*(?=[\s).,;:!?]|$)/g, '$1<i>$2</i>');
    return o.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[+i]}</code>`);
  };
  const ids = new Set();
  const slug = (t) => {
    const b = t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'part';
    let s = b;
    for (let n = 1; ids.has(s); n++) s = `${b}-${n}`;
    ids.add(s);
    return s;
  };
  const lines = src.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<br\s*\/?>/gi, ' ').split('\n');
  // The centred HTML banner most READMEs open with (title, tagline, badges) is already in the header above.
  while (lines.length && /^\s*(<|$)/.test(lines[0])) lines.shift();
  const out = [];
  let para = [];
  let list = null;
  const endPara = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
  const flush = () => {
    endPara();
    if (list) { out.push(`<${list.tag}>${list.items.map((x) => `<li>${x}</li>`).join('')}</${list.tag}>`); list = null; }
  };
  const isRow = (l) => /^\s*\|.*\|\s*$/.test(l);
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const fence = raw.match(/^\s*(```|~~~)\s*([\w+-]*)/);
    if (fence) {
      flush();
      const code = [];
      while (++i < lines.length && !lines[i].trim().startsWith(fence[1])) code.push(lines[i]);
      out.push(`<pre>${fence[2] ? `<span class="rp-lang">${esc(fence[2])}</span>` : ''}<code>${esc(code.join('\n'))}</code></pre>`);
      continue;
    }
    const line = raw.replace(/<\/?[a-z][^>]*>/gi, '');
    if (!line.trim()) { if (!raw.trim()) flush(); continue; }
    const h = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) {
      flush();
      const lvl = Math.min(Math.max(h[1].length, 2), 4);
      const text = inline(h[2]);
      out.push(lvl === 2 ? `<h2 id="${slug(text.replace(/<[^>]+>/g, ''))}">${text.replace(/<[^>]+>/g, '')}</h2>` : `<h${lvl}>${text}</h${lvl}>`);
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); out.push('<hr>'); continue; }
    if (/^\s*>/.test(line)) { flush(); out.push(`<blockquote>${inline(line.replace(/^\s*>\s?/, ''))}</blockquote>`); continue; }
    if (isRow(line)) {
      flush();
      const rows = [];
      for (; i < lines.length && isRow(lines[i]); i++) rows.push(lines[i]);
      i--;
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const body = rows.filter((r) => !/^\s*\|[\s:|-]+\|\s*$/.test(r));
      const headless = body.length > 1 && cells(body[0]).every((c) => !c);
      if (headless) body.shift();
      out.push(`<div class="rp-table"><table>${body.map((r, n) => `<tr>${cells(r).map((c) => (n === 0 && !headless ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join('')}</tr>`).join('')}</table></div>`);
      continue;
    }
    const li = line.match(/^\s*(?:([-*+])|(\d+)[.)])\s+(.*)$/);
    if (li) {
      endPara();
      const tag = li[1] ? 'ul' : 'ol';
      if (list && list.tag !== tag) flush();
      if (!list) list = { tag, items: [] };
      const task = li[3].match(/^\[([ xX])\]\s+(.*)$/);
      list.items.push(task ? `<span class="rp-check${task[1] !== ' ' ? ' on' : ''}"></span>${inline(task[2])}` : inline(li[3]));
      continue;
    }
    if (list && /^\s{2,}\S/.test(line)) { list.items[list.items.length - 1] += ` ${inline(line.trim())}`; continue; }
    if (list) flush();
    para.push(line.trim());
  }
  flush();
  return out.join('\n');
}

/* ---------- the pages inside ---------- */
const PAGES = {
  web: (at) => {
    const m = meta(at);
    return `<p class="pg-wait">Opening ${esc(m.host)}</p>
      <iframe src="${esc(at.url)}" title="${esc(m.title)}, live" sandbox="${FRAME_SANDBOX}" referrerpolicy="no-referrer" loading="lazy"></iframe>`;
  },
  repo: (at) => `<div class="repo-live" data-repo="${esc(at.key)}">${repoCard(at.key)}</div>`,
  log: () => `
    <nav class="site-nav"><b>Kani</b><span>Download</span><span>Release notes</span><button class="site-cta" data-ring="download">Get VIP</button></nav>
    <article class="site-art site-log">
      <h1>Release notes</h1>
      <div class="log"><span class="ver">1.0</span><div><b>Glass Studio Home</b><p>A new tab is a frosted studio: every project in one row, the address bar on top, and kani:// tabs for Look, Mail and Settings.</p></div></div>
      <div class="log"><span class="ver">1.0</span><div><b>Three ways to read Mail</b><p>Stream, Split or Command, picked from the pill in the Mail header. Ctrl+M opens it.</p></div></div>
      <div class="log"><span class="ver">1.0</span><div><b>120 to 240 FPS Clear tinting</b><p>Clear glass tints from what is on screen first, so the colour follows the page at your monitor's full refresh rate.</p></div></div>
      <div class="log"><span class="ver">1.0</span><div><b>Clean links and a 400 ms cold start</b><p>Ctrl+Shift+C copies the link without trackers. Kani opens to a ready window in about 400 ms.</p></div></div>
      <div class="log"><span class="ver">0.9</span><div><b>Clear glass everywhere</b><p>Clear now reaches the website under the window, not just the bars.</p></div></div>
      <div class="log"><span class="ver">0.8</span><div><b>Roll picks two, three or four</b><p>Every roll is named and kept beside the built-in sets.</p></div></div>
      <div class="log"><span class="ver">0.7</span><div><b>Unified mail</b><p>Gmail, Proton and Outlook in one inbox. Ctrl+M opens it.</p></div></div>
      <div class="log"><span class="ver">0.6</span><div><b>Split tiling</b><p>Shift and click a tab to set it beside this one. Untile puts every tab back.</p></div></div>
    </article>`,
  md: () => `
    <div class="md-bar"><span class="md-path">E:/vibecoding/kani/launch.md</span><div class="seg"><button class="on" data-mdmode="read">Read</button><button data-mdmode="edit">Edit</button></div></div>
    <article class="site-art md-doc">
      <p class="site-kick">Markdown, opened as a page</p>
      <h1>Launch checklist</h1>
      <p class="site-lede">Kani reads any .md file as a clean page. Tick a box, copy the code, or press Edit and change it in place.</p>
      <ul class="md-list">
        ${['Roll a Look for the screenshots', 'Record the tiling demo', 'Write the release notes', 'Ship the VIP build'].map((x, i) => `<li><button class="md-check${i < 2 ? ' on' : ''}" data-mdc aria-label="Done">${svg('check')}</button><span>${x}</span></li>`).join('')}
      </ul>
      <h2>Build</h2>
      <div class="md-code"><button class="md-copy" data-copy title="Copy">${svg('copy')}<span>Copy</span></button><pre><code>npm install
npm run app</code></pre></div>
      <blockquote>Two colours are enough. A ground and an ink.</blockquote>
    </article>`,
  peek: () => `
    <article class="site-art">
      <p class="site-kick">Reading list</p>
      <h1>Three tabs worth keeping</h1>
      <p class="site-lede">Rest on any link for half a second. Link Peek opens it over the page, live, and you never leave this one.</p>
      <p>Tonight I am walking San Diego street by street in <a class="pk-link" data-peek="daygo.city">Daygo City</a>, a free 3D map built from open data.</p>
      <p>The songs live on <a class="pk-link" data-peek="cantmute.me">CantMute.me</a>, each one a form in a living sky.</p>
      <p>Everything else, the browser included, is on <a class="pk-link" data-peek="prettierweb.com">PrettierWeb</a>.</p>
    </article>`,
  dev: (at) => {
    const v = DEV[at.key] || DEV.home;
    return `
    <nav class="site-nav dev-nav"><b>Hearth Coffee</b>${Object.entries(DEV).map(([k, x]) => `<a data-dev="${k}"${x === v ? ' class="on"' : ''}>${x.nav}</a>`).join('')}<button class="site-cta" data-dev="menu">Order ahead</button></nav>
    <article class="site-art dev-art">
      <p class="site-kick">localhost:5173 · your dev server</p>
      <h1>${v.h}</h1>
      <p class="site-lede">${v.lede}</p>
      <div class="site-cards">${v.cards.map(([b, t]) => `<div><b>${b}</b><span>${t}</span></div>`).join('')}</div>
      ${v.body.map((p) => `<p>${p}</p>`).join('')}
      <blockquote>${v.quote}</blockquote>
      ${v.more.map((p) => `<p>${p}</p>`).join('')}
      <h2>This week at Hearth</h2>
      ${WEEK.map(([d, b, t]) => `<div class="log"><span class="ver">${d}</span><div><b>${b}</b><p>${t}</p></div></div>`).join('')}
    </article>`;
  },
  home: () => `
    <div class="site-home">
      <button class="home-q" data-k="bar">${svg('search')}<span>Search, type an address, or &gt; for every command</span><kbd>Ctrl L</kbd></button>
      <div class="home-tiles">
        ${SUGGEST.map((x, i) => `<button data-go="${i}"><i>${esc(x.fav)}</i>${esc(x.name)}</button>`).join('')}
      </div>
    </div>`,
};

const devLink = (k, t) => `<a class="pk-link" data-dev="${k}">${t}</a>`;
const WEEK = [
  ['Tue', 'Roast day', 'The whole street smells of it by nine. Fresh bags on the shelf from noon.'],
  ['Thu', 'Cupping at five', 'Six coffees, one table, no wrong answers. Free, bring a friend.'],
  ['Sat', 'Second oven', 'Twice the buns, and the almond croissants come back.'],
  ['Sun', 'Slow morning', 'Filter only until ten. Papers on the counter, music low.'],
];
const DEV = {
  home: {
    nav: 'Home',
    h: 'Coffee worth the walk',
    lede: `Roasted on Tuesdays, poured every morning from seven. See the ${devLink('menu', 'menu')} or ${devLink('visit', 'find us')}.`,
    cards: [['Oat flat white', 'The one everybody orders. Soft, short, never bitter.'], ['Cardamom bun', 'Baked at six. Gone by ten most days.'], ['Beans to go', 'Whole or ground, in a tin you bring back.']],
    body: ['Hearth is a small room with a long counter and one very loud grinder. We buy from two farms, roast in small lots and write the date on every bag.', 'Come in for a cup, stay for the window seat. There is always a bun warm if you are early enough.'],
    quote: 'Scroll this page on either screen. The other one keeps up.',
    more: ['We open at seven on weekdays and eight at the weekend. Dogs are welcome, laptops are welcome, and the wifi password is on the chalkboard.', `Order ahead from the ${devLink('menu', 'menu')} and it is on the counter when you walk in.`],
  },
  menu: {
    nav: 'Menu',
    h: 'The menu',
    lede: `Short on purpose. Everything here is made behind the counter. Back to ${devLink('home', 'the front page')}.`,
    cards: [['Espresso', 'Double shot, bright and sweet.'], ['Flat white', 'Oat, whole or none at all.'], ['Filter', 'Two farms, changed every week.']],
    body: ['From the oven: cardamom bun, almond croissant, seeded rye with salted butter.', 'Cold: iced filter over one big cube, tonic and espresso, a small glass of milk for whoever came with you.'],
    quote: 'Click a link on the phone. The desktop goes there too.',
    more: ['Every drink is one size. Every bag of beans is 250 grams and has the roast date written on it by hand.', `Tell us you are coming on the ${devLink('visit', 'visit page')}.`],
  },
  visit: {
    nav: 'Visit',
    h: 'Find us',
    lede: `The green door between the bike shop and the bakery. Read the ${devLink('menu', 'menu')} on the way.`,
    cards: [['Weekdays', 'Seven until four.'], ['Weekends', 'Eight until three.'], ['Holidays', 'Closed, mostly.']],
    body: ['There are bike racks out front and a bus stop on the corner. Parking is free on the side street after ten.', 'We take cards, phones and exact change. Tins come back for a discount.'],
    quote: 'Back, forward and reload move both screens together.',
    more: ['Groups of six or more: write first and we will keep the window table.', `Start again from ${devLink('home', 'the front page')}.`],
  },
};

/* ---------- address bar ---------- */
// Type > for every command, as in the real Kani.
const CMDS = [
  { label: 'Roll a new look', sub: 'Look', run: () => { if (!S.look) setOpen('look', true); doRoll(); } },
  { label: 'Switch to Clear glass', sub: 'Surface', run: () => { S.surface = 'clear'; apply(); toast('Clear glass on'); } },
  { label: 'Switch to Matte', sub: 'Surface', run: () => { S.surface = 'matte'; apply(); toast('Matte on'); } },
  { label: 'Open tab grid', sub: 'Ctrl+G', run: () => setOver(true) },
  { label: 'Open mail', sub: 'Ctrl+M', run: () => { if (S.over) setOver(false); setOpen('mail', true); } },
  { label: 'Copy clean link', sub: 'Ctrl+Shift+C', run: () => copyClean() },
  { label: 'Mobile twin', sub: 'Ctrl+Shift+M', run: () => setTwin() },
  ...['Top', 'Bottom', 'Left', 'Right'].map((p) => ({ label: `Tabs: ${p}`, sub: 'Tab bar', run: () => setTabPos(p.toLowerCase()) })),
  { label: 'Compact mode', sub: 'Ctrl+Shift+S', run: () => setCompact() },
  { label: 'Shields', sub: 'This site', run: () => openShield() },
];
function copyClean() {
  const t = tabById(S.active);
  const at = t && here(t);
  let url = at && at.page === 'web' ? at.url : 'https://kani.prettierweb.com/';
  try {
    const u = new URL(url);
    [...u.searchParams.keys()].forEach((k) => { if (/^(utm_|fbclid|gclid|ref$|mc_)/i.test(k)) u.searchParams.delete(k); });
    u.hash = '';
    url = u.toString();
  } catch {}
  navigator.clipboard?.writeText(url).catch(() => {});
  toast('Copied clean link');
}
function cmdList() {
  const q = S.barQ.trim().slice(1).trim().toLowerCase();
  return CMDS.filter((c) => !q || `${c.label} ${c.sub}`.toLowerCase().includes(q));
}
const inCmd = () => S.barQ.trim().startsWith('>');
function barList() {
  if (inCmd()) return cmdList();
  const q = S.barQ.trim().toLowerCase();
  const cur = tabById(S.active);
  const curUrl = cur && here(cur).url;
  if (!q || q === (curUrl || '').toLowerCase()) return SUGGEST;
  return SUGGEST.filter((x) => `${x.label} ${x.sub}`.toLowerCase().includes(q));
}
function renderBarList() {
  const list = barList();
  S.barSel = Math.min(S.barSel, Math.max(list.length - 1, 0));
  if (inCmd()) {
    $('#kSug').innerHTML = (list.length ? '<h5>Commands</h5>' : '<h5>No command matches</h5>')
      + list.map((x) => `<button data-cmd="${CMDS.indexOf(x)}" class="${list[S.barSel] === x ? 'sel' : ''}"><span class="fav">&gt;</span><b>${esc(x.label)}</b><em>${esc(x.sub)}</em></button>`).join('');
    $('#kNote').hidden = true;
    return;
  }
  $('#kSug').innerHTML = (list.length ? '<h5>Your projects</h5>' : '')
    + list.map((x) => `<button data-go="${SUGGEST.indexOf(x)}" class="${list[S.barSel] === x ? 'sel' : ''}"><span class="fav">${esc(x.fav)}</span><b>${esc(x.label)}</b><em>${esc(x.sub)}</em></button>`).join('');
  $('#kNote').hidden = !S.barNote;
}
function openBar() {
  const t = tabById(S.active);
  const at = t && here(t);
  S.bar = true;
  S.barQ = at && at.page === 'web' ? at.url : '';
  S.barSel = at ? Math.max(SUGGEST.findIndex((x) => paneKey(x.at) === paneKey(at)), 0) : 0;
  S.barNote = false;
  const el = $('#kBar');
  el.innerHTML = `
    <form class="k-go" id="kGo">${svg('search')}<input id="kGoIn" value="${esc(S.barQ)}" placeholder="Type an address, pick a project, or &gt; for commands" autocomplete="off" spellcheck="false" aria-label="Address"></form>
    <p class="k-note" id="kNote" hidden>Demo sandbox allows PrettierWeb, Daygo City and CantMute.me. <a href="${DOWNLOAD}" target="_blank" rel="noopener noreferrer">Download Kani</a> for the full web.</p>
    <div class="k-sug" id="kSug"></div>`;
  el.hidden = false;
  if (S.compact) stripShow(true);
  renderBarList();
  const inp = $('#kGoIn');
  inp.focus({ preventScroll: true });
  inp.select();
}
function closeBar() {
  if (!S.bar) return;
  S.bar = false;
  $('#kBar').hidden = true;
  $('#kBar').innerHTML = '';
  if (S.compact) stripShow(false);
}
function runCmd(c) {
  closeBar();
  c.run();
}
function barGo() {
  const list = barList();
  if (inCmd()) return list[S.barSel] ? runCmd(list[S.barSel]) : undefined;
  const typed = S.barQ.trim();
  const cur = tabById(S.active);
  const untouched = !typed || typed === (here(cur).url || '');
  // A typed address wins when nothing in the list matches it; otherwise take the highlighted row.
  const at = (untouched || list.length) && list[S.barSel] ? list[S.barSel].at : resolve(typed);
  if (at) return navigate(at);
  S.barNote = true;
  return renderBarList();
}

/* ---------- Look ---------- */
const swatchCss = (p) => `linear-gradient(90deg, ${p.a} 0%, ${p.a} 34%, ${p.d || p.a} 52%, ${p.c || p.b} 70%, ${p.b} 100%)`;
const card = (p, key) => `<button class="lk-card${S.base.name === p.name ? ' sel' : ''}" data-pick="${key}" style="background:${swatchCss(p)};color:${p.b}" title="${esc(p.name)}">${esc(p.name)}</button>`;
const GROUPS = ['Two tones', 'Four tones', 'Dark', 'Light', 'Loud', 'Soft', 'Five tones'];

function renderLook() {
  const el = $('#kLook');
  el.innerHTML = `
    <div class="sh-head">
      <h3>Look</h3><span class="sh-tab on">Colours</span><span class="sh-tab">Settings</span>
      <span class="sh-sp"></span>
      ${placeBtns('look')}
      <button class="sh-ico" data-k="look" title="Close (Esc)">${svg('close')}</button>
    </div>
    <div class="lk-body" data-lenis-prevent>
      <h4>Colours</h4>
      <div class="lk-row"><label>Surface</label><div class="seg"><button data-surf="matte">Matte</button><button data-surf="clear">Clear</button></div></div>
      <div class="lk-row"><label>Shift hue</label><input type="range" class="hue" id="kHue" min="-180" max="180" step="1" value="0" aria-label="Shift hue"><button class="kb" data-k="swap">Swap</button><button class="kb" data-k="reset">Reset</button><button class="kb" data-k="roll">Roll</button></div>
      <div class="lk-row"><label>Roll</label><div class="seg"><button data-tones="0">Any</button><button data-tones="2">2 tones</button><button data-tones="3">3</button><button data-tones="4">4</button></div></div>
      <div class="lk-row lk-yours"><label>Yours</label>
        ${['a:Ground', 'b:Ink', 'c:Accent', 'd:Surface'].map((x) => { const [k, n] = x.split(':'); return `<label class="sw"><input type="color" data-sw="${k}" aria-label="${n}"><span></span><em>${n}</em></label>`; }).join('')}
      </div>
      <div id="kRolled"></div>
      ${GROUPS.map((g) => `<h4>${g}</h4><div class="lk-grid">${PAIRS.map((p, i) => (p.g === g ? card(p, 'p' + i) : '')).join('')}</div>`).join('')}
    </div>`;
}

function syncLook() {
  const el = $('#kLook');
  if (!el) return;
  const p = palette();
  $$('[data-surf]', el).forEach((b) => b.classList.toggle('on', b.dataset.surf === S.surface));
  $$('[data-tones]', el).forEach((b) => b.classList.toggle('on', +b.dataset.tones === S.tones));
  $('#kHue', el).value = S.hue;
  const val = { a: p.a, b: p.b, c: p.c || p.b, d: p.d || mixHex(p.a, p.b, 0.12) };
  $$('[data-sw]', el).forEach((inp) => { inp.value = val[inp.dataset.sw]; inp.nextElementSibling.style.background = val[inp.dataset.sw]; });
  $$('.lk-card', el).forEach((b) => b.classList.toggle('sel', b.textContent === S.base.name));
  const rolled = $('#kRolled', el);
  rolled.innerHTML = (S.rolled.length ? `<div class="lk-h"><h4>Rolled</h4><button class="kb sm" data-k="keep">Keep</button></div><div class="lk-grid">${S.rolled.map((r, i) => card(r, 'r' + i)).join('')}</div>` : '')
    + (S.kept.length ? `<h4>Kept</h4><div class="lk-grid">${S.kept.map((r, i) => card(r, 'k' + i)).join('')}</div>` : '');
}
function mixHex(a, b, t) {
  const x = Roll.lch(a);
  const y = Roll.lch(b);
  return Roll.hex({ L: x.L + (y.L - x.L) * t, C: x.C + (y.C - x.C) * t, H: x.H });
}

function pick(key) {
  const src = key[0] === 'p' ? PAIRS : key[0] === 'r' ? S.rolled : S.kept;
  const p = src[+key.slice(1)];
  if (!p) return;
  S.picked = { ...p };
  S.base = { ...p };
  S.hue = 0;
  apply();
}
function doRoll() {
  const p = Roll.roll(S.tones || undefined);
  S.rolled.unshift(p);
  S.rolled = S.rolled.slice(0, 6);
  S.picked = { ...p };
  S.base = { ...p };
  S.hue = 0;
  apply();
}

/* ---------- AI Dashboard ---------- */
const PROJECTS = [
  ['This page', 'Chat about the tab you are on'],
  ['vibecoding', 'E:/vibecoding'],
  ['kani-browser', 'E:/vibecoding/kani-browser'],
  ['prettierweb', 'E:/vibecoding/prettierweb'],
  ['omarchy', '~/omarchy'],
  ['thegrid', 'E:/vibecoding/thegrid2'],
];
const MODELS = [
  ['Fable 5.2', 'The hardest problems'],
  ['Opus 5.5', 'Everyday coding and agents'],
  ['Sonnet 5.5', 'Fast and capable'],
  ['Haiku 5.5', 'Quick chores'],
];
const EFFORTS = ['Low', 'Medium', 'High', 'Extra High', 'Max'];
const ACCTS = {
  SK: { name: 'SK', session: 22, week: 58, reset: 'Wed 7 PM' },
  KS: { name: 'KS', session: 9, week: 34, reset: 'Fri 6 PM' },
  AN: { name: 'AN', session: 0, week: 12, reset: 'Mon 9 AM' },
};
let chatProject = 'This page';

/* ---------- Mission Control: one live card a task, each with its own Steer, Pause, Stop and Focus ---------- */
const seedTasks = () => [
  { id: 1, title: 'Find Balboa Park on Daygo City', state: 'working', secs: 4, open: true, model: 'Opus 5.5 · Low', tab: { page: 'web', url: 'https://daygo.city/' },
    steps: [['Opened', 'daygo.city'], ['Read the buttons on', 'Daygo City']],
    script: [['Typed', '"Balboa Park"'], ['Clicked', 'the first result'], ['Zoomed', 'in on the park'], ['Read', 'what is around it']],
    answer: 'Balboa Park is in the middle of the Daygo City tab.' },
  { id: 2, title: 'Fill the expense form for November', state: 'waiting', secs: 96, model: 'Sonnet 5.5 · Medium',
    steps: [['Opened', 'the expense form'], ['Typed', '"November"'], ['Asked you', 'for the missing receipt']], script: [['Typed', 'the totals'], ['Clicked', '"Submit"']], answer: 'Form sent.' },
  { id: 3, title: 'Unsubscribe from 9 newsletters', state: 'paused', secs: 212, model: 'Haiku 5.5 · Low',
    steps: [['Opened', 'Mail'], ['Clicked', '"Unsubscribe"'], ['Paused', '4 of 9 done']], script: [['Clicked', '"Unsubscribe"'], ['Clicked', '"Unsubscribe"'], ['Read', 'the last five']], answer: '9 of 9 gone.' },
];
let TASKS = seedTasks();
let taskId = 10;
const STATE = { working: 'Working', paused: 'Paused', waiting: 'Waiting', done: 'Done', stopped: 'Stopped' };
const clock = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
const alive = (t) => t.state === 'working' || t.state === 'paused' || t.state === 'waiting';
function tasksHtml() {
  const count = (st) => TASKS.filter((t) => t.state === st).length;
  const sum = ['working', 'waiting', 'paused'].map((st) => `${count(st)} ${st}`).join(' · ');
  return `<div class="tk-sum"><b>${sum}</b><button class="kb sm" data-tk="stopall"${TASKS.some(alive) ? '' : ' disabled'}>Stop all</button></div>${TASKS.map((t) => {
    const steps = t.open ? t.steps : t.steps.slice(-1);
    return `<div class="tk tk-${t.state}${t.open ? ' open' : ''}" data-task="${t.id}">
      <div class="tk-top"><i class="tk-dot"></i><b>${STATE[t.state]}</b><span class="tk-clock">${clock(t.secs)}</span><em>${esc(t.model)}</em></div>
      <button class="tk-title" data-tkopen="${t.id}" title="${t.open ? 'Show less' : 'Show every step'}">${esc(t.title)}</button>
      <div class="tk-steps">${steps.map(([b, x]) => `<p><b>${esc(b)}</b> ${esc(x)}</p>`).join('')}${t.state === 'done' && t.open ? `<p class="tk-ans">${esc(t.answer)}</p>` : ''}</div>
      ${alive(t) ? `<div class="tk-acts"><button class="kb sm" data-tk="pause">${t.state === 'working' ? 'Pause' : t.state === 'waiting' ? 'Continue' : 'Resume'}</button><button class="kb sm" data-tk="stop">Stop</button><button class="kb sm" data-tk="focus">Focus</button></div>` : ''}
      ${alive(t) && t.open ? `<form class="tk-steer" data-steer="${t.id}"><input placeholder="Steer it while it works" autocomplete="off" spellcheck="false" aria-label="Steer this task"><button class="kb sm" type="submit">Send</button></form>` : ''}
    </div>`;
  }).join('')}`;
}
// Repaint the cards, keeping whatever is being typed into a Steer field.
function paintTasks() {
  const body = $('#kAiBody');
  if (!body || S.aiTab !== 'tasks') return;
  const inp = document.activeElement?.closest?.('.tk-steer') ? document.activeElement : null;
  const keep = inp && { id: inp.closest('[data-task]').dataset.task, v: inp.value, a: inp.selectionStart, b: inp.selectionEnd };
  body.innerHTML = tasksHtml();
  if (!keep) return;
  const again = $(`[data-task="${keep.id}"] .tk-steer input`, body);
  if (!again) return;
  again.value = keep.v;
  again.focus({ preventScroll: true });
  again.setSelectionRange(keep.a, keep.b);
}
function tickTasks() {
  if (!S.ai || S.aiTab !== 'tasks' || document.hidden) return;
  let repaint = false;
  for (const t of TASKS) {
    if (t.state !== 'working') continue;
    t.secs += 1;
    if (t.secs % 2) {
      const c = $(`[data-task="${t.id}"] .tk-clock`);
      if (c) c.textContent = clock(t.secs);
      continue;
    }
    if (t.script.length) t.steps.push(t.script.shift());
    else t.state = 'done';
    repaint = true;
  }
  if (repaint) paintTasks();
}
function addTask(q) {
  if (!q) return;
  TASKS.forEach((t) => { t.open = false; });
  const said = q.split(/\s+/).slice(0, 3).join(' ');
  TASKS.unshift({ id: taskId++, title: q, state: 'working', secs: 0, open: true, model: `${S.model} · ${S.effort}`,
    steps: [['Opened', 'a tab group of its own']],
    script: [['Read the buttons on', 'the page'], ['Typed', `"${said}"`], ['Clicked', '"Search"'], ['Scrolled', '40% down'], ['Read', 'the results']],
    answer: 'That is where the demo ends. In Kani this runs in real tabs while you watch.' });
  paintTasks();
}
function taskDo(act, id) {
  if (act === 'stopall') TASKS.filter(alive).forEach((t) => { t.state = 'stopped'; t.steps.push(['Stopped', 'by you']); });
  const t = TASKS.find((x) => x.id === id);
  if (t && act === 'pause') {
    const run = t.state !== 'working';
    t.state = run ? 'working' : 'paused';
    t.steps.push(run ? ['Resumed', 'by you'] : ['Paused', 'by you']);
  }
  if (t && act === 'stop') { t.state = 'stopped'; t.steps.push(['Stopped', 'by you']); }
  if (t && act === 'focus') {
    if (t.tab) { if (S.ws !== 0) setWs(0, true); S.over = false; setActive(tabFor(t.tab).id); }
    toast(t.tab ? 'Focus: the tab this task is working in' : 'Focus brings the task\'s own tabs to the front');
  }
  paintTasks();
}
function steer(id, text) {
  const t = TASKS.find((x) => x.id === id);
  if (!t || !text) return;
  t.steps.push(['You said', `"${text}"`]);
  paintTasks();
}

function renderAi() {
  const el = $('#kAi');
  const a = ACCTS[S.acct];
  el.innerHTML = `
    <div class="ai-head">
      <h3>AI Dashboard</h3>
      <span class="sh-sp"></span>
      ${placeBtns('ai')}
      <button class="sh-ico" data-k="ai" title="Close (Ctrl+E)">${svg('close')}</button>
      <div class="ai-tabs">${[['page', 'This page'], ['tasks', 'Tasks'], ['hub', 'Hub']].map(([k, n]) => `<button data-aitab="${k}" class="${S.aiTab === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    </div>
    <div class="ai-sub"${S.aiTab === 'tasks' ? ' hidden' : ''}>
      <button class="ai-chat" data-k="chatmenu"><b>${esc(chatProject)}</b><span>New chat</span>${svg('down')}</button>
      ${S.chatMenu ? `<div class="pop ai-menu">${PROJECTS.map(([n, d]) => `<button data-proj="${esc(n)}" class="${n === chatProject ? 'sel' : ''}"><b>${esc(n)}</b><span>${esc(d)}</span></button>`).join('')}</div>` : ''}
    </div>
    <div class="ai-body" data-lenis-prevent id="kAiBody">${aiBody()}</div>
    <div class="ai-foot">
      <div class="ai-browser"><b>Your browser</b><span>Claude can open, click and type</span><button class="tog${S.browserOn ? ' on' : ''}" data-k="browser">${S.browserOn ? 'On' : 'Off'}</button></div>
      <form class="ai-ask" id="kAsk"><input id="kAskIn" placeholder="${S.aiTab === 'tasks' ? 'New task: what should it do?' : 'Ask about this page'}" autocomplete="off" spellcheck="false"><button type="submit" title="Send (Enter)">${svg('send')}</button></form>
      <div class="ai-meta">
        <span class="sh-ico">${svg('clip')}</span>
        <button class="ai-model" data-k="picker"><i>${S.acct}</i><b>${S.model}</b><span>${S.effort}</span></button>
      </div>
      ${S.picker ? `
      <div class="pop picker">
        <div class="pk-side">${Object.keys(ACCTS).map((k) => `<button data-acct="${k}" class="${S.acct === k ? 'on' : ''}">${k}</button>`).join('')}</div>
        <div class="pk-main">
          <label class="pk-search">${svg('search')}<input id="kPkQ" placeholder="Search models..." autocomplete="off"></label>
          <div class="pk-list" id="kPkList">${modelRows('')}</div>
          <div class="pk-h">Reasoning</div>
          <div class="pk-eff">${EFFORTS.map((e) => `<button data-eff="${e}" class="${S.effort === e ? 'on' : ''}">${e}</button>`).join('')}</div>
          <div class="pk-h">Usage, account ${a.name}</div>
          <div class="pk-use"><span>Session</span><i><s style="width:${a.session}%"></s></i><em>${a.session}%</em></div>
          <div class="pk-use"><span>This week</span><i><s style="width:${a.week}%"></s></i><em>${a.week}%</em></div>
          <p class="pk-reset">Resets ${a.reset}</p>
        </div>
      </div>` : ''}
    </div>`;
}
function modelRows(q) {
  return MODELS.filter(([n]) => n.toLowerCase().includes(q.toLowerCase()))
    .map(([n, d]) => `<button data-model="${n}" class="${S.model === n ? 'on' : ''}"><b>${n}</b><span>${d}</span>${S.model === n ? svg('check') : ''}</button>`).join('') || '<p class="pk-none">No model by that name</p>';
}
function aiBody() {
  if (S.aiTab === 'tasks') return tasksHtml();
  if (S.aiTab === 'hub') {
    const going = TASKS.filter((t) => t.state === 'working').length;
    return `<div class="ai-hub"><div><b>${going}</b><span>${going === 1 ? 'task' : 'tasks'} running</span></div><div><b>3</b><span>T3 Code chats</span></div><div><b>${S.tabs.length}</b><span>tabs open</span></div></div>
      <div class="ai-task"><div><b>kani MCP</b><span>A local server on this machine. Claude Code or any MCP client can open, read, click and type in Kani.</span></div><i class="run"></i></div>
      ${PROJECTS.slice(1, 5).map(([n, d]) => `<div class="ai-task"><div><b>${esc(n)}</b><span>${esc(d)}</span></div></div>`).join('')}`;
  }
  const intro = '<p class="ai-intro">Claude sees the tab you are on when you ask about it, rings the thing to press, and can open pages, click and type in tabs of its own while you watch. Pause stops it from anywhere. Every page chat is kept in T3 under Kani chats.</p>';
  return intro + S.chat.map((m) => `<div class="say ${m.me ? 'me' : 'ai'}">${esc(m.t)}</div>`).join('');
}

const atOf = () => here(tabById(S.active));
function reply(q) {
  const at = atOf();
  const page = at.page;
  const m = meta(at);
  if (/address|url|bar|ctrl ?l|open|go to|visit/i.test(q)) return { t: 'Press Ctrl+L or click the tab you are on. Pick PrettierWeb, Daygo City or CantMute.me and it opens live in the tab. Atrium and WinV open as project cards that link to GitHub.' };
  if (/subscrib|sign ?up|press|click|where|button|download|get/i.test(q)) {
    if (page === 'log') return { t: 'The Get VIP button, top right of the page. I have ringed it for you.', ring: true };
    if (page === 'repo') return { t: 'Open on GitHub, under the description. I have ringed it for you.', ring: true };
    if (page === 'web') return { t: `This tab is the live ${m.title} site. In Kani I ring the thing to press right on the page. Here in the demo I can only ring buttons on Kani's own pages, like the Release notes.` };
    return { t: 'This is a new tab, so there is nothing to press yet. Press Ctrl+L and pick a project.' };
  }
  if (/colou?r|palette|roll|tone|look|hue/i.test(q)) return { t: `You are on ${palette().name}. Open Look with Ctrl+comma and press Roll: Kani picks a ground, pushes the ink to 7:1 contrast, then finds an accent on a real harmony of the ground's hue.` };
  if (/tile|split|side/i.test(q)) return { t: 'Shift and click any tab and it sits beside this one. Untile, at the top, puts every tab back.' };
  if (/mail|inbox|email/i.test(q)) return { t: 'Ctrl+M opens every inbox in one sheet. You can read and reply without leaving this tab.' };
  if (/model|opus|fable|sonnet|haiku/i.test(q)) return { t: `You are on ${S.model} at ${S.effort} reasoning, account ${S.acct}. Click the model name below to switch.` };
  if (page === 'log') return { t: 'Release notes for Kani. Newest first: Glass Studio Home with kani:// tabs, Mail in Stream, Split or Command, 120 to 240 FPS Clear tinting, Ctrl+Shift+C clean links and a 400 ms cold start.' };
  if (page === 'home') return { t: 'A new tab with every project in one row: PrettierWeb, Daygo City, CantMute.me, Atrium, WinV and the Kani release notes. Press Ctrl+L to type an address.' };
  return { t: m.about };
}
function ask(q) {
  if (!q || S.busy) return;
  S.aiTab = 'page';
  S.chat.push({ me: true, t: q });
  const r = reply(q);
  const msg = { me: false, t: '' };
  S.chat.push(msg);
  S.busy = true;
  renderAi();
  const words = r.t.split(' ');
  let i = 0;
  const tick = () => {
    msg.t = words.slice(0, ++i).join(' ');
    const body = $('#kAiBody');
    if (body) {
      body.innerHTML = aiBody();
      body.scrollTop = body.scrollHeight;
    }
    if (i < words.length) setTimeout(tick, 28 + Math.random() * 30);
    else {
      S.busy = false;
      if (r.ring) ringCta();
    }
  };
  setTimeout(tick, 380);
}
function ringCta() {
  const b = $('.k-pane.on .site-cta');
  if (!b) return;
  b.classList.remove('ring');
  void b.offsetWidth;
  b.classList.add('ring');
}

/* ---------- Mail ---------- */
const MAIL = [
  { box: 'gmail', from: 'Ana Ruiz', sub: 'Lisbon in March?', snip: 'Found two flats near Alfama. Both have a balcony, one has a piano.', time: '9:41' },
  { box: 'proton', from: 'Field Notes', sub: 'Issue 14: Two colours are enough', snip: 'A ground and an ink. Most of the screens we love are built from two colours.', time: '8:15' },
  { box: 'work', from: 'Maya Chen', sub: 'Mockups for the launch page', snip: 'Dropped the new hero in the folder. The planet reads much better on pure black.', time: 'Yesterday' },
  { box: 'gmail', from: 'Hearth Coffee', sub: 'Your order is ready', snip: 'One oat flat white and a cardamom bun, waiting at the counter.', time: 'Yesterday' },
  { box: 'proton', from: 'Theo Park', sub: 'Re: tiling with four panes', snip: 'Shift click worked first try. I keep docs on the left and the build on the right now.', time: 'Mon' },
  { box: 'work', from: 'Design review', sub: 'Thursday, 2 PM', snip: 'Agenda: glass strength, roll names, keyboard map. Bring screenshots.', time: 'Mon' },
];
const BOXES = [['all', 'All inboxes'], ['gmail', 'Gmail'], ['proton', 'Proton'], ['work', 'Outlook']];
function renderMail() {
  const el = $('#kMail');
  const list = MAIL.map((m, i) => ({ ...m, i })).filter((m) => S.mailBox === 'all' || m.box === S.mailBox);
  if (!list.find((m) => m.i === S.mailSel) && list.length) S.mailSel = list[0].i;
  const m = MAIL[S.mailSel];
  const lay = S.mailLay;
  const showing = lay !== 'split' && S.mailRead;
  // Command groups the list by day, one dense line per message.
  const day = (t) => (/^\d/.test(t) ? 'Today' : t === 'Yesterday' ? t : { Mon: 'Monday' }[t] || t);
  let lastDay = '';
  const row = (x) => {
    const head = lay === 'command' && day(x.time) !== lastDay ? `<h5 class="mail-day">${(lastDay = day(x.time))}</h5>` : '';
    return `${head}<button data-msg="${x.i}" class="${x.i === S.mailSel ? 'on' : ''}"><span class="mr"><b>${esc(x.from)}</b><em>${x.time}</em></span><span class="ms">${esc(x.sub)}</span><span class="mp">${esc(x.snip)}</span></button>`;
  };
  el.innerHTML = `
    <div class="sh-head"><h3>Mail</h3><div class="seg mail-lay" title="How Mail is laid out">${[['stream', 'Stream'], ['split', 'Split'], ['command', 'Command']].map(([k, n]) => `<button data-lay="${k}" class="${lay === k ? 'on' : ''}">${n}</button>`).join('')}</div><span class="sh-sp"></span><span class="mail-n">${MAIL.length} unread</span>${placeBtns('mail')}<button class="sh-ico" data-k="mail" title="Close (Ctrl+M)">${svg('close')}</button></div>
    <div class="mail-cols" data-lay="${lay}"${showing ? ' data-showing' : ''}>
      <div class="mail-boxes">${BOXES.map(([k, n]) => `<button data-box="${k}" class="${S.mailBox === k ? 'on' : ''}">${n}<span>${k === 'all' ? MAIL.length : MAIL.filter((x) => x.box === k).length}</span></button>`).join('')}</div>
      <div class="mail-list" data-lenis-prevent>${list.map(row).join('')}</div>
      <div class="mail-read">
        <button class="kb sm mail-back" data-mback>Back</button>
        <h2>${esc(m.sub)}</h2>
        <p class="mail-from"><b>${esc(m.from)}</b> to you · ${m.time}</p>
        <p>${esc(m.snip)}</p>
        <p>Talk soon.</p>
        <div class="mail-reply"><span>Reply to ${esc(m.from.split(' ')[0])}</span><button class="kb">Send</button></div>
      </div>
    </div>`;
}

/* ---------- panel placement: Dock left | Float | Full | Dock right, as in the real Kani ---------- */
const PANEL_EL = { mail: '#kMail', look: '#kLook', ai: '#kAi' };
const DOCK_W = { mail: 380, look: 410, ai: 380 };
const FLOAT_W = { mail: 820, look: 460, ai: 440 };
const PLACES = [['left', 'dockL', 'Dock left'], ['float', 'float', 'Floating'], ['full', 'full', 'Full'], ['right', 'dockR', 'Dock right']];
const placeBtns = (k) => `<span class="place-set">${PLACES.map(([p, ico, say]) => `<button class="sh-ico${S.place[k] === p ? ' on' : ''}" data-put="${p}" data-for="${k}" title="${say}">${svg(ico)}</button>`).join('')}</span>`;
const isDock = (p) => p === 'left' || p === 'right';
// Split needs the room of Full; a dock or a float that narrow reads best as Stream.
function fitMail() {
  const want = S.place.mail === 'full' ? 'split' : S.mailLay === 'split' ? 'stream' : S.mailLay;
  if (want === S.mailLay) return;
  S.mailLay = want;
  S.mailRead = false;
  renderMail();
}
// Two open panels never share a spot: the other one moves across.
function claim(k) {
  for (const o of Object.keys(PANEL_EL)) {
    if (o === k || !S[o] || S.place[o] !== S.place[k]) continue;
    S.place[o] = S.place[k] === 'left' ? 'right' : 'left';
    if (o === 'mail') fitMail();
  }
}
function setPlace(k, p) {
  if (S.place[k] === p) return;
  S.place[k] = p;
  if (k === 'mail') fitMail();
  claim(k);
  layoutPanels();
  const el = $(PANEL_EL[k]);
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
}
function layoutPanels() {
  const kw = $('#kw');
  let dl = 0;
  let dr = 0;
  for (const [k, sel] of Object.entries(PANEL_EL)) {
    const el = $(sel);
    const p = S.place[k];
    el.dataset.at = p;
    el.style.setProperty('--w', `${DOCK_W[k]}px`);
    el.style.setProperty('--fw', `${FLOAT_W[k]}px`);
    $$('[data-put]', el).forEach((b) => b.classList.toggle('on', b.dataset.put === p));
    if (!S[k] || !isDock(p)) continue;
    if (p === 'left') dl = DOCK_W[k] + 6;
    else dr = DOCK_W[k] + 6;
  }
  kw.style.setProperty('--dl', `${dl}px`);
  kw.style.setProperty('--dr', `${dr}px`);
}

/* ---------- open and close ---------- */
function setOpen(which, on) {
  S[which] = on ?? !S[which];
  if (which === 'look' && S.look) S.mail = false;
  if (which === 'mail' && S.mail) S.look = false;
  $('#kLook').hidden = !S.look;
  $('#kMail').hidden = !S.mail;
  $('#kAi').hidden = !S.ai;
  if (on !== false && S[which]) claim(which);
  layoutPanels();
  $('#kbLook').classList.toggle('live', S.look);
  $('#kbMail').classList.toggle('live', S.mail);
  $('#kbAi').classList.toggle('live', S.ai);
  if (which === 'ai' && S.ai) setTimeout(() => $('#kAskIn')?.focus({ preventScroll: true }), 60);
}

/* ---------- events ---------- */
function wire() {
  desk.addEventListener('contextmenu', (e) => {
    const tab = e.target.closest('.k-tab[data-tab]') || (S.over && e.target.closest('.k-pane[data-pane]'));
    if (!tab) return closeCtx();
    e.preventDefault();
    closeBar();
    closePeek();
    return openCtx(+(tab.dataset.tab || tab.dataset.pane), e.clientX, e.clientY);
  });
  // Any press outside the menu closes it, before the press does its own thing.
  desk.addEventListener('pointerdown', (e) => { if (!e.target.closest('#kCtx')) closeCtx(); }, true);
  window.addEventListener('blur', closeCtx);
  window.addEventListener('scroll', closeCtx, { passive: true });
  desk.addEventListener('click', (e) => {
    const ci = e.target.closest('#kCtx button[data-ctx]');
    if (ci) return ctxDo(ci.dataset.ctx);
    const wi = e.target.closest('#kCtx button[data-wsgo]');
    if (wi) { closeCtx(); return setWs(+wi.dataset.wsgo); }
    if (S.shield && !e.target.closest('#kShield, #kbShield')) closeShield();
    const dv = e.target.closest('[data-dev]');
    if (dv) { e.preventDefault(); return navigate({ page: 'dev', key: dv.dataset.dev }); }
    if (e.target.closest('#kCtx')) return undefined;
    if (S.over) {
      const card = e.target.closest('.k-pane');
      if (card && !e.target.closest('.x')) return pickCard(+card.dataset.pane, e.shiftKey);
    }
    const link = e.target.closest('a[data-peek]');
    if (link) { e.preventDefault(); return openSite(link.dataset.peek); }
    if (!e.target.closest('#kPeek')) closePeek();
    const t = e.target.closest('button, [data-tab]');
    if (S.bar && !e.target.closest('#kBar') && !(t && (t.dataset.k === 'bar' || +t.dataset.tab === S.active))) closeBar();
    if (!t || !desk.contains(t)) {
      if ((S.picker || S.chatMenu) && !e.target.closest('.pop')) { S.picker = S.chatMenu = false; renderAi(); }
      return;
    }
    const d = t.dataset;
    if (d.x) { e.stopPropagation(); return closeTab(+d.x); }
    if (d.tab) {
      if (e.shiftKey) return tile(+d.tab);
      if (S.over) return pickCard(+d.tab);
      if (+d.tab === S.active) return S.bar ? closeBar() : openBar();
      return setActive(+d.tab);
    }
    if (d.go !== undefined) return navigate(SUGGEST[+d.go].at);
    if (d.cmd !== undefined) return runCmd(CMDS[+d.cmd]);
    if (d.put) return setPlace(d.for, d.put);
    if (d.lay) {
      S.mailLay = d.lay;
      S.mailRead = false;
      if (d.lay === 'split' && S.place.mail !== 'full') return setPlace('mail', 'full');
      if (d.lay !== 'split' && S.place.mail === 'full') { S.place.mail = 'right'; claim('mail'); layoutPanels(); }
      return renderMail();
    }
    if (d.mback !== undefined) { S.mailRead = false; return renderMail(); }
    if (d.pick) return pick(d.pick);
    if (d.surf) { S.surface = d.surf; return apply(); }
    if (d.tones !== undefined) { S.tones = +d.tones; return syncLook(); }
    if (d.aitab) { S.aiTab = d.aitab; S.picker = S.chatMenu = false; return renderAi(); }
    if (d.tk) return taskDo(d.tk, +t.closest('[data-task]')?.dataset.task);
    if (d.tkopen) { TASKS.forEach((x) => { x.open = x.id === +d.tkopen && !x.open; }); return paintTasks(); }
    if (d.proj) { chatProject = d.proj; S.chatMenu = false; S.chat = []; return renderAi(); }
    if (d.acct) { S.acct = d.acct; return renderAi(); }
    if (d.model) { S.model = d.model; return renderAi(); }
    if (d.eff) { S.effort = d.eff; return renderAi(); }
    if (d.box) { S.mailBox = d.box; return renderMail(); }
    if (d.msg) { S.mailSel = +d.msg; S.mailRead = true; return renderMail(); }
    if (d.ring) return ringCta();
    if (d.peekopen) { closePeek(); return openSite(d.peekopen); }
    if (d.mdc !== undefined) return t.classList.toggle('on');
    if (d.mdmode) {
      const pg = t.closest('.pg');
      $$('[data-mdmode]', pg).forEach((b) => b.classList.toggle('on', b === t));
      const doc = $('.md-doc', pg);
      doc.contentEditable = d.mdmode === 'edit' ? 'true' : 'false';
      if (d.mdmode === 'edit') doc.querySelector('h1').focus({ preventScroll: true });
      return undefined;
    }
    if (d.copy !== undefined) {
      navigator.clipboard?.writeText($('code', t.parentElement).textContent).catch(() => {});
      $('span', t).textContent = 'Copied';
      return setTimeout(() => { $('span', t).textContent = 'Copy'; }, 1400);
    }
    const k = d.k;
    if (!k) return;
    if (S.picker && k !== 'picker' && !t.closest('.picker')) S.picker = false;
    switch (k) {
      case 'look': case 'mail': case 'ai': return setOpen(k);
      case 'ws': return openWsMenu();
      case 'twin': return setTwin();
      case 'shield': return S.shield ? closeShield() : openShield();
      case 'shieldtog': S.shieldOn = !S.shieldOn; toast(S.shieldOn ? 'Shields on for this site' : 'Shields paused for this site'); return openShield($('#kShield').dataset.demo === '1');
      case 'plus': return newTab();
      case 'bar': return openBar();
      case 'back': return step(-1);
      case 'fwd': return step(1);
      case 'untile': return untile();
      case 'over': return setOver();
      case 'roll': return doRoll();
      case 'swap': S.base = { ...palette(), a: palette().b, b: palette().a, c: palette().c, d: null, dark: !palette().dark, name: S.base.name }; S.hue = 0; return apply();
      case 'reset': S.base = { ...S.picked }; S.hue = 0; return apply();
      case 'keep': if (S.rolled[0] && !S.kept.find((x) => x.id === S.rolled[0].id)) S.kept.unshift(S.rolled[0]); return syncLook();
      case 'browser': S.browserOn = !S.browserOn; return renderAi();
      case 'chatmenu': S.chatMenu = !S.chatMenu; S.picker = false; return renderAi();
      case 'picker': S.picker = !S.picker; S.chatMenu = false; renderAi(); return S.picker && $('#kPkQ')?.focus({ preventScroll: true });
      case 'reload': {
        const pg = $('.k-pane.on .pg');
        const f = $('iframe', pg);
        if (f) f.src = here(tabById(S.active)).url;
        pg.classList.remove('reload'); void pg.offsetWidth; pg.classList.add('reload');
        // the phone reloads with the page it mirrors
        const tw = $('#kTwin');
        if (tw) { delete tw.dataset.key; renderTwin(); const sc = $('.tw-screen', tw); sc.classList.remove('reload'); void sc.offsetWidth; sc.classList.add('reload'); }
        return;
      }
      default: return undefined;
    }
  });
  desk.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'kHue') { S.hue = +t.value; return apply(); }
    if (t.dataset.sw) {
      const p = palette();
      S.base = { a: p.a, b: p.b, c: p.c, d: p.d, dark: p.dark, name: 'Yours' };
      S.base[t.dataset.sw] = t.value;
      if (t.dataset.sw === 'a') S.base.dark = Roll.lch(t.value).L < 0.62;
      S.hue = 0;
      return apply();
    }
    if (t.id === 'kPkQ') $('#kPkList').innerHTML = modelRows(t.value);
    if (t.id === 'kGoIn') { S.barQ = t.value; S.barSel = 0; S.barNote = false; renderBarList(); }
    return undefined;
  });
  desk.addEventListener('keydown', (e) => {
    if (e.target.closest('#kCtx') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const items = $$('#kCtx button:not([disabled])');
      const i = items.indexOf(e.target);
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus({ preventScroll: true });
      return;
    }
    if (e.target.id !== 'kGoIn' || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    e.preventDefault();
    const n = barList().length;
    if (!n) return;
    S.barSel = (S.barSel + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
    renderBarList();
  });
  desk.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.id === 'kGo') return barGo();
    if (e.target.dataset.steer) {
      const box = $('input', e.target);
      const text = box.value.trim();
      box.value = '';
      return steer(+e.target.dataset.steer, text);
    }
    const inp = $('#kAskIn');
    const q = inp.value.trim();
    inp.value = '';
    return S.aiTab === 'tasks' ? addTask(q) : ask(q);
  });

  // Live Mobile Twin: scroll does not bubble, so listen on the way down.
  desk.addEventListener('scroll', twinScroll, true);

  // Compact: the strip comes back while the pointer is within 10 points of its edge, or on it.
  const kwEl = $('#kw');
  const nearEdge = (e) => {
    if (!S.compact) return;
    const r = kwEl.getBoundingClientRect();
    const x = (e.clientX - r.left) / deskScale;
    const y = (e.clientY - r.top) / deskScale;
    const d = { top: y, bottom: kwEl.clientHeight - y, left: x, right: kwEl.clientWidth - x }[S.tabPos];
    stripShow(d < 10 || !!e.target.closest('.k-strip, #kCtx'));
  };
  kwEl.addEventListener('pointermove', nearEdge);
  kwEl.addEventListener('pointerdown', nearEdge);
  kwEl.addEventListener('pointerleave', () => { if (S.compact) stripShow(false); });

  // Link Peek: rest on a link for half a second.
  desk.addEventListener('mouseover', (e) => {
    const link = e.target.closest('a[data-peek]');
    if (link) {
      clearTimeout(peekT);
      peekT = setTimeout(() => openPeek(link), 500);
      return;
    }
    if (e.target.closest('#kPeek')) return clearTimeout(peekT);
    clearTimeout(peekT);
    if (!$('#kPeek').hidden) peekT = setTimeout(closePeek, 350);
  });

  // The buttons above the window.
  document.querySelectorAll('.pg-try [data-do]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.do;
    if (k === 'roll') { if (!S.look) setOpen('look', true); doRoll(); }
    if (k === 'clear') { S.surface = S.surface === 'clear' ? 'matte' : 'clear'; apply(); if (!S.look) setOpen('look', true); }
    if (k === 'ai') { setOpen('ai', true); if (!S.chat.length) setTimeout(() => ask('What is this page about?'), 250); }
    if (k === 'mail') { if (S.over) setOver(false); setOpen('mail', true); }
    if (k === 'tile') { if (S.tiled) untile(); else run('tile'); }
    if (k === 'grid') setOver();
  }));

  // The feature band further down: scroll up to the window, then run the feature in it.
  const feats = [...document.querySelectorAll('.feat[data-feature]')];
  feats.forEach((b) => b.addEventListener('click', () => {
    feats.forEach((x) => x.classList.toggle('on', x === b));
    const lenis = window.kaniLenis;
    const top = fit.getBoundingClientRect().top + window.scrollY - Math.max(80, (window.innerHeight - fit.offsetHeight) / 2);
    if (lenis) lenis.scrollTo(Math.max(0, top), { duration: 1.0 });
    else window.scrollTo({ top, behavior: 'smooth' });
    setTimeout(() => run(b.dataset.feature), 700);
  }));

  // Kani's own keys work while the window is on screen.
  let inView = false;
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; }, { threshold: 0.35 }).observe(fit);
  window.addEventListener('keydown', (e) => {
    if (!inView) return;
    if (e.target.isContentEditable) return;
    if (e.key === 'Escape') {
      if (closeCtx()) return undefined;
      if (closeShield()) return undefined;
      if (!$('#kPeek').hidden) return closePeek();
      if (S.bar) return closeBar();
      if (S.over) return setOver(false);
      if (S.picker || S.chatMenu) { S.picker = S.chatMenu = false; return renderAi(); }
      if (S.mail) return setOpen('mail', false);
      if (S.look) return setOpen('look', false);
      if (S.ai) return setOpen('ai', false);
      return undefined;
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'c') { e.preventDefault(); return copyClean(); }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 'm') { e.preventDefault(); return setTwin(); }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); return setCompact(); }
    if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && /^Digit[1-9]$/.test(e.code)) { e.preventDefault(); return setWs(+e.code.slice(5) - 1); }
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return undefined;
    const key = e.key.toLowerCase();
    if (key === 'l') { e.preventDefault(); return S.bar ? $('#kGoIn').select() : openBar(); }
    if (key === 'g') { e.preventDefault(); return setOver(); }
    const which = key === 'e' ? 'ai' : key === 'm' ? 'mail' : key === ',' ? 'look' : null;
    if (!which) return undefined;
    e.preventDefault();
    if (S.over && which !== 'ai') setOver(false);
    return setOpen(which);
  });
}

// Open one of the allowed sites in its own tab (from a link or a peek).
function openSite(host) {
  const url = safeUrl(host);
  if (!url) return;
  closePeek();
  if (S.over) S.over = false;
  setActive(tabFor({ page: 'web', url }).id);
}

// Make sure there are at least four tabs, so tiling and the grid have something to show.
function fillTabs() {
  const extra = [{ page: 'log' }, { page: 'md' }, { page: 'peek' }, { page: 'web', url: 'https://cantmute.me/' }];
  for (const at of extra) {
    if (S.tabs.filter((t) => !t.pin).length >= 4) break;
    if (!S.tabs.some((t) => paneKey(here(t)) === paneKey(at))) S.tabs.push(mkTab(at));
  }
}

// Each item in the feature band runs here, in the window.
let runSeq = 0;
function run(f) {
  const seq = ++runSeq; // a newer run calls off whatever an older one still had planned
  const later = (ms, fn) => setTimeout(() => { if (seq === runSeq) fn(); }, ms);
  closeBar();
  closePeek();
  closeShield();
  if (f !== 'edge' && S.compact) setCompact(false);
  if (f !== 'twin' && S.twin) S.twin = false;
  if ((f === 'twin' || f === 'edge') && S.ai) setOpen('ai', false); // both need the room
  if (f !== 'grid' && S.over) S.over = false;
  if (f !== 'mail' && S.mail) setOpen('mail', false);
  if (S.look) setOpen('look', false);
  if (f === 'mail') {
    renderTabs();
    renderPanes();
    return setOpen('mail', true);
  }
  if (f === 'tile') {
    fillTabs();
    S.tiled = null;
    const ids = S.tabs.filter((t) => !t.pin).slice(0, 4).map((t) => t.id);
    S.active = ids[0];
    renderTabs();
    renderPanes();
    // add them one at a time, the way Shift and click does
    ids.slice(1).forEach((id, i) => setTimeout(() => { if (!S.tiled || S.tiled.length === i + 1) tile(id); }, 260 + i * 380));
    return setTimeout(() => toast('Shift and click a tab to tile it. Untile puts them back.'), 1500);
  }
  if (f === 'grid') {
    fillTabs();
    return setOver(true);
  }
  if (f === 'md' || f === 'peek') {
    S.tiled = null;
    setActive(tabFor({ page: f }).id);
    if (f === 'peek') setTimeout(() => { const l = $('.k-pane.on a[data-peek]'); if (l) openPeek(l); }, 600);
    return undefined;
  }
  if (f === 'os') {
    renderTabs();
    renderPanes();
    return setOs(S.os === 'win' ? 'linux' : 'win');
  }
  if (f === 'twin') {
    // the dev server lives in the Dev workspace
    if (S.ws !== 1) setWs(1, true);
    S.tiled = null;
    S.active = tabFor({ page: 'dev', key: 'home' }).id;
    setTwin(true);
    toast('Scroll either screen and the other follows · Ctrl+Shift+M');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    // show it: the desktop page scrolls down and back, and the phone keeps up
    const glide = (to) => { const pg = $('.k-pane.on > .pg'); if (pg) pg.scrollTo({ top: to === 0 ? 0 : (pg.scrollHeight - pg.clientHeight) * to, behavior: 'smooth' }); };
    later(900, () => glide(0.7));
    return later(2600, () => glide(0));
  }
  if (f === 'edge') {
    renderTabs();
    renderPanes();
    setCompact(false);
    setTabPos('left');
    toast('Tab bar on the left');
    later(1400, () => { setTabPos('bottom'); toast('On the bottom'); });
    later(2800, () => { setTabPos('right'); toast('On the right'); });
    return later(4200, () => { setTabPos('top'); setCompact(true); toast('Compact: the tabs hide until the pointer touches the top edge · Ctrl+Shift+S'); });
  }
  if (f === 'ws') {
    renderTabs();
    renderPanes();
    setWs((S.ws + 1) % SPACES.length, true);
    toast(`${SPACES[S.ws].name} workspace. The two Essentials tiles stay · Ctrl+Alt+1 to 9`);
    const pins = $('#kPins');
    pins.classList.remove('nudge'); void pins.offsetWidth; pins.classList.add('nudge');
    return undefined;
  }
  if (f === 'mc') {
    renderTabs();
    renderPanes();
    if (!TASKS.some((t) => t.state === 'working')) TASKS = seedTasks();
    S.aiTab = 'tasks';
    S.picker = S.chatMenu = false;
    renderAi();
    setOpen('ai', true);
    return toast('Every agent gets a live card: Steer, Pause, Stop or Focus it');
  }
  if (f === 'shield') {
    renderTabs();
    renderPanes();
    return openShield(true);
  }
  return undefined;
}

if (desk && fit) build();
