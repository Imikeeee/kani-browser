// Blocking: ads and trackers, with Ghostery's engine and its prebuilt lists (the same uBlock-style lists,
// compiled). Lists are kept in the profile and fetched again once a week. Any site can be let through.
const { net, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

const pages = new Map(); // webContents id -> { n, hosts: Map(host -> count) }
let total = 0;
let state = 'loading';
let error = '';

const page = (id) => {
  let p = pages.get(id);
  if (!p) pages.set(id, (p = { n: 0, hosts: new Map() }));
  return p;
};

// The site a host belongs to: api.x.com and x.com are both x.com, news.bbc.co.uk is bbc.co.uk.
const site = (u) => {
  let h;
  try {
    h = new URL(u).hostname;
  } catch {
    return '';
  }
  const p = h.split('.');
  const two = p.length > 2 && p[p.length - 1].length === 2 && /^(co|com|org|net|ac|gov|edu|ne|or)$/.test(p[p.length - 2]);
  return p.slice(two ? -3 : -2).join('.');
};
// A site's own requests are never blocked, only other companies' ads and trackers. Blocking a site's own
// calls is what breaks sign-ins and buttons (X's sign-in failed with two of api.x.com's stopped).
// The page a request belongs to. While a page is still arriving its tab has no address yet, or still has the last
// page's, so a site's own first calls looked like another company's and were stopped (X's viewer_context.json:
// the page then sat half loaded until a refresh). The address of the page being fetched is kept from its own
// request, which always comes first.
const tops = new Map(); // webContents id -> address of the page it is loading or showing
const topOf = (d) => {
  if (d.resourceType === 'mainFrame') tops.set(d.webContentsId, d.url);
  return tops.get(d.webContentsId) || (d.webContents && d.webContents.getURL()) || '';
};
const ownSite = (d) => {
  try {
    const top = topOf(d);
    return !!top && site(top) !== '' && site(top) === site(d.url);
  } catch {
    return false;
  }
};

const SCRIPTED = /^(youtube.com|youtube-nocookie.com|twitch.tv)$/;

// paused(wc): true when that page's site is let through. skip(wc): never touch it (Kani's own UI).
let engineNow = null; // kept so a private window's own session can be covered too
// Start-up: the engine (its library and its lists, ~70 ms of main-thread work) loads after the window's first
// paint (start). Until then a page's requests wait here and are let go, checked, the moment it is ready, so
// nothing gets through unblocked. Never held: a page itself (the engine never blocks those), Kani's own UI,
// and Kani's own fetches (they have no page; the lists' own download is one of them).
let held = [];
let skipNow = () => false;
const holds = (d) => d.resourceType !== 'mainFrame' && !!d.webContents && /^(https?|wss?):/.test(d.url) && !skipNow(d.webContents);
// A session has one say over a request before it leaves, and this is it: whatever main.js had asked for the same
// way was silently replaced. So a page's address is first shown to main.js (first: trackers taken off the address,
// https instead of http), which may send it somewhere else, and only then judged here.
let firstNow = null;
const first = (fn) => (firstNow = fn);
const onBefore = (d, cb) => {
  if (firstNow && d.resourceType === 'mainFrame') {
    const to = firstNow(d);
    if (to) return cb({ redirectURL: to });
  }
  if (engineNow) return engineNow.onBeforeRequest(d, cb);
  if (d.resourceType === 'mainFrame') topOf(d);
  if (state === 'loading' && holds(d)) return held.push([d, cb]);
  cb({});
};
const onHeaders = (d, cb) => (engineNow ? engineNow.onHeadersReceived(d, cb) : cb({}));
const letGo = () => {
  const list = held;
  held = [];
  for (const [d, cb] of list) onBefore(d, cb);
};
let readyNow;
const ready = new Promise((res) => (readyNow = res));

async function init(ses, { dir, paused, skip, changed, allow = () => false, light = () => false, start = Promise.resolve() }) {
  skipNow = skip;
  // What the library's enableBlockingInSession does, set up now with stand-ins that wait for the engine.
  ses.registerPreloadScript({ type: 'frame', filePath: require.resolve('@ghostery/adblocker-electron-preload') });
  ipcMain.handle('@ghostery/adblocker/inject-cosmetic-filters', async (e, url, msg) => (await ready, engineNow ? engineNow.onInjectCosmeticFilters(e, url, msg) : undefined));
  ipcMain.handle('@ghostery/adblocker/is-mutation-observer-enabled', async (e) => (await ready, engineNow ? engineNow.onIsMutationObserverEnabled(e) : false));
  ses.webRequest.onHeadersReceived({ urls: ['<all_urls>'] }, onHeaders);
  ses.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, onBefore);
  await start;
  const file = path.join(dir, 'blocklists.bin');
  try {
    const age = Date.now() - fs.statSync(file).mtimeMs;
    if (age > 7 * 864e5) fs.unlinkSync(file);
  } catch {}
  try {
    const { ElectronBlocker } = require('@ghostery/adblocker-electron');
    const engine = await ElectronBlocker.fromPrebuiltAdsAndTracking((u, o) => net.fetch(u, o), {
      path: file,
      read: fs.promises.readFile,
      write: fs.promises.writeFile,
    });
    const before = engine.onBeforeRequest;
    engine.onBeforeRequest = (d, cb) => (allow(d.url) || ownSite(d) || (d.webContents && (skip(d.webContents) || paused(d.webContents, topOf(d)))) ? cb({}) : before(d, cb));
    const cosmetic = engine.onInjectCosmeticFilters;
    engine.onInjectCosmeticFilters = (e, url, msg) => {
      if (process.argv.includes('--nocosmetic')) return;
      if (!/^https?:/.test(url) || skip(e.sender) || paused(e.sender) || light(e.sender)) return; // light: this site keeps its own boxes, only requests are stopped
      // Hiding ad boxes with CSS is safe everywhere. Scripts that change how a page's own code runs are not:
      // sites' bot checks notice them (X refused every sign-in). So scripts only go into the few sites whose
      // ads cannot be stopped any other way.
      if (SCRIPTED.test(site(url))) return cosmetic(e, url, msg);
      const wc = e.sender;
      return cosmetic({ frameId: e.frameId, processId: e.processId, sender: { insertCSS: (...a) => wc.insertCSS(...a), executeJavaScript: () => Promise.resolve() } }, url, msg);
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
    engineNow = engine;
    state = 'ready';
  } catch (err) {
    state = 'error';
    error = String((err && err.message) || err);
  }
  readyNow();
  letGo();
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

// A second session (a private window) gets the request blocking only: the library's page-side part can be
// switched on for one session.
const also = (ses) => {
  ses.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, onBefore);
  ses.webRequest.onHeadersReceived({ urls: ['<all_urls>'] }, onHeaders);
};
module.exports = { init, also, reset, count, stats, first, site };
