// Shields, the parts that are not blocking (shield.js): https where a site has it, no site may reach the
// hardware plugged into this PC, and the number each page's fingerprint noise is made from (tab-preload.js farble).
const crypto = require('crypto');
const net = require('net');

// Addresses on this PC or this network: never moved to https, never given fingerprint noise.
function local(host) {
  const h = String(host || '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!h || h === 'localhost') return true;
  if (net.isIPv6(h)) return h === '::1' || h === '::' || /^f[cd]/.test(h) || /^fe[89ab]/.test(h);
  const m = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(h);
  if (m) {
    const a = +m[1];
    const b = +m[2];
    return a === 10 || a === 127 || a === 0 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254);
  }
  // a name the router gave out (http://nas), or one that only means something here
  return !h.includes('.') || /\.(localhost|local|lan|internal|test|home\.arpa)$/.test(h);
}

// HTTPS upgrades. A page asked for over http is asked for over https instead. A host whose https turns out to be
// broken is remembered until Kani closes and gets plain http from then on, so nothing goes round in circles.
const httpOnly = new Set();
const trying = new Map(); // webContents id -> { id, http, host }: an upgrade that has not arrived yet
// Only a plain page load is moved: a form being sent would lose what was typed if it had to fall back, a port
// other than 80 has no https twin, and a bare number has no certificate.
function upgrade(url, d) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const wc = d && d.webContents;
  if (u.protocol !== 'http:' || u.port || !wc || (d.method && d.method !== 'GET')) return null;
  const host = u.hostname;
  if (local(host) || net.isIP(host.replace(/^\[|\]$/g, '')) || httpOnly.has(host)) return null;
  const was = trying.get(wc.id);
  // the same load, sent back to http by the site itself (its https only redirects): leave it there
  if (was && was.id === d.id && was.host === host) {
    trying.delete(wc.id);
    httpOnly.add(host);
    return null;
  }
  u.protocol = 'https:';
  let at = -1; // where Back stands now (see watch)
  try {
    at = wc.navigationHistory.getActiveIndex();
  } catch {}
  trying.set(wc.id, { id: d.id, http: url, host, at });
  return u.toString();
}
// What a failed load says when it is the https side that is missing: refused, reset, timed out, a bad certificate.
// Not when the name does not exist or the network is down (http would fail the same way).
const NOT_HTTPS = new Set([-103, -105, -106, -109, -130, -137, -138]);
const broken = (c) => (c <= -100 && c > -300 && !NOT_HTTPS.has(c)) || c === -7 || c === -310 || c === -324 || c === -501;
const near = (a, b) => a === b || a.endsWith('.' + b) || b.endsWith('.' + a);
// Every page is watched for an upgrade that failed: it is loaded again as it was asked for.
// Chromium keeps the failed https page as a step of its own: left there, Back from the http page would land on it
// and fail again. It is taken out once the http page has arrived, when it is exactly the step between where the tab
// stood and that page (anything else, and history is left as it is).
function watch(wc) {
  const id = wc.id;
  let fell = null; // the upgrade that has just been sent back to http
  wc.on('did-navigate', (_e, url) => {
    trying.delete(id);
    const t = fell;
    fell = null;
    if (!t || t.at < 0 || url !== t.http) return;
    try {
      const h = wc.navigationHistory;
      const e = h.getEntryAtIndex(t.at + 1);
      if (h.getActiveIndex() === t.at + 2 && e && /^https:/i.test(e.url) && near(hostOfUrl(e.url), t.host)) h.removeEntryAtIndex(t.at + 1);
    } catch {}
  });
  wc.once('destroyed', () => trying.delete(id));
  wc.on('did-fail-load', (_e, code, _desc, url, isMain) => {
    const t = trying.get(id);
    if (!t || !isMain) return;
    let host = '';
    try {
      host = /^https:/i.test(url) ? new URL(url).hostname : '';
    } catch {}
    if (!host || !near(host, t.host)) return; // some other load's failure
    trying.delete(id);
    if (!broken(code)) return;
    httpOnly.add(t.host);
    // once this failure has been dealt with
    setImmediate(() => {
      if (wc.isDestroyed()) return;
      fell = t;
      wc.loadURL(t.http).catch(() => {});
    });
  });
}
const hostOfUrl = (u) => {
  try {
    return new URL(u).hostname;
  } catch {
    return '';
  }
};

