// The door Claude uses to see Kani's tabs (PLANS.md, "Claude in Kani"). Local only: it listens on 127.0.0.1, and
// every ask must carry the key written to claude-door.json in the profile, which only Sean's own user can read.
// What it can do: list the tabs, take a picture of one, read one's address and text. It cannot click or type.
// Private windows, the Mail tab and mail messages are never shown to it.
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');

let hooks = null;
let server = null;

const TEXT_MAX = 60000;

async function answer(ask) {
  if (ask.do === 'tabs') return { tabs: hooks.tabs() };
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
    // run apart from the page's own scripts, so the page cannot change what Claude is told
    const text = await wc.executeJavaScriptInIsolatedWorld(1999, [{ code: 'document.body ? document.body.innerText : ""' }]).catch(() => '');
    const s = String(text || '');
    return { title: t.title, url: t.url, text: s.slice(0, TEXT_MAX), cut: s.length > TEXT_MAX };
  }
  return { error: 'Unknown ask.' };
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
