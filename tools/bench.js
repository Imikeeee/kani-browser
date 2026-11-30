#!/usr/bin/env node
// Kani benchmark: real numbers from real runs, printed as one JSON summary.
//
//   node tools/bench.js [--runs=5] [--exe=dist\...\Kani.exe] [--sites=https://a.com,https://b.com] [--no-sites]
//
// Each run starts a fresh Kani process with --shot --hidden=1 --do=bench (no window is ever shown, nothing takes
// focus) on its own profile (kani-shot-profile-bench in temp). main.js prints BENCH lines; this script reads them.
//
// What is measured, and what it means:
// - startup: ms from the process starting (process.uptime in main) to the window's ready-to-show, and to the UI
//   saying it is ready. Also the wall-clock ms from spawn to ready-to-show as this script saw it. The first run is a
//   warm-up (the ad lists download into the profile, the disk cache fills) and is left out; the rest are "process
//   cold, disk warm", which is what a person reopening the browser gets. Median, min and max are given.
// - memory: working set and private bytes of every Kani process together (app.getAppMetrics), with one small page
//   (example.com) open, after 10 s of doing nothing. Median of the timed runs.
// - trackers: from example.com the page fetches a fixed list of well-known ad and tracker addresses. The same list is
//   fetched once with the shield off for that site (--level=0) as a control: an address that fails there too is a
//   network problem, not a block, and is left out. Rate = blocked / reachable.
// - sites: real ad-heavy pages; the share of all their requests the shield stopped. That is a share of requests, not
//   "percent of ads blocked", and it changes with whatever ads the site serves that minute.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const opt = (name, dflt) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : dflt;
};
const RUNS = Math.max(1, +opt('runs', 5));
const EXE = opt('exe', null); // a built Kani.exe; by default the dev app (electron .)
const SMALL = 'https://example.com/';
const SITES = process.argv.includes('--no-sites') ? [] : opt('sites', 'https://www.cnn.com/,https://www.dailymail.co.uk/home/index.html').split(',').filter(Boolean);

const TRACKERS = [
  'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
  'https://securepubads.g.doubleclick.net/tag/js/gpt.js',
  'https://www.googletagservices.com/tag/js/gpt.js',
  'https://www.google-analytics.com/analytics.js',
  'https://www.googletagmanager.com/gtag/js?id=G-BENCH000',
  'https://connect.facebook.net/en_US/fbevents.js',
  'https://static.ads-twitter.com/uwt.js',
  'https://bat.bing.com/bat.js',
  'https://snap.licdn.com/li.lms-analytics/insight.min.js',
  'https://px.ads.linkedin.com/collect/?pid=0',
  'https://s.pinimg.com/ct/core.js',
  'https://analytics.tiktok.com/i18n/pixel/events.js',
  'https://static.hotjar.com/c/hotjar-1.js?sv=6',
  'https://cdn.mxpnl.com/libs/mixpanel-2-latest.min.js',
  'https://cdn.segment.com/analytics.js/v1/bench/analytics.min.js',
  'https://sb.scorecardresearch.com/beacon.js',
  'https://cdn.taboola.com/libtrc/loader.js',
  'https://widgets.outbrain.com/outbrain.js',
  'https://c.amazon-adsystem.com/aax2/apstag.js',
  'https://ib.adnxs.com/ut/v3/prebid',
  'https://static.criteo.net/js/ld/publishertag.js',
  'https://secure.quantserve.com/quant.js',
  'https://mc.yandex.ru/metrika/tag.js',
  'https://hm.baidu.com/hm.js',
  'https://cdn.krxd.net/controltag/bench.js',
  'https://tags.crwdcntrl.net/c/0/cc.js',
  'https://script.crazyegg.com/pages/scripts/0000/0000.js',
  'https://cdn.heapanalytics.com/js/heap-0.js',
  'https://ads.pubmatic.com/AdServer/js/pwt/0/0/pwt.js',
  'https://fastlane.rubiconproject.com/a/api/fastlane.json',
];

// Runs inside example.com: fetches each address (no-cors, 8 s each) and reports which ones loaded.
const probeJs = `(async () => {
  const list = ${JSON.stringify(TRACKERS)};
  const one = async (u) => {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 8000);
    try { await fetch(u, { mode: 'no-cors', cache: 'no-store', signal: c.signal }); return [u, 'loaded']; }
    catch (e) { return [u, c.signal.aborted ? 'timeout' : 'failed']; }
    finally { clearTimeout(t); }
  };
  return Object.fromEntries(await Promise.all(list.map(one)));
})()`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kani-bench-'));
const probeFile = path.join(tmp, 'probe.js');
fs.writeFileSync(probeFile, probeJs);

function cmd() {
  if (EXE) return { file: EXE, pre: [] };
  return { file: require(path.join(ROOT, 'node_modules', 'electron')), pre: ['.'] };
}