// One answer for a page's address before it is fetched: trackers taken off (strip, from main.js) and https.
function rewrite(d, on, strip) {
  if (!on || (d.method && d.method !== 'GET')) return null; // a form being sent goes as it is
  const clean = (strip && strip(d.url)) || d.url;
  const to = upgrade(clean, d) || clean;
  return to !== d.url ? to : null;
}

// Cookies for other companies (12-01). What a page of one site asks of another site (a script, picture, video,
// font, ping or fetch) goes out without that site's cookies and may not set any: that is how one company follows
// you across every site its button or ad sits on. Never touched:
// - pages and frames themselves, and what a frame asks of its own site (an embedded player or pay box stays signed in)
// - sign-in, payment and bot-check addresses, either side (off, from main.js), and the sign-in hosts below
// - one company's own family of sites (youtube.com asking google.com)
// - this PC and this network (a dev server on localhost asking its API on 127.0.0.1)
// - any page Shields leaves alone: a site you let through, sign-ins, checkouts (off(top, true))
const THIRD = new Set(['script', 'image', 'xhr', 'ping', 'media', 'font']);
const AUTH_3P = /(^|\.)(accounts\.google\.com|login\.microsoftonline\.com|login\.live\.com|appleid\.apple\.com|github\.com|stripe\.com|auth0\.com|okta\.com)$|(^|\.)(clerk|supabase)\./i;
const FAMILIES = [
  'google.com youtube.com googlevideo.com ytimg.com ggpht.com googleusercontent.com gstatic.com googleapis.com youtube-nocookie.com withgoogle.com goo.gl',
  'amazon.com media-amazon.com ssl-images-amazon.com primevideo.com amazonvideo.com audible.com a2z.com',
  'microsoft.com live.com office.com office365.com office.net microsoftonline.com sharepoint.com outlook.com bing.com msn.com azure.com windows.net msauth.net msftauth.net skype.com xbox.com',
  'x.com twitter.com twimg.com t.co',
  'facebook.com fbcdn.net fb.com instagram.com cdninstagram.com messenger.com whatsapp.com threads.net threads.com meta.com',
  'github.com githubusercontent.com githubassets.com',
  'reddit.com redd.it redditstatic.com redditmedia.com',
  'apple.com icloud.com cdn-apple.com mzstatic.com',
  'twitch.tv ttvnw.net jtvnw.net',
  'spotify.com scdn.co spotifycdn.com',
  'proton.me protonmail.com',
  'discord.com discordapp.com discordapp.net discord.gg',
  'claude.ai anthropic.com claude.com',
  'openai.com chatgpt.com oaistatic.com oaiusercontent.com',
  'netflix.com nflxvideo.net nflximg.net nflxext.com',
  'linkedin.com licdn.com',
  'notion.so notion.com notion.site',
  'slack.com slack-edge.com slackb.com',
  'wikipedia.org wikimedia.org',
  'ebay.com ebaystatic.com ebayimg.com',
  'tiktok.com tiktokcdn.com ttwstatic.com tiktokv.com',
  'yahoo.com yimg.com',
  'atlassian.com atlassian.net jira.com trello.com',
  'vercel.com vercel.app',
  'cloudflare.com cloudflareaccess.com',
];
const family = new Map();
FAMILIES.forEach((line, i) => line.split(' ').forEach((s) => family.set(s, i)));
// google.de and amazon.co.uk are google.com's and amazon.com's
const kin = (s) => (family.has(s) ? family.get(s) : /^google\.[a-z.]+$/.test(s) ? family.get('google.com') : /^amazon\.[a-z.]+$/.test(s) ? family.get('amazon.com') : s);
// type: the request's kind, url: what is asked for, from: who asks (the frame's address or origin), top: the tab's page.
// site(url): the site an address belongs to (shield.js). True when the request goes without cookies.
function thirdParty(type, url, from, top, site, off) {
  if (!THIRD.has(type) || !/^https?:/i.test(url || '') || !/^https?:/i.test(from || '')) return false; // nobody known asking, an extension, a file
  const to = site(url);
  const by = site(from);
  if (!to || !by || to === by || kin(to) === kin(by)) return false;
  const toHost = hostOfUrl(url);
  const byHost = hostOfUrl(from);
  if (local(toHost) || local(byHost) || AUTH_3P.test(toHost) || AUTH_3P.test(byHost)) return false;
  if (off && (off(url, false) || off(from, false) || (top && off(top, true)))) return false;
  return true;
}
// The headers without the one named (Cookie going out, Set-Cookie coming back), or nothing when it was not there.
function without(headers, name) {
  const hit = Object.keys(headers || {}).filter((k) => k.toLowerCase() === name);
  if (!hit.length) return null;
  const out = { ...headers };
  for (const k of hit) delete out[k];
  return out;
}

