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

// The commonest ad boxes, closed up from a page's first moment (tab-preload.js puts this sheet in before anything is
// drawn; main.js page:hide says where). The engine's own lists hide far more, but only once it has been asked about
// the page, and not at all while its lists are still downloading on a new profile: until then these boxes stood
// empty where their ads were stopped. Only boxes that hold nothing but an ad, so nothing else moves.
// X wraps every video in placementTracking too: only the one around a whole post is a promoted post.
const HIDE =
  [
    '[id^="google_ads_iframe"]', 'ins.adsbygoogle', '.adsbygoogle', '[data-ad-slot]', '[id^="div-gpt-ad"]', '[data-google-query-id]', 'amp-ad', 'amp-embed[type="taboola"]',
    'iframe[src*="doubleclick.net"]', 'iframe[src*="googlesyndication.com"]', 'iframe[id^="aswift_"]', '[id^="taboola-"]', '.OUTBRAIN', '[data-freestar-ad]',
    '[data-testid="placementTracking"]:has(article)',
    'ytd-ad-slot-renderer', 'ytd-rich-item-renderer:has(> #content > ytd-ad-slot-renderer)', 'ytd-promoted-sparkles-web-renderer', 'ytd-promoted-video-renderer', 'ytd-display-ad-renderer', 'ytd-banner-promo-renderer', 'ytd-in-feed-ad-layout-renderer', 'ytd-action-companion-ad-renderer', '#masthead-ad', '#player-ads',
    'shreddit-ad-post', 'shreddit-comments-page-ad', 'shreddit-dynamic-ad-link', 'shreddit-comment-tree-ad', '.promotedlink',
  ].join(',') + '{display:none!important}';

// paused(wc): true when that page's site is let through. skip(wc): never touch it (Kani's own UI).
let engineNow = null; // kept so a private window's own session can be covered too
// Start-up: the engine (its library and its lists, ~70 ms of main-thread work) loads after the window's first
// paint (start). Until then a page's requests wait here and are let go, checked, the moment it is ready, so
// nothing gets through unblocked. Never held: a page itself (the engine never blocks those), Kani's own UI,
// and Kani's own fetches (they have no page; the lists' own download is one of them).
// Nothing waits longer than HOLD_MS (12-01): on a brand-new profile the lists are still being downloaded, and with
// the network slow or gone that never ended, so a page's scripts sat here for good and the page stayed blank. From
// the first request held, the wait is HOLD_MS at most: then everything held goes on unchecked, and nothing more is
// held (waiting) until the engine is there and takes over. A few ads on that first page beat a page that never loads.
const HOLD_MS = 4000;
let held = [];
let holdT = 0;
let waiting = true;
let skipNow = () => false;
const holds = (d) => waiting && d.resourceType !== 'mainFrame' && !!d.webContents && /^(https?|wss?):/.test(d.url) && !skipNow(d.webContents);
// A request is answered once, whatever goes wrong on the way: one never answered is a page that hangs.
const once = (cb) => {
  let done = false;
  return (r) => {
    if (done) return;
    done = true;
    try {
      cb(r || {});
    } catch {}
  };
};
// A session has one say over a request before it leaves, and this is it: whatever main.js had asked for the same
// way was silently replaced. So a page's address is first shown to main.js (first: trackers taken off the address,
// https instead of http), which may send it somewhere else, and only then judged here.
let firstNow = null;
const first = (fn) => (firstNow = fn);
const onBefore = (d, cb) => {
  cb = once(cb);
  try {
    if (firstNow && d.resourceType === 'mainFrame') {
      const to = firstNow(d);
      if (to) return cb({ redirectURL: to });
    }
    if (engineNow) return engineNow.onBeforeRequest(d, cb);
    if (d.resourceType === 'mainFrame') topOf(d);
    if (state === 'loading' && holds(d)) {
      held.push([d, cb]);
      if (!holdT) holdT = setTimeout(giveUp, HOLD_MS);
      return;
    }
  } catch {}
  cb({});
};
// A second say over what comes back (main.js: cookies from other companies come off). again(d) gives the headers to
// carry on with, or nothing to leave them. Electron keeps one onHeadersReceived per session too, and this is it.
let againNow = null;
const again = (fn) => (againNow = fn);
const onHeaders = (d, cb) => {
  cb = once(cb);
  try {
    const mine = againNow ? againNow(d) : null;
    if (!engineNow) return cb(mine ? { responseHeaders: mine } : {});
    if (!mine) return engineNow.onHeadersReceived(d, cb);
    // the engine answers from the headers it is shown, or says "as they were": then ours stand
    return engineNow.onHeadersReceived({ ...d, responseHeaders: mine }, (r) => cb(r && r.responseHeaders ? r : { ...(r || {}), responseHeaders: mine }));
  } catch {}
  cb({});
};
// Everything held goes on its way. Each is checked if the engine is there, and answered whatever happens: one that
// threw (its tab closed while it waited, so its page could not be asked for) used to leave every request behind it
// in the list unanswered.
const letGo = () => {
  clearTimeout(holdT);
  holdT = 0;
  const list = held;
  held = [];
  for (const [d, cb] of list) {
    try {
      if (engineNow) engineNow.onBeforeRequest(d, cb);
      else cb({});
    } catch {
      cb({});
    }
  }
};
// The engine took too long: what is held goes on, and nothing more is held until it is there.
const giveUp = () => {
  waiting = false;
  letGo();
};
// The cause of the new-profile hang (12-01): a request held here loses its way out if Chromium gives the session's
// pages new loaders meanwhile, which it does when an extension joins the session (Proton Pass, 0.8 s after start).
// Answering it later does nothing at all, no error either: example.com's one script, held while the lists were
// downloaded, never arrived and the page stayed blank. With the lists already on disk the engine is ready before
// the extension loads, so it only ever showed on a new profile (or a very slow start).
// So whoever is about to do such a thing waits here first: until the engine is ready, or ms at most, after which
// holding stops for good (what is held goes on unchecked). On return nothing is held and nothing will be.
const settle = async (ms = 2500) => {
  await Promise.race([ready, new Promise((r) => setTimeout(r, ms))]);
  if (state === 'loading') giveUp();
  await new Promise((r) => setTimeout(r, 60)); // what was just let go is on its way out before the caller goes on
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
    engine.onBeforeRequest = (d, cb) => {
      let through = true; // a tab that closed meanwhile can not be asked: its request goes on unchecked
      try {
        through = !!(allow(d.url) || ownSite(d) || (d.webContents && (skip(d.webContents) || paused(d.webContents, topOf(d)))));
      } catch {}
      return through ? cb({}) : before(d, cb);
    };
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
module.exports = { init, also, reset, count, stats, first, again, settle, site, topOf, HOLD_MS, HIDE };
