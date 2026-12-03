// npx electron tools/tint-cpu.js --lib=sitelook.js [--runs=7] [--top=1]
// A fixed local page (no network, no window). CPU the page's main thread spends (sampling profiler, 100us) while
// Tint: sorts the whole page (first), sorts 500 new rows arriving 25 a frame (rows), and looks again at 200 cards
// whose class changes every frame for 30 frames (flips). sig: a hash of every mark Tint left, to compare two libs.
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const arg = (k, d) => {
  const a = process.argv.find((x) => x.startsWith('--' + k + '='));
  return a ? a.slice(k.length + 3) : d;
};
const sitelook = require(path.resolve(arg('lib')));
const pal = sitelook.palette({ a: '5b2bd9', b: 'f2eefc', c: 'f2eefc' }, false, 'clear');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});
ipcMain.on('page:early', (e) => (e.returnValue = false));
ipcMain.on('page:hasAtrium', (e) => (e.returnValue = false));

const page = `<!doctype html><html><head><style>
body{margin:0;font:14px sans-serif;background:#fff;color:#111}
header{position:sticky;top:0;height:56px;background:#fff;border-bottom:1px solid #ddd;backdrop-filter:blur(8px)}
nav{position:fixed;left:0;top:56px;width:220px;bottom:0;background:#f6f6f6}
main{margin-left:220px}
.card{margin:8px;padding:10px;border:1px solid #e3e3e3;border-radius:8px;background:#fafafa}
.card:nth-child(3n){background:#fff}.card:nth-child(7n){background:linear-gradient(#fff,#eee)}
.card:nth-child(5n)::before{content:'';display:block;height:2px;background:linear-gradient(90deg,#f00,#00f)}
.meta{color:#666;font-size:12px}.tag{display:inline-block;padding:2px 6px;border-radius:9px;background:#e8f0ff;color:#1a56db}
a{color:#06c}.btn{background:#111;color:#fff;border:0;border-radius:6px;padding:4px 10px}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#2ecc71}
.x1 .btn{background:#fff;color:#111}.x2{background:oklch(0.3 0.1 250)}
</style></head><body><header><b>Site</b> <a href="#">Home</a> <a href="#">About</a></header><nav id="nav"></nav><main id="main"></main>
<script>
const row = (i) => '<div class="card"><h3><a href="#">Row ' + i + ' title words</a></h3><p>Some <b>bold</b> text and <i>more</i> with <span class="tag">tag</span> <span class="dot"></span></p><div class="meta"><span>by someone</span> · <time>2h</time> · <a href="#">12 replies</a></div><div><button class="btn">Like</button> <button class="btn">Share</button></div></div>';
let h = ''; for (let i = 0; i < 500; i++) h += row(i);
document.getElementById('main').innerHTML = h;
let n = ''; for (let i = 0; i < 60; i++) n += '<div><a href="#">Menu ' + i + '</a></div>';
document.getElementById('nav').innerHTML = n;
window.__row = row;
</script></body></html>`;
let BASE = '';

const DRAINED = "new Promise((res) => { const t0 = performance.now(); const t = setInterval(() => { const k = window.__kaniTint; if ((k && !k.far.size && !k.queue.size && !k.busy && !k.wait.size) || performance.now() - t0 > 9000) (clearInterval(t), res(!!k && !k.far.size)); }, 5); })";
const ROWS = "new Promise((res) => { let i = 0; const f = () => { let h = ''; for (let j = 0; j < 25; j++) h += __row('n' + i + '-' + j); document.getElementById('main').insertAdjacentHTML('beforeend', h); if (++i < 20) requestAnimationFrame(f); else res(true); }; f(); })";
const FLIPS = "new Promise((res) => { const cs = [...document.querySelectorAll('.card')].slice(0, 200); let i = 0; const f = () => { for (const c of cs) c.classList.toggle('x' + (i % 3)); if (++i < 30) requestAnimationFrame(f); else res(true); }; f(); })";
const SIG = "(() => { let s = 0; for (const el of document.querySelectorAll('*')) for (const a of ['data-kg','data-ki','data-kb','data-kx','data-kl','data-ksv','class']) { const v = el.getAttribute(a); if (v != null) for (const ch of a + '=' + v) s = (s * 31 + ch.charCodeAt(0)) | 0; else s = (s * 7 + 1) | 0; } const k = window.__kaniTint; return s + '/' + [...k.kinds].sort().join(',').length + '/' + k.pins.size + '/' + (k.style.textContent || '').length + (k.err ? ' ERR ' + k.err : ''); })()";

