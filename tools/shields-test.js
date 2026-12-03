// Shields check, no window ever shown: npx electron tools/shields-test.js
// Loads the real tab-preload.js, harden.js and shield.js (not main.js: its glue is a few lines each) in a temp
// profile and prints what a page sees. One public address is fetched (example.com); the rest is this PC.
const { app, BrowserWindow, session, ipcMain, nativeImage } = require('electron');
const path = require('path');
const os = require('os');
const http = require('http');
const crypto = require('crypto');
const root = path.join(__dirname, '..');
const harden = require(path.join(root, 'harden.js'));
const shield = require(path.join(root, 'shield.js'));
const { signIn, antiBot, payment, shopping } = require(path.join(root, 'url-rules.js'));

const P = 47180; // a page over http only; nothing listens on P + 1
app.setPath('userData', path.join(os.tmpdir(), 'kani-shields-test'));
app.commandLine.appendSwitch('host-resolver-rules', `MAP httponly.example:80 127.0.0.1:${P}, MAP httponly.example:443 127.0.0.1:${P + 1}`);

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);
const results = [];
const t0 = Date.now();
const check = (name, ok, more = '') => (results.push(ok), console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${more ? '  [' + more + ']' : ''}${process.argv.includes('--trace') ? '  @' + (Date.now() - t0) + 'ms' : ''}`));
const info = (name, more) => console.log(`info  ${name}  [${more}]`);
const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_r, no) => setTimeout(() => no(new Error('timeout: ' + what)), ms))]);

// what main.js answers a page with, here by hand: plain pages get 0
const plain = new Set();
const off = (url, top) => (top ? signIn(url) || shopping(url) : signIn(url) || antiBot(url) || payment(url));
ipcMain.on('page:early', (e) => (e.returnValue = false));
ipcMain.on('page:hide', (e) => (e.returnValue = plain.has(e.sender.id) ? '' : shield.HIDE));
ipcMain.on('page:hasAtrium', (e) => (e.returnValue = false));
ipcMain.on('page:prompt', (e) => (e.returnValue = null));
ipcMain.on('page:farble', (e) => {
  let k = 0;
  try {
    const f = e.senderFrame;
    if (process.argv.includes("--trace")) console.log("   farble asked by", f && JSON.stringify([f.url, f.origin, f.top && f.top.url, f === f.top]));
    const at = (x) => (x ? (/^https?:/.test(x.url) ? x.url : x.origin) : '');
    if (!plain.has(e.sender.id)) k = harden.key(e.sender.session, at(f && f.top) || e.sender.getURL(), at(f), shield.site, off);
  } catch (err) {
    console.log('farble ipc error', err);
  }
  e.returnValue = k;
});
app.on('web-contents-created', (_e, wc) => {
  harden.watch(wc);
  harden.pickNone(wc);
});

const PAGE = '<!doctype html><meta charset=utf-8><title>fp</title><body>fingerprint page</body>';
const FP = `(async () => {
  const c = document.createElement('canvas'); c.width = 240; c.height = 60;
  const x = c.getContext('2d');
  x.fillStyle = '#f60'; x.fillRect(100, 1, 62, 20);
  x.fillStyle = '#069'; x.font = '11pt Arial'; x.fillText('Cwm fjordbank glyphs vext quiz', 2, 15);
  x.fillStyle = 'rgba(102, 204, 0, 0.7)'; x.font = '18pt Arial'; x.fillText('Cwm fjordbank glyphs vext quiz', 4, 45);
  const url = c.toDataURL();
  const again = c.toDataURL();
  const px = Array.from(x.getImageData(0, 0, 240, 60).data);
  const px2 = Array.from(x.getImageData(0, 0, 240, 60).data);
  const blob = await new Promise((r) => c.toBlob(r));
  const blobUrl = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
  const one = Array.from(x.getImageData(110, 5, 1, 1).data);
  const oc = new OffscreenCanvas(240, 60); const ox = oc.getContext('2d'); ox.drawImage(c, 0, 0);
  const ob = await oc.convertToBlob();
  const offUrl = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(ob); });
  const ac = new OfflineAudioContext(1, 5000, 44100);
  const osc = ac.createOscillator(); osc.type = 'triangle'; osc.frequency.value = 1000;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -50; comp.knee.value = 40; comp.ratio.value = 12; comp.attack.value = 0; comp.release.value = 0.2;
  osc.connect(comp); comp.connect(ac.destination); osc.start(0);
  const buf = await ac.startRendering();
  const d = buf.getChannelData(0);
  let audio = 0; for (let i = 4500; i < 5000; i++) audio += Math.abs(d[i]);
  const all = Array.from(d);
  const cp = new Float32Array(5000); buf.copyFromChannel(cp, 0);
  const d2 = buf.getChannelData(0);
  const ac2 = new OfflineAudioContext(1, 5000, 44100);
  const o2 = ac2.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 1000; o2.connect(ac2.destination); o2.start(0);
  const b2 = await ac2.startRendering(); const c2 = new Float32Array(5000); b2.copyFromChannel(c2, 0); const g2 = b2.getChannelData(0);
  const f = document.createElement('iframe'); document.body.appendChild(f);
  const fw = f.contentWindow;
  const ad = document.createElement('ins'); ad.className = 'adsbygoogle'; ad.style.cssText = 'display:block;width:300px;height:250px'; document.body.appendChild(ad);
  const vid = document.createElement('div'); vid.setAttribute('data-testid', 'placementTracking'); vid.style.height = '40px'; vid.textContent = 'a video'; document.body.appendChild(vid);
  const promo = document.createElement('div'); promo.setAttribute('data-testid', 'placementTracking'); promo.innerHTML = '<div><article style="height:40px">a promoted post</article></div>'; document.body.appendChild(promo);
  return {
    adBox: ad.offsetHeight, vidBox: vid.offsetHeight, promoBox: promo.offsetHeight,
    href: location.href, secure: isSecureContext,
    url, again: again === url, px, pxSame: px.join() === px2.join(), blobSame: blobUrl === url, offUrl, one,
    audio, all, copySame: cp.every((v, i) => v === d[i]), againSame: Array.from(d2).every((v, i) => v === all[i]),
    copyFirst: c2.every((v, i) => v === g2[i]),
    silent: new AudioBuffer({ length: 2000, sampleRate: 44100 }).getChannelData(0).every((v) => v === 0),
    cores: navigator.hardwareConcurrency, mem: navigator.deviceMemory, battery: 'getBattery' in navigator, batteryType: typeof navigator.getBattery, manager: typeof BatteryManager,
    str: HTMLCanvasElement.prototype.toDataURL.toString(), strStr: Function.prototype.toString.toString(), strCall: Function.prototype.toString.call(CanvasRenderingContext2D.prototype.getImageData),
    getter: Object.getOwnPropertyDescriptor(Navigator.prototype, 'hardwareConcurrency').get.toString(),
    name: HTMLCanvasElement.prototype.toDataURL.name, len: CanvasRenderingContext2D.prototype.getImageData.length, proto: 'prototype' in HTMLCanvasElement.prototype.toDataURL,
    own: Object.getOwnPropertyNames(navigator).length,
    illegal: (() => { try { Navigator.prototype.hardwareConcurrency; return 'no throw'; } catch (e) { return e.constructor.name; } })(),
    plainFn: (function hello(a) { return a; }).toString(),
    frameUrl: fw.HTMLCanvasElement.prototype.toDataURL.call(c),
    frameStr: fw.Function.prototype.toString.call(HTMLCanvasElement.prototype.toDataURL),
    frameBattery: 'getBattery' in fw.navigator, frameCores: fw.navigator.hardwareConcurrency,
    frameIs: fw.HTMLCanvasElement.prototype.toDataURL instanceof fw.Function,
    viaDoc: (() => { const g = document.createElement('iframe'); document.body.appendChild(g); return g.contentDocument.defaultView.HTMLCanvasElement.prototype.toDataURL.call(c); })(),
    viaIndex: (() => { const g = document.createElement('iframe'); document.body.appendChild(g); return window[window.length - 1].HTMLCanvasElement.prototype.toDataURL.call(c); })(),
    nested: (() => { const g = fw.document.createElement('iframe'); fw.document.body.appendChild(g); return g.contentWindow.HTMLCanvasElement.prototype.toDataURL.call(c); })(),
    viaSrc: await new Promise((r) => { const g = document.createElement('iframe'); g.onload = () => r(g.contentWindow.HTMLCanvasElement.prototype.toDataURL.call(c)); g.src = '/frame'; document.body.appendChild(g); }),
    reused: await new Promise((r) => { const g = document.createElement('iframe'); document.body.appendChild(g); g.contentWindow.name; g.onload = () => r(g.contentWindow.HTMLCanvasElement.prototype.toDataURL.call(c)); g.src = '/frame2'; }),
  };
})()`;

async function fingerprint(ses, { isPlain = false, url = 'https://fp.example/' } = {}) {
  const w = new BrowserWindow({ show: false, webPreferences: { session: ses, preload: path.join(root, 'tab-preload.js'), nodeIntegrationInSubFrames: true, sandbox: true, contextIsolation: true, nodeIntegration: false } });
  if (isPlain) plain.add(w.webContents.id);
  await w.loadURL(url);
  // the window is kept: destroying it makes this session's next made-up https page fail to load (Electron 45)
  return withTimeout(w.webContents.executeJavaScript(FP, true), 20000, 'fingerprint');
}
const pixelsOf = (dataUrl) => nativeImage.createFromDataURL(dataUrl).toBitmap();
const diff = (a, b) => {
  let n = 0;
  let max = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) (n++, (max = Math.max(max, Math.abs(a[i] - b[i]))));
  return { n, max };
};

// Goes to an address and waits until a page has arrived, then a moment for its title. Not loadURL's own promise:
// with no blocking engine in this test shield.js holds a page's icon request (for HOLD_MS), and that promise waits on it.
function visit(wc, url, want, ms = 25000) {
  return new Promise((done) => {
    const end = (ok) => (clearTimeout(timer), wc.off('did-navigate', seen), setTimeout(() => done(ok), 400));
    const seen = (_e, to) => want(to) && end(true);
    const timer = setTimeout(() => end(false), ms);
    wc.on('did-navigate', seen);
    wc.loadURL(url).catch(() => {});
  });
}

app.whenReady().then(async () => {
  let served = 0;
  const server = http.createServer((req, res) => (served++, res.setHeader('content-type', 'text/html'), res.end(`<!doctype html><title>plain ${req.headers.host}</title>http only`)));
  await new Promise((r) => server.listen(P, '127.0.0.1', r));
  try {
    // ---- 1. fingerprint noise
    const page = (ses) => ses.protocol.handle('https', () => new Response(PAGE, { headers: { 'content-type': 'text/html' } }));
    const sesA = session.fromPartition('fp-a');
    const sesB = session.fromPartition('fp-b');
    page(sesA);
    page(sesB);
    const a1 = await fingerprint(sesA);
    const a2 = await fingerprint(sesA);
    const b1 = await fingerprint(sesB);
    const p1 = await fingerprint(sesA, { isPlain: true });
    const other = await fingerprint(sesA, { url: 'https://other-site.example/' });
    info('page', `${a1.href} secure=${a1.secure}`);
    info('canvas hashes', `session A ${sha(a1.url)} / A again ${sha(a2.url)} / session B ${sha(b1.url)} / A other site ${sha(other.url)} / shields off ${sha(p1.url)}`);
    check('canvas toDataURL: same within a session (two page loads)', a1.url === a2.url && a1.again);
    check('canvas toDataURL: differs between two sessions', a1.url !== b1.url);
    check('canvas toDataURL: differs from the real one', a1.url !== p1.url && b1.url !== p1.url);
    check('canvas toDataURL: differs between two sites in one session', a1.url !== other.url);
    const dUrl = diff(pixelsOf(a1.url), pixelsOf(p1.url));
    check('canvas toDataURL: looks the same (a few pixels, off by 1)', dUrl.n > 0 && dUrl.n <= 24 && dUrl.max === 1, `${dUrl.n} of ${240 * 60 * 4} values differ, largest difference ${dUrl.max}`);
    const dPx = diff(a1.px, p1.px);
    check('getImageData: noise, a few pixels off by 1, same on a second read', dPx.n > 0 && dPx.n <= 24 && dPx.max === 1 && a1.pxSame && a1.px.join() === a2.px.join() && a1.px.join() !== b1.px.join(), `${dPx.n} values differ, largest ${dPx.max}`);
    check('toBlob and OffscreenCanvas.convertToBlob carry the same noise', a1.blobSame && a1.offUrl !== p1.offUrl && a1.offUrl === a2.offUrl);
    check('a 1x1 read (colour picking) is exact', a1.one.join() === p1.one.join(), a1.one.join());
    info('audio sums', `A ${a1.audio} / A again ${a2.audio} / B ${b1.audio} / shields off ${p1.audio}`);
    const dAu = a1.all.reduce((m, v, i) => Math.max(m, Math.abs(v - p1.all[i])), 0);
    const nAu = a1.all.filter((v, i) => v !== p1.all[i]).length;
    check('audio: same within a session, differs across sessions and from the real one', a1.audio === a2.audio && a1.audio !== b1.audio && a1.audio !== p1.audio);
    check('audio: tiny, copyFromChannel agrees, silence stays silent', dAu > 0 && dAu < 3e-7 && a1.copySame && a1.againSame && a1.copyFirst && a1.silent, `${nAu} of 5000 samples moved, largest ${dAu.toExponential(2)}`);
    check('hardwareConcurrency is 4 or 8', a1.cores === 4 || a1.cores === 8, `page sees ${a1.cores}, real ${p1.cores} (os says ${os.cpus().length})`);
    check('deviceMemory is 8', a1.mem === 8, `real ${p1.mem}`);
    check('navigator.getBattery is gone (and there with shields off)', a1.battery === false && a1.batteryType === 'undefined' && a1.manager === 'undefined' && p1.battery === true, `on: ${a1.batteryType}, off: ${p1.batteryType}`);
    check('stand-ins print as built-ins', a1.str === p1.str && a1.strStr === p1.strStr && a1.strCall === p1.strCall && a1.getter === p1.getter && a1.name === 'toDataURL' && a1.len === p1.len && a1.proto === false && a1.own === p1.own && a1.illegal === p1.illegal && a1.plainFn === p1.plainFn, a1.str);
    check('an empty frame the page makes has the noise too, and its functions print as built-ins', a1.frameUrl === a1.url && a1.viaDoc === a1.url && a1.nested === a1.url && a1.frameBattery === false && a1.frameCores === a1.cores && a1.frameIs && a1.frameStr === p1.frameStr, `contentWindow ${a1.frameUrl === a1.url ? 'noised' : 'REAL'}, contentDocument ${a1.viaDoc === a1.url ? 'noised' : 'REAL'}, frame in a frame ${a1.nested === a1.url ? 'noised' : 'REAL'}, battery ${a1.frameBattery}, cores ${a1.frameCores}`);
    check('a frame with its own page, and an empty one that then loads a page: noise once, not undone', a1.viaSrc === a1.url && a1.reused === a1.url, `${a1.viaSrc === a1.url ? 'ok' : a1.viaSrc === p1.url ? 'REAL' : 'other noise'} / ${a1.reused === a1.url ? 'ok' : a1.reused === p1.url ? 'REAL (noise applied twice)' : 'other noise'}`);
    info('known gap: an empty frame reached as window[n] the instant it is made', a1.viaIndex === a1.url ? 'noised' : a1.viaIndex === p1.url ? 'real fingerprint' : 'other');
    const K = (top, own) => harden.key(sesA, top, own || top, shield.site, off);
    check('no noise on this PC or Kani\'s own pages', [K('http://localhost:4173/'), K('http://127.0.0.1:8080/x'), K('http://[::1]:3000/'), K('http://app.localhost/'), K('http://192.168.1.20/'), K('kani://look'), K('file:///C:/x.html'), K('chrome-extension://abc/popup.html'), K('about:blank')].every((k) => k === 0));
    check('no noise on sign-ins, or in bot-check and payment frames', K('https://x.com/i/flow/login') === 0 && K('https://news.example/', 'https://challenges.cloudflare.com/turnstile') === 0 && K('https://news.example/', 'https://js.stripe.com/v3') === 0 && K('https://www.linkedin.com/feed/', 'https://li.protechts.net/index.html') === 0 && K('https://news.example/') !== 0);
    check('one key per site per session', K('https://www.example.com/a') === K('https://example.com/b') && K('https://example.com/') !== K('https://example.org/') && K('https://example.com/') !== harden.key(sesB, 'https://example.com/', '', shield.site, off));

    // ---- 1b. ad boxes, and cookies for other companies (the rule; main.js takes the headers off)
    check('ad boxes are closed up from the start, a plain box and a video wrapper stay (and all stay with Shields off)', a1.adBox === 0 && a1.promoBox === 0 && a1.vidBox === 40 && p1.adBox === 250 && p1.promoBox === 40, `on: ad ${a1.adBox}px, promoted post ${a1.promoBox}px, video ${a1.vidBox}px; off: ad ${p1.adBox}px, promoted post ${p1.promoBox}px`);
    const C = (type, url, from, top = 'https://news.example/story') => harden.thirdParty(type, url, from, top, shield.site, off);
    const strips = [C('image', 'https://tracker.example.net/p.gif', 'https://news.example'), C('xhr', 'https://ads.example.org/bid', 'https://www.news.example/story'), C('script', 'https://cdn.other.co.uk/a.js', 'https://news.example'), C('ping', 'https://t.example.io/b', 'https://news.example'), C('media', 'https://v.example.tv/a.mp4', 'https://news.example'), C('font', 'https://fonts.example.dev/a.woff2', 'https://news.example')];
    const keeps = {
      'the page itself': C('mainFrame', 'https://tracker.example.net/', 'https://news.example'),
      'a frame': C('subFrame', 'https://tracker.example.net/f', 'https://news.example'),
      'its own site': C('xhr', 'https://api.news.example/x', 'https://news.example'),
      'a frame asking its own site': C('xhr', 'https://player.example.tv/api', 'https://player.example.tv'),
      'one family': C('xhr', 'https://www.google.com/x', 'https://www.youtube.com', 'https://www.youtube.com/') || C('image', 'https://pbs.twimg.com/a.jpg', 'https://x.com', 'https://x.com/home') || C('image', 'https://www.google.de/a', 'https://www.google.com', 'https://www.google.com/'),
      'sign-in hosts': C('xhr', 'https://accounts.google.com/x', 'https://news.example') || C('xhr', 'https://login.microsoftonline.com/x', 'https://news.example') || C('xhr', 'https://appleid.apple.com/x', 'https://news.example') || C('xhr', 'https://api.github.com/user', 'https://news.example') || C('xhr', 'https://api.stripe.com/v1', 'https://news.example') || C('xhr', 'https://dev-1.us.auth0.com/token', 'https://news.example') || C('xhr', 'https://clerk.news-app.dev/v1/client', 'https://news.example') || C('xhr', 'https://abcd.supabase.co/auth/v1/user', 'https://news.example'),
      'a sign-in page': C('image', 'https://tracker.example.net/p.gif', 'https://x.com', 'https://x.com/i/flow/login'),
      'a bot check': C('xhr', 'https://challenges.cloudflare.com/x', 'https://news.example'),
      'this PC': C('xhr', 'http://127.0.0.1:8000/api', 'http://localhost:3000', 'http://localhost:3000/') || C('xhr', 'http://nas/api', 'https://news.example'),
      'an extension asking': C('xhr', 'https://tracker.example.net/x', 'chrome-extension://abcdefgh'),
      'nobody known asking': C('xhr', 'https://tracker.example.net/x', ''),
    };
    const kept = Object.keys(keeps).filter((k) => keeps[k]);
    check('cookies: what a page asks of another company goes without (script, image, fetch, ping, media, font)', strips.every(Boolean), strips.map((x) => (x ? 'off' : 'KEPT')).join(' '));
    check('cookies: kept for pages, frames, a site itself, one family, sign-ins, bot checks, this PC', kept.length === 0, kept.length ? 'TAKEN OFF: ' + kept.join(', ') : Object.keys(keeps).join(', '));
    const H = harden.without({ Cookie: 'a=1', 'User-Agent': 'x' }, 'cookie');
    const H2 = harden.without({ 'set-cookie': ['a=1', 'b=2'], 'Set-Cookie': ['c=3'], etag: ['1'] }, 'set-cookie');
    check('cookies: only that header comes off', !!H && !('Cookie' in H) && H['User-Agent'] === 'x' && !!H2 && Object.keys(H2).join() === 'etag' && harden.without({ etag: ['1'] }, 'set-cookie') === null);

    // ---- 2. https upgrades
    const R = (url, method = 'GET') => harden.rewrite({ url, method, id: Math.random(), webContents: { id: 9999 } }, true, null);
    const stays = ['http://localhost:4173/', 'http://127.0.0.1:4173/', 'http://[::1]/', 'http://printer.local/', 'http://10.0.0.5/', 'http://192.168.1.1/admin', 'http://172.16.0.9/', 'http://172.31.255.1/', 'http://nas/', 'http://example.com:8080/', 'https://example.com/', 'http://93.184.216.34/'];
    check('rule: http://example.com -> https://example.com', R('http://example.com/') === 'https://example.com/' && R('http://172.32.0.1.example.com/a?b=1') === 'https://172.32.0.1.example.com/a?b=1', R('http://example.com/'));
    check('rule: localhost, LAN, .local, other ports and form posts stay', stays.every((u) => R(u) === null) && R('http://example.com/', 'POST') === null, stays.filter((u) => R(u) !== null).join(' '));
    check('rule: off when Shields is off', harden.rewrite({ url: 'http://example.com/', method: 'GET', id: 1, webContents: { id: 9999 } }, false, null) === null);

    // ---- 2b. whose request it is (shield.js topOf, ownSite)
    // On a site with a service worker (X, YouTube) a page's requests leave through the worker and Electron names no
    // tab for them; they say only where they come from. Before 12-03 none of them counted as the site's own.
    const call = (url, referrer, more = {}) => shield.ownSite({ resourceType: 'xhr', url, referrer, ...more });
    check("own site: a call through the site's service worker (no tab named) is its own, another company's is not",
      call('https://x.com/i/api/1.1/graphql/viewer_context.json', 'https://x.com/home') && call('https://api.x.com/live', 'https://x.com/sw.js') &&
      !call('https://ads.example/pixel', 'https://x.com/home') && !call('https://x.com/a', '') && !call('https://x.com/a', 'chrome-extension://abc/'));
    // a tab that was on one site and is now on another, whose own request was never seen (the worker answered it)
    shield.topOf({ resourceType: 'mainFrame', webContentsId: 77001, url: 'https://www.youtube.com/' });
    const stale = call('https://api.x.com/1', '', { webContentsId: 77001 });
    shield.reset(77001, 'https://x.com/home');
    const fresh = call('https://api.x.com/1', '', { webContentsId: 77001 }) && !call('https://www.youtube.com/x', '', { webContentsId: 77001 });
    shield.gone(77001);
    check('own site: a tab is judged by the page that arrived in it, and forgotten when it closes', !stale && fresh && shield.topOf({ resourceType: 'xhr', webContentsId: 77001, url: 'https://x.com/a' }) === '');

    // Electron keeps one onBeforeRequest per session: the last
    const sesX = session.fromPartition('one-listener');
    const fired = [];
    sesX.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'], types: ['mainFrame'] }, (_d, cb) => (fired.push('first'), cb({})));
    sesX.webRequest.onBeforeRequest({ urls: ['<all_urls>'] }, (_d, cb) => (fired.push('second'), cb({})));
    const wx = new BrowserWindow({ show: false, webPreferences: { session: sesX, sandbox: true } });
    await wx.loadURL(`http://127.0.0.1:${P}/`);
    info('two onBeforeRequest listeners on one session, a page load ran', [...new Set(fired)].join(', ') + ' (so the old tracker stripping in setupSes never ran)');

    const sesN = session.fromPartition('net');
    shield.first((d) => harden.rewrite(d, true, null));
    shield.also(sesN); // the real listener, as a private window gets it
    const w = new BrowserWindow({ show: false, webPreferences: { session: sesN, sandbox: true } });
    const wc = w.webContents;
    const fails = [];
    wc.on('did-fail-load', (_e, code, desc, url, isMain) => isMain && fails.push(`${code} ${desc} ${url}`));
    if (process.argv.includes('--trace')) for (const ev of ['did-start-navigation', 'did-redirect-navigation', 'did-navigate', 'did-fail-load', 'did-fail-provisional-load', 'did-finish-load']) wc.on(ev, (e, a, b, c) => console.log('   nav', ev, typeof a === 'object' ? e.url : [a, b, c].join(' ')));
    await visit(wc, `http://localhost:${P}/`, (u) => /localhost/.test(u));
    check('live: http://localhost stays http', wc.getURL() === `http://localhost:${P}/`, wc.getURL());
    // The lists never arrive in this test (as on a new profile with no network): what a page asks for is held, and
    // must be let go after HOLD_MS. Before 12-01 this fetch never came back.
    const timed = () => withTimeout(wc.executeJavaScript(`(async () => { const t = performance.now(); const r = await fetch('/held?' + Math.random()); await r.text(); return Math.round(performance.now() - t); })()`, true), shield.HOLD_MS + 6000, 'held request').catch((err) => String(err.message || err));
    const held1 = await timed();
    const held2 = await timed();
    check('a request held while the lists load is let go, and nothing is held after that', typeof held1 === 'number' && held1 < shield.HOLD_MS + 3000 && typeof held2 === 'number' && held2 < 1500, `first ${held1} ms (HOLD_MS ${shield.HOLD_MS}), next ${held2} ms`);
    if (await visit(wc, 'http://example.com/', (u) => /example\.com/.test(u))) check('live: http://example.com is loaded as https://example.com', wc.getURL() === 'https://example.com/', wc.getURL());
    else info('live: example.com not reachable from here, skipped', fails.join(' | '));
    fails.length = 0;
    const before = served;
    const back = await visit(wc, 'http://httponly.example/', (u) => u === 'http://httponly.example/');
    const title = wc.getTitle();
    const hist = wc.navigationHistory.getAllEntries().map((e) => e.url);
    check('live: a site with no https falls back to http', back && /plain httponly.example/.test(title) && served === before + 1 && harden.httpOnly.has('httponly.example'), `failed first: ${fails.join(' | ')}; then ${wc.getURL()} "${title}"; served ${served - before}, remembered ${[...harden.httpOnly].join()}`);
    check('live: the failed https page is not left in Back', !hist.some((u) => /^https:\/\/httponly.example/.test(u)), hist.join(' > '));
    fails.length = 0;
    await visit(wc, 'http://httponly.example/again', (u) => /again/.test(u));
    check('live: second visit goes straight to http, no loop', wc.getURL() === 'http://httponly.example/again' && fails.length === 0 && served === before + 2, `server answered ${served - before} times`);

    // ---- 3. hardware
    const sesP = session.fromPartition('perm');
    page(sesP);
    const asked = [];
    // as main.js: the locked ones are refused first; here everything else is allowed, so only the lock says no
    sesP.setPermissionRequestHandler((_wc, p, cb) => (asked.push(p), cb(!harden.LOCKED.has(p))));
    sesP.setPermissionCheckHandler((_wc, p) => (asked.push(p), !harden.LOCKED.has(p)));
    harden.lockDevices(sesP);
    const wp = new BrowserWindow({ show: false, webPreferences: { session: sesP, sandbox: true } });
    await wp.loadURL('https://fp.example/');
    const hw = await withTimeout(wp.webContents.executeJavaScript(`(async () => {
      const t = (name, fn) => Promise.race([Promise.resolve().then(fn).then((v) => name + ': ' + v, (e) => name + ': refused ' + e.name), new Promise((r) => setTimeout(() => r(name + ': no answer'), 8000))]);
      return Promise.all([
        t('midi', () => navigator.requestMIDIAccess().then(() => 'GRANTED')),
        t('midiSysex', () => navigator.requestMIDIAccess({ sysex: true }).then(() => 'GRANTED')),
        t('usb', () => navigator.usb.requestDevice({ filters: [] }).then((d) => 'GRANTED ' + d.productName)),
        t('usb known', () => navigator.usb.getDevices().then((d) => d.length + ' devices')),
        t('hid', () => navigator.hid.requestDevice({ filters: [] }).then((d) => d.length ? 'GRANTED' : '0 devices')),
        t('serial', () => navigator.serial.requestPort().then(() => 'GRANTED')),
        t('bluetooth', () => navigator.bluetooth.requestDevice({ acceptAllDevices: true }).then((d) => 'GRANTED ' + d.name)),
        t('idle-detection', () => IdleDetector.requestPermission()),
        t('window-management', () => window.getScreenDetails().then(() => 'GRANTED')),
        t('speaker-selection', () => navigator.mediaDevices.selectAudioOutput().then(() => 'GRANTED')),
      ]);
    })()`, true), 30000, 'hardware');
    const set = [...harden.LOCKED];
    check('locked list is the nine asked for', ['usb', 'hid', 'serial', 'bluetooth', 'midi', 'midiSysex', 'idle-detection', 'speaker-selection', 'window-management'].every((p) => set.includes(p)) && set.length === 9);
    check('a page gets no hardware', hw.every((l) => !/GRANTED|granted/.test(l)), hw.join('; '));
    info('permissions Chromium asked about', [...new Set(asked)].join(', '));
  } catch (err) {
    check('test ran to the end', false, String((err && err.stack) || err));
  }
  server.close();
  console.log(`\n${results.filter(Boolean).length} passed, ${results.filter((r) => !r).length} failed`);
  app.exit(results.every(Boolean) ? 0 : 1);
});
