/* ------------------------------------------------------------------ */
/* Living changelog. index.html ships the milestones and a saved copy  */
/* of the recent commits, so the section paints at once and survives   */
/* a rate limit or no network. This file keeps the milestones, swaps   */
/* the plain commits for the live GitHub feed, and runs the filters.   */
/* ------------------------------------------------------------------ */
const REPO = 'prettierweb/kani-browser';
const API = `https://api.github.com/repos/${REPO}/commits?per_page=25`;
const CACHE_KEY = 'kani_changelog_v1';
const FRESH_MS = 5 * 60 * 1000;   // GitHub allows 60 unsigned calls an hour, so reuse an answer for 5 minutes
const COLLAPSED = 6;              // plain commits shown before "Show more"; milestones always show

const LABEL = { ui: 'UI', ai: 'AI', privacy: 'Privacy', mail: 'Mail', speed: 'Speed', fix: 'Fix' };
const RULES = [
  ['mail', /\bmail\b|inbox|send-as|compose/i],
  ['ai', /\bai\b|agent|mission control|\bmcp\b|steer/i],
  ['privacy', /shield|tracker|privacy|\bgpc\b|webrtc|adblock|telemetry|clean url|fingerprint|cookie/i],
  ['speed', /cold start|lazy|perf|bench|\bfps\b|prefetch|preconnect|quic|speed|faster|instant|defer/i],
];
const FIX = /\bfix(es|ed)?\b|glitch|regression|\bcrash/i;
// Not browser changes: merges, work in progress, auto snapshots, repo housekeeping, and this website.
const NOISE = /^(merge\b|wip\b|snapshot:|revert\b|bump\b|chore\b)|\bwip\b|readme|\blicense\b|security\.md/i;
const SITE = /kani\.prettierweb\.com|site-app|landing page|x player card|\bembed\b|opengraph|playground|section headings|performance (bar|strip|chart)/i;

function categorize(msg) {
  let tags = RULES.filter(([, re]) => re.test(msg)).map(([t]) => t);
  if (tags.length === 0 || tags.length > 2) tags = ['ui'];   // a message that names everything is a general UI change
  if (FIX.test(msg)) tags.push('fix');
  return tags;
}

// The site never prints a long dash, so one in a commit message becomes a comma. Written as an
// escape inside a regex literal so neither this file nor the built bundle holds the character.
const LONG_DASH = /\s*\u2014\s*/g;
function cleanMessage(raw) {
  let msg = String(raw || '').split('\n')[0].replace(LONG_DASH, ', ').replace(/\s+/g, ' ').trim();
  if (msg.length > 150) msg = `${msg.slice(0, 147).trimEnd()}...`;
  return msg;
}

