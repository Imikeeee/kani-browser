// The door Claude uses to see Kani's tabs (PLANS.md, "Claude in Kani"). Local only: it listens on 127.0.0.1, and
// every ask must carry the key written to claude-door.json in the profile, which only Sean's own user can read.
// What it can do: list the tabs, take a picture of one, read one's address and text, ring things on the page
// for Sean to press, open a page, switch tabs and scroll. All inside Kani's own pages, never Windows input.
// Private windows, the Mail tab and mail messages are never shown to it.
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');

let hooks = null;
let server = null;

const TEXT_MAX = 60000;

const ACT_TEXT = 8000; // after an action, enough of the page to see what happened; read gives the rest

// Waits until the tab has stopped loading (or 15 s), then a breath for the page to draw.
function settle(wc) {
  return new Promise((ok) => {
    const end = () => (clearTimeout(cap), wc.removeListener('did-stop-loading', end), setTimeout(ok, 400));
    const cap = setTimeout(end, 15000);
    if (wc.isLoading()) wc.once('did-stop-loading', end);
    else setTimeout(end, 250);
  });
}

// The page's text, run apart from the page's own scripts so the page cannot change what Claude is told.
// main: the page's main part when it has one; screen: only what is on screen now (after a scroll).
async function pageText(wc, mode) {
  const code = `(() => {
    const all = document.body ? document.body.innerText : '';
    if (${JSON.stringify(mode)} === 'screen') {
      const out = [];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let last = null;
      for (let n; (n = walk.nextNode()); ) {
        const v = n.nodeValue.replace(/\\s+/g, ' ').trim();
        if (!v || !n.parentElement) continue;
        const r = n.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight || r.width < 1) continue;
        const st = getComputedStyle(n.parentElement);
        if (st.visibility === 'hidden' || st.display === 'none') continue;
        if (n.parentElement !== last && out.length) out.push('\\n');
        out.push(v + ' ');
        last = n.parentElement;
      }
      return { text: out.join('').replace(/ \\n/g, '\\n'), part: 'screen' };
    }
    const m = ${mode === 'full' ? 'null' : "document.querySelector('main, [role=main], article')"};
    const t = m ? m.innerText : '';
    return t.length > 400 ? { text: t, part: 'main' } : { text: all, part: 'all' };
  })()`;
  return (await wc.executeJavaScriptInIsolatedWorld(1999, [{ code }]).catch(() => null)) || { text: '', part: 'all' };
}

// After an action: where the tab is now and what it says.
async function after(id, extra, mode) {
  const t = hooks.tab(id);
  if (!t) return { error: 'The tab went somewhere Claude may not see.' };
  await settle(t.wc);
  const r = await pageText(t.wc, mode || 'main');
  const s = String(r.text || '');
  return { ...extra, id: t.id, title: t.wc.getTitle() || t.title, url: t.wc.getURL() || t.url, text: s.slice(0, ACT_TEXT), cut: s.length > ACT_TEXT, part: r.part };
}

// Every ask but the tab list shows in the Claude panel's "Your browser" strip: while it runs, then what came of it.
const VERB = { look: 'Looked at', read: 'Read', point: 'Pointed on', open: 'Opened', switch: 'Switched to', scroll: 'Scrolled' };
async function answer(ask) {
  if (!VERB[ask.do]) return answer_(ask);
  const acts = ['open', 'switch', 'scroll'].includes(ask.do);
  if (acts && !hooks.handsOn()) return { error: 'Sean has turned off Claude using his browser (Claude panel, Your browser). Ask him, or read and point instead.' };
  const t0 = hooks.tab(ask.do === 'open' ? null : ask.tab);
  const n = ++asks;
  hooks.did({ n, verb: VERB[ask.do], live: true, id: t0 && t0.id, title: ask.do === 'open' ? String(ask.url || '') : t0 ? t0.title : '' });
  const r = await answer_(ask);
  const how = ask.do === 'scroll' && !r.error ? (r.scrolled >= 100 ? 'to the bottom' : r.scrolled <= 0 ? 'to the top' : r.scrolled + '% down') : '';
  hooks.did({ n, verb: VERB[ask.do], live: false, id: r.id || (t0 && t0.id), title: r.title || (t0 && t0.title) || '', url: r.url || '', how, error: r.error || '' });
  return r;
}
let asks = 0;