async function run() {
  const win = new BrowserWindow({ show: false, width: 1280, height: 860, webPreferences: { offscreen: true, partition: 'tintprof', sandbox: true, contextIsolation: true, backgroundThrottling: false } });
  const wc = win.webContents;
  wc.setFrameRate(60);
  wc.on('paint', () => {});
  await wc.loadURL(BASE);
  await sleep(400);
  wc.debugger.attach('1.3');
  await wc.debugger.sendCommand('Profiler.enable');
  await wc.debugger.sendCommand('Profiler.setSamplingInterval', { interval: 100 });
  const tops = new Map();
  // busy: everything but idle; js: busy without (program), which is the engine's own work between scripts
  const phase = async (fn) => {
    await wc.debugger.sendCommand('Profiler.start');
    await fn();
    const ok = await wc.executeJavaScript(DRAINED);
    const { profile } = await wc.debugger.sendCommand('Profiler.stop');
    const byId = new Map(profile.nodes.map((n) => [n.id, n]));
    let busy = 0;
    let js = 0;
    profile.samples.forEach((id, i) => {
      const f = byId.get(id).callFrame;
      const ms = profile.timeDeltas[i] / 1000;
      if (f.functionName === '(idle)') return;
      busy += ms;
      if (f.functionName === '(program)') return;
      js += ms;
      const k = (f.functionName || '(anon)') + ':' + (f.lineNumber + 1);
      tops.set(k, (tops.get(k) || 0) + ms);
    });
    return ok ? { busy, js } : { busy: NaN, js: NaN };
  };
  const first = await phase(() => sitelook.apply(wc, 'tint', pal));
  const sig1 = await wc.executeJavaScript(SIG);
  const rows = await phase(() => wc.executeJavaScript(ROWS));
  const flips = await phase(() => wc.executeJavaScript(FLIPS));
  await sleep(600); // settle()'s second looks
  await wc.executeJavaScript(DRAINED);
  const sig = sig1 + ' | ' + (await wc.executeJavaScript(SIG));
  const els = await wc.executeJavaScript("document.getElementsByTagName('*').length");
  win.destroy();
  return { els, first, rows, flips, sig, tops };
}

app.whenReady().then(async () => {
  const srv = require('http').createServer((q, r) => (r.setHeader('content-type', 'text/html; charset=utf-8'), r.end(page)));
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  BASE = 'http://127.0.0.1:' + srv.address().port + '/';
  await run();
  const rs = [];
  for (let i = 0; i < +arg('runs', 7); i++) rs.push(await run());
  const med = (f) => rs.map(f).sort((a, b) => a - b)[rs.length >> 1].toFixed(1);
  console.log(`els ${rs[0].els}  sig ${[...new Set(rs.map((r) => r.sig))].join('  !!  ')}`);
  for (const k of ['first', 'rows', 'flips']) console.log(`${k.padEnd(6)} js ${med((r) => r[k].js).padStart(7)} ms   busy ${med((r) => r[k].busy).padStart(7)} ms   (median of ${rs.length})`);
  console.log(`total  js ${med((r) => r.first.js + r.rows.js + r.flips.js).padStart(7)} ms   busy ${med((r) => r.first.busy + r.rows.busy + r.flips.busy).padStart(7)} ms`);
  if (arg('top')) {
    const all = new Map();
    for (const r of rs) for (const [k, v] of r.tops) all.set(k, (all.get(k) || 0) + v / rs.length);
    console.log([...all].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([k, v]) => '  ' + v.toFixed(1).padStart(6) + '  ' + k).join('\n'));
  }
  app.exit(0);
});
