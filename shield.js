// Blocking: ads and trackers, with Ghostery's engine and its prebuilt lists (the same uBlock-style lists,
// compiled). Lists are kept in the profile and fetched again once a week. Any site can be let through.
const { net } = require('electron');
const fs = require('fs');
const path = require('path');
const { ElectronBlocker } = require('@ghostery/adblocker-electron');

const pages = new Map(); // webContents id -> { n, hosts: Map(host -> count) }
let total = 0;
let state = 'loading';
let error = '';

const page = (id) => {
  let p = pages.get(id);
  if (!p) pages.set(id, (p = { n: 0, hosts: new Map() }));
  return p;
};

// paused(wc): true when that page's site is let through. skip(wc): never touch it (Kani's own UI).
async function init(ses, { dir, paused, skip, changed, allow = () => false }) {
  const file = path.join(dir, 'blocklists.bin');
  try {
    const age = Date.now() - fs.statSync(file).mtimeMs;
    if (age > 7 * 864e5) fs.unlinkSync(file);
  } catch {}
  try {
    const engine = await ElectronBlocker.fromPrebuiltAdsAndTracking((u, o) => net.fetch(u, o), {
      path: file,
      read: fs.promises.readFile,
      write: fs.promises.writeFile,
    });
    const before = engine.onBeforeRequest;
    engine.onBeforeRequest = (d, cb) => (allow(d.url) || (d.webContents && (skip(d.webContents) || paused(d.webContents))) ? cb({}) : before(d, cb));
    const cosmetic = engine.onInjectCosmeticFilters;
    engine.onInjectCosmeticFilters = (e, url, msg) => {
      if (!/^https?:/.test(url) || skip(e.sender) || paused(e.sender)) return;
      return cosmetic(e, url, msg);
    };
    engine.on('request-blocked', (req) => {
      total++;
      if (req.tabId != null) {
        const p = page(req.tabId);
        p.n++;
        const host = (req.hostname || '').replace(/^www\./, '') || 'unknown';
        p.hosts.set(host, (p.hosts.get(host) || 0) + 1);
      }
      changed();
    });
    engine.enableBlockingInSession(ses);
    state = 'ready';
  } catch (err) {
    state = 'error';
    error = String((err && err.message) || err);
  }
  changed();
}

// A new page starts counting from nothing.
const reset = (id) => pages.delete(id);
const count = (id) => (pages.has(id) ? pages.get(id).n : 0);
function stats(id) {
  const p = pages.get(id);
  const top = p ? [...p.hosts].sort((a, b) => b[1] - a[1]).slice(0, 8) : [];
  return { state, error, total, n: p ? p.n : 0, top };
}

module.exports = { init, reset, count, stats };