async function answer_(ask) {
  if (ask.do === 'tabs') return { tabs: hooks.tabs() };
  if (ask.do === 'open') {
    const id = hooks.open(ask.url, !!ask.newTab);
    if (!id) return { error: 'Could not open that (only web pages and files).' };
    hooks.seen(id);
    return after(id);
  }
  if (ask.do === 'switch') {
    if (!hooks.switchTo(ask.tab)) return { error: 'No such tab, or it is one Claude may not see (private, Mail).' };
    hooks.seen(Number(ask.tab));
    return after(Number(ask.tab));
  }
  const t = hooks.tab(ask.tab);
  if (!t) return { error: 'No such tab, or it is one Claude may not see (private, Mail).' };
  const wc = t.wc;
  hooks.seen(t.id);
  if (ask.do === 'look') {
    if (!t.visible) return { error: 'That tab is not on screen. Ask Sean to show it, or read it instead.' };
    let img = await wc.capturePage();
    const { width } = img.getSize();
    if (width > 1600) img = img.resize({ width: 1600 });
    return { title: t.title, url: t.url, png: img.toPNG().toString('base64') };
  }
  if (ask.do === 'read') {
    // The page's main part when it has one (cheaper: no menus, footers, sidebars), the whole page when asked.
    const r = await pageText(wc, ask.full ? 'full' : 'main');
    const s = String(r.text || '');
    return { title: t.title, url: t.url, text: s.slice(0, TEXT_MAX), cut: s.length > TEXT_MAX, part: r.part };
  }
  if (ask.do === 'scroll') {
    // Scrolls the page (or the biggest scrolling box on it, for sites that scroll a box, not the page) by
    // screens, or to the top or bottom; then gives what is on screen.
    const dir = ['up', 'down', 'top', 'bottom'].includes(ask.direction) ? ask.direction : 'down';
    const amount = Math.max(0.1, Math.min(20, Number(ask.amount) || 1));
    const code = `(() => {
      const big = (e) => e.scrollHeight - e.clientHeight > 40 && /auto|scroll/.test(getComputedStyle(e).overflowY);
      let box = document.scrollingElement || document.documentElement;
      if (box.scrollHeight - innerHeight < 40) {
        const all = [...document.querySelectorAll('body *')].filter(big).sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight);
        if (all[0]) box = all[0];
      }
      const h = box === document.scrollingElement ? innerHeight : box.clientHeight;
      const d = ${JSON.stringify(dir)};
      const to = d === 'top' ? 0 : d === 'bottom' ? box.scrollHeight : box.scrollTop + (d === 'up' ? -1 : 1) * h * 0.85 * ${amount};
      box.scrollTo({ top: to, behavior: 'instant' });
      const max = box.scrollHeight - h;
      return { at: max > 0 ? Math.round((box.scrollTop / max) * 100) : 100 };
    })()`;
    const r = (await wc.executeJavaScriptInIsolatedWorld(1999, [{ code }]).catch(() => null)) || { at: 0 };
    await new Promise((ok) => setTimeout(ok, 300)); // pages that load more as you scroll
    return after(t.id, { scrolled: r.at }, 'screen');
  }
  if (ask.do === 'point') {
    if (!t.visible) return { error: 'That tab is not on screen. Ask Sean to show it first.' };
    const steps = (Array.isArray(ask.steps) ? ask.steps : []).slice(0, 8).map((s) => ({ text: String((s && s.text) || '').slice(0, 200), note: String((s && s.note) || '').slice(0, 80) }));
    if (!steps.length) return { error: 'Say what to ring: steps, each with the text on the thing.' };
    const r = await wc.executeJavaScriptInIsolatedWorld(1999, [{ code: `(${ring.toString()})(${JSON.stringify(steps)}, ${JSON.stringify(hooks.look())})` }]).catch((e) => ({ error: String(e.message || e) }));
    await new Promise((ok) => setTimeout(ok, 150)); // the rings are on screen before a look that follows
    return r;
  }
  return { error: 'Unknown ask.' };
}