// One Kani run. Resolves with every BENCH value it printed, plus the wall-clock time to ready-to-show.
function run(extra, label) {
  return new Promise((resolve) => {
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE; // set inside some tools (T3, VS Code); Kani would start as plain Node
    const { file, pre } = cmd();
    const args = [...pre, `--shot=${path.join(tmp, 'shot.png')}`, '--hidden=1', '--do=bench', '--profile=bench', '--wait=600000', ...extra];
    const t0 = process.hrtime.bigint();
    const p = spawn(file, args, { cwd: ROOT, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const out = { label };
    let buf = '';
    const kill = setTimeout(() => ((out.error = 'timed out after 120 s'), p.kill()), 120000);
    const take = (chunk) => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        const m = /^BENCH (\S+) (.*)$/.exec(line);
        if (!m) continue;
        if (m[1] === 'result') {
          try { out.result = JSON.parse(m[2]); } catch { out.error = 'bad result line'; }
        } else {
          out[m[1]] = +m[2];
          if (m[1] === 'ready-to-show') out.wallReadyMs = Number((process.hrtime.bigint() - t0) / 1000000n);
        }
      }
    };
    p.stdout.on('data', take);
    p.stderr.on('data', (d) => (out.stderr = ((out.stderr || '') + d).slice(-2000)));
    p.on('exit', (code) => {
      clearTimeout(kill);
      if (!out.result && !out.error) out.error = 'exited ' + code + ' without a result';
      resolve(out);
    });
  });
}

const median = (a) => {
  const s = a.filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
  if (!s.length) return null;
  return s.length % 2 ? s[(s.length - 1) / 2] : Math.round((s[s.length / 2 - 1] + s[s.length / 2]) / 2);
};
const spread = (a) => {
  const s = a.filter((x) => Number.isFinite(x));
  return s.length ? { median: median(s), min: Math.min(...s), max: Math.max(...s), runs: s.length } : null;
};
const say = (s) => process.stderr.write(s + '\n');

(async () => {
  const fail = [];
  say(`Kani bench: ${EXE || 'dev app (electron .)'}, ${RUNS} timed runs + 1 warm-up`);

  say('warm-up run…');
  const warm = await run([`--open=${SMALL}`, '--at=6000', '--idle=1000'], 'warm-up');
  if (warm.error) fail.push(warm);

  const timed = [];
  for (let i = 1; i <= RUNS; i++) {
    say(`timed run ${i}/${RUNS}…`);
    const r = await run([`--open=${SMALL}`, '--at=6000', '--idle=10000'], 'timed ' + i);
    (r.error ? fail : timed).push(r);
  }

  say('tracker list, shield off (control)…');
  const control = await run([`--open=${SMALL}`, '--level=0', '--at=6000', '--idle=500', `--jsfile=${probeFile}`], 'trackers control');
  say('tracker list, shield on…');
  const shielded = await run([`--open=${SMALL}`, '--at=6000', '--idle=500', `--jsfile=${probeFile}`], 'trackers shield');
  let trackers = null;
  const cp = control.result && control.result.probe;
  const sp = shielded.result && shielded.result.probe;
  if (cp && sp && !cp.error && !sp.error) {
    const reachable = TRACKERS.filter((u) => cp[u] === 'loaded');
    const blocked = reachable.filter((u) => sp[u] !== 'loaded');
    trackers = {
      tested: TRACKERS.length,
      reachableWithShieldOff: reachable.length,
      blocked: blocked.length,
      ratePct: reachable.length ? Math.round((1000 * blocked.length) / reachable.length) / 10 : null,
      gotThrough: reachable.filter((u) => sp[u] === 'loaded'),
      unreachableEvenWithShieldOff: TRACKERS.filter((u) => cp[u] !== 'loaded'),
      shieldState: shielded.result.shield && shielded.result.shield.state,
    };
  } else fail.push(control.error ? control : shielded);

  const sites = [];
  for (const url of SITES) {
    say(`site ${url}…`);
    const r = await run([`--open=${url}`, '--at=15000', '--idle=3000'], 'site ' + url);
    if (r.error || !r.result) { fail.push(r); continue; }
    const q = r.result.requests;
    sites.push({ url, requestsSeen: q.seen, blocked: q.blocked, blockedSharePct: q.seen ? Math.round((1000 * q.blocked) / q.seen) / 10 : null, shieldBlockedOnPage: r.result.shield && r.result.shield.blockedOnPage });
  }

  const summary = {
    when: new Date().toISOString(),
    build: EXE ? path.basename(EXE) : 'dev (electron .)',
    machine: { os: `${os.type()} ${os.release()}`, cpu: (os.cpus()[0] || {}).model, cores: os.cpus().length, ramGB: Math.round(os.totalmem() / 2 ** 30) },
    startup: {
      readyToShowMs: spread(timed.map((r) => r['ready-to-show'])),
      uiReadyMs: spread(timed.map((r) => r['ui-ready'])),
      wallClockReadyToShowMs: spread(timed.map((r) => r.wallReadyMs)),
      mainScriptStartMs: spread(timed.map((r) => r['main-start'])),
      note: 'ms from process start; process cold, disk warm (warm-up run excluded)',
    },
    memoryIdle: {
      workingSetMB: spread(timed.map((r) => r.result.workingSetMB)),
      privateMB: spread(timed.map((r) => r.result.privateMB)),
      processes: median(timed.map((r) => r.result.processes)),
      byTypeMB: timed.length ? timed[Math.floor(timed.length / 2)].result.byTypeMB : null,
      note: 'all Kani processes together, one tab on example.com, after 10 s idle',
    },
    trackers,
    sites,
    failedRuns: fail.map((r) => ({ label: r.label, error: r.error, stderr: r.stderr && r.stderr.slice(-400) })),
  };
  process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(fail.length ? 1 : 0);
})();