// Hardware. No site may look for or talk to what is plugged into this PC, see how long you have been away, list
// your speakers or your screens. Nothing here is ever asked for: there is no box to say yes in.
const LOCKED = new Set(['usb', 'hid', 'serial', 'bluetooth', 'midi', 'midiSysex', 'idle-detection', 'speaker-selection', 'window-management']);
// Chromium's own device pickers are answered "nothing" (Bluetooth's would otherwise pick the first device it finds:
// that one is per page, see pickNone).
function lockDevices(ses) {
  const none = (e, _details, cb) => {
    e.preventDefault();
    cb();
  };
  ses.on('select-usb-device', none);
  ses.on('select-hid-device', none);
  ses.on('select-serial-port', (e, _ports, _wc, cb) => {
    e.preventDefault();
    cb('');
  });
  ses.setDevicePermissionHandler(() => false);
  if (ses.setBluetoothPairingHandler) ses.setBluetoothPairingHandler((_d, cb) => cb({ confirmed: false }));
}
const pickNone = (wc) =>
  wc.on('select-bluetooth-device', (e, _devices, cb) => {
    e.preventDefault();
    cb('');
  });

// Fingerprint noise. Each run of Kani (and each private window) draws one number; a page's noise is made from it
// and the site in the tab, so the same site sees the same browser all session, a different one next time, and a
// tracker sitting inside two sites sees two. The page is only ever handed the mix, never the number itself.
const seeds = new WeakMap(); // session -> its number
const seedOf = (ses) => {
  let s = seeds.get(ses);
  if (!s) seeds.set(ses, (s = crypto.randomBytes(8).toString('hex')));
  return s;
};
// top: the tab's page, own: the frame asking (addresses, or origins where a frame has no address of its own).
// off(url): a page Shields leaves alone (main.js: sites you let through, sign-ins, checkouts, bot checks).
// 0 means no noise.
function key(ses, top, own, site, off) {
  let t;
  try {
    t = new URL(top);
  } catch {
    return 0;
  }
  if (!/^https?:$/.test(t.protocol) || local(t.hostname)) return 0; // Kani's own pages, files, a dev server
  if (/^https?:/i.test(own || '') && local(hostOfUrl(own))) return 0;
  if (off && (off(top, true) || (own && off(own, false)))) return 0;
  return crypto.createHash('sha256').update(seedOf(ses) + '|' + site(top)).digest().readUInt32LE(0) || 1;
}

module.exports = { local, upgrade, rewrite, watch, LOCKED, lockDevices, pickNone, key, httpOnly, thirdParty, without };