// Runs inside the page (in a world of its own): finds each thing by the words on it and draws a numbered ring
// around it, on top of the page, untouchable. Esc, a click or a new ask takes the rings away.
function ring(steps, look) {
  const old = window.__kaniRings;
  if (old) old();
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const nameOf = (e) => norm(e.getAttribute('aria-label') || e.innerText || e.value || e.placeholder || e.title || e.alt || '');
  const seen = (e) => {
    const r = e.getBoundingClientRect();
    const st = getComputedStyle(e);
    return r.width > 1 && r.height > 1 && st.visibility !== 'hidden' && st.display !== 'none' && +st.opacity !== 0;
  };
  const ACT = 'a,button,input,select,textarea,summary,label,[role=button],[role=link],[role=menuitem],[role=tab],[role=option],[role=checkbox],[role=switch],[onclick],[tabindex]';
  const area = (e) => e.getBoundingClientRect().width * e.getBoundingClientRect().height;
  const pick = (list) => list.sort((a, b) => area(a) - area(b))[0];
  const find = (want) => {
    const w = norm(want);
    if (!w) return null;
    const acts = [...document.querySelectorAll(ACT)].filter(seen);
    for (const test of [(n) => n === w, (n) => n.startsWith(w), (n) => n.includes(w)]) {
      const hit = pick(acts.filter((e) => test(nameOf(e))));
      if (hit) return hit;
    }
    // words that are not on anything pressable: the smallest thing that carries them
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const holders = [];
    for (let n; (n = walk.nextNode()); ) if (norm(n.nodeValue).includes(w) && n.parentElement && seen(n.parentElement)) holders.push(n.parentElement);
    return pick(holders.filter((e) => norm(e.innerText).length < w.length * 4 + 20));
  };
  const host = document.createElement('kani-rings');
  host.style.cssText = 'all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647';
  const root = host.attachShadow({ mode: 'closed' });
  const c = (look && look.c && look.c.trim()) || '#e8590c';
  const a = (look && look.a && look.a.trim()) || '#fff';
  const css = document.createElement('style');
  css.textContent = `.r{position:fixed;border:2px solid ${c};border-radius:8px;box-sizing:border-box}
.n{position:fixed;background:${c};color:${a};font:600 12px/1 system-ui,sans-serif;padding:5px 8px;border-radius:6px;white-space:nowrap}`;
  root.append(css);
  const out = [];
  const drawn = [];
  steps.forEach((s, i) => {
    const e = find(s.text);
    if (!e) return out.push({ step: i + 1, text: s.text, found: false });
    const r = document.createElement('div');
    r.className = 'r';
    const n = document.createElement('div');
    n.className = 'n';
    n.textContent = (steps.length > 1 ? i + 1 + '. ' : '') + (s.note || s.text);
    root.append(r, n);
    drawn.push({ e, r, n });
    out.push({ step: i + 1, text: s.text, found: true, on: nameOf(e).slice(0, 80) });
  });
  if (drawn.length) {
    const first = drawn[0].e.getBoundingClientRect();
    if (first.top < 0 || first.bottom > innerHeight) drawn[0].e.scrollIntoView({ block: 'center' });
  }
  let live = true;
  const place = () => {
    if (!live) return;
    for (const d of drawn) {
      const b = d.e.getBoundingClientRect();
      Object.assign(d.r.style, { left: b.left - 4 + 'px', top: b.top - 4 + 'px', width: b.width + 8 + 'px', height: b.height + 8 + 'px' });
      const below = b.top < 34;
      Object.assign(d.n.style, { left: Math.max(4, b.left - 4) + 'px', top: (below ? b.bottom + 8 : b.top - 30) + 'px' });
    }
    requestAnimationFrame(place);
  };
  const key = (e) => e.key === 'Escape' && stop();
  const stop = () => {
    live = false;
    host.remove();
    removeEventListener('keydown', key, true);
    removeEventListener('pointerdown', stop, true);
    window.__kaniRings = null;
  };
  addEventListener('keydown', key, true);
  addEventListener('pointerdown', stop, true);
  window.__kaniRings = stop;
  document.documentElement.append(host);
  place();
  return { steps: out };
}

function open(file, h) {
  hooks = h;
  const key = crypto.randomBytes(24).toString('hex');
  server = http.createServer((req, res) => {
    const done = (code, obj) => (res.writeHead(code, { 'content-type': 'application/json' }), res.end(JSON.stringify(obj)));
    // a web page in some browser could try to reach this: no Origin header is allowed, and the key must match
    if (req.method !== 'POST' || req.headers.origin || req.headers['x-kani-key'] !== key) return done(403, { error: 'no' });
    let body = '';
    req.on('data', (c) => body.length < 10000 && (body += c));
    req.on('end', async () => {
      try {
        done(200, await answer(JSON.parse(body)));
      } catch (e) {
        done(200, { error: String((e && e.message) || e) });
      }
    });
  });
  server.listen(0, '127.0.0.1', () => {
    fs.writeFileSync(file, JSON.stringify({ port: server.address().port, key, pid: process.pid }));
  });
  server.on('error', () => {});
}

function close(file) {
  try {
    if (server) server.close();
    fs.rmSync(file, { force: true });
  } catch {}
}

module.exports = { open, close };