function ago(then, now) {
  const s = Math.max(0, (now - then) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 14 * 86400) return `${Math.floor(s / 86400)}d ago`;
  if (s < 8 * 7 * 86400) return `${Math.floor(s / (7 * 86400))}w ago`;
  return new Date(then).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function commitRow({ sha, msg, date, tags }) {
  const li = el('li', 'cl-item');
  li.dataset.tags = tags.join(' ');
  li.dataset.shas = sha;
  const when = el('time', 'cl-when');
  when.dateTime = new Date(date).toISOString();
  const body = el('div', 'cl-body');
  body.append(el('p', 'cl-title', msg));
  const meta = el('div', 'cl-meta');
  tags.forEach((t) => { const s = el('span', 'cl-tag', LABEL[t]); s.dataset.tag = t; meta.append(s); });
  const a = el('a', 'cl-sha', sha);
  a.href = `https://github.com/${REPO}/commit/${sha}`;
  a.target = '_blank';
  a.rel = 'noopener';
  meta.append(a);
  li.append(when, body, meta);
  return li;
}

function init(section) {
  const list = section.querySelector('#clList');
  const status = section.querySelector('#clStatus');
  const statusText = status.querySelector('span');
  const empty = section.querySelector('#clEmpty');
  const more = section.querySelector('#clMore');
  const pills = [...section.querySelectorAll('#clFilters button')];

  const read = (node) => ({
    el: node,
    ms: node.classList.contains('cl-ms'),
    date: Date.parse(node.querySelector('time').dateTime),
    tags: (node.dataset.tags || '').split(' ').filter(Boolean),
    shas: (node.dataset.shas || '').split(' ').filter(Boolean),
  });
  const baked = [...list.children].map(read);
  const milestones = baked.filter((i) => i.ms);
  let commits = baked.filter((i) => !i.ms);
  // a milestone speaks for its own commits, so they never repeat as plain rows
  const absorbed = new Set(milestones.flatMap((m) => m.shas));

  let filter = 'all';
  let expanded = false;
  let syncedAt = 0;

  function tick() {
    const now = Date.now();
    [...milestones, ...commits].forEach((i) => {
      const t = i.el.querySelector('.cl-when');
      t.textContent = ago(i.date, now);
      t.title = new Date(i.date).toLocaleString();
    });
  }

  function render() {
    const match = [...milestones, ...commits]
      .filter((i) => filter === 'all' || i.tags.includes(filter))
      .sort((a, b) => b.date - a.date);
    const plain = match.filter((i) => !i.ms).length;
    let shown = 0;
    const rows = [];
    for (const i of match) {
      if (!i.ms && !expanded && shown >= COLLAPSED) continue;
      if (!i.ms) shown += 1;
      rows.push(i.el);
    }
    list.replaceChildren(...rows);
    list.hidden = rows.length === 0;
    empty.hidden = rows.length > 0;
    if (!rows.length) empty.textContent = `Nothing tagged ${LABEL[filter]} in the latest commits.`;
    more.hidden = plain <= COLLAPSED;
    more.textContent = expanded ? 'Show fewer' : `Show ${plain - COLLAPSED} more`;
    more.setAttribute('aria-expanded', String(expanded));
  }

  function setStatus(state, text) {
    status.dataset.state = state;
    statusText.textContent = text;
  }

  function useRows(rows, at) {
    const next = rows
      .filter((r) => r.sha && r.msg && r.date && !r.merge && !absorbed.has(r.sha) && !NOISE.test(r.msg) && !SITE.test(r.msg))
      .map((r) => {
        const tags = categorize(r.msg);
        return { el: commitRow({ ...r, tags }), ms: false, date: r.date, tags, shas: [r.sha] };
      });
    if (next.length) commits = next;   // an all-noise page keeps the saved rows rather than emptying the feed
    syncedAt = at;
    setStatus('live', 'Live from GitHub');
    // restart the one-shot ring on the dot, so every sync that lands is seen once
    status.classList.remove('is-synced');
    void status.offsetWidth;
    status.classList.add('is-synced');
    tick();
    render();
  }

  async function sync() {
    try {
      const hit = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (hit && Array.isArray(hit.rows) && Date.now() - hit.at < FRESH_MS) { useRows(hit.rows, hit.at); return; }
    } catch { /* storage blocked or stale shape: go to the network */ }

    if (!syncedAt) setStatus('checking', 'Checking GitHub');
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 7000);
    try {
      const res = await fetch(API, { headers: { Accept: 'application/vnd.github+json' }, signal: ctl.signal });
      if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data)) throw new Error('unexpected answer');
      const rows = data.map((c) => ({
        sha: String(c.sha || '').slice(0, 7),
        msg: cleanMessage(c.commit && c.commit.message),
        date: Date.parse((c.commit && ((c.commit.author && c.commit.author.date) || (c.commit.committer && c.commit.committer.date))) || ''),
        merge: Array.isArray(c.parents) && c.parents.length > 1,
      }));
      const at = Date.now();
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at, rows })); } catch { /* fine without the cache */ }
      useRows(rows, at);
    } catch {
      // rate limited, offline or blocked: what is on the page already is the answer
      if (!syncedAt) setStatus('saved', 'Saved copy, GitHub did not answer');
    } finally {
      clearTimeout(timer);
    }
  }

  pills.forEach((b) => b.addEventListener('click', () => {
    filter = b.dataset.filter;
    expanded = false;
    pills.forEach((p) => p.setAttribute('aria-pressed', String(p === b)));
    render();
  }));
  more.addEventListener('click', () => { expanded = !expanded; render(); });

  tick();
  render();
  sync();
  setInterval(tick, 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    tick();
    if (Date.now() - syncedAt > FRESH_MS) sync();
  });
}

const section = document.getElementById('changelog');
// the X Player Card (?embed=1) shows only the playground, so it never calls GitHub
if (section && new URLSearchParams(location.search).get('embed') !== '1') init(section);
