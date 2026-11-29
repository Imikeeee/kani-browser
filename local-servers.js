// Localhost dev server manager for Kani Home Bento card.
// Auto-discovers web projects in E:\vibecoding, probes ports asynchronously, and starts/stops cleanly.

const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const { spawn, execFile } = require('child_process');

const ROOT = process.env.KANI_PROJECTS_DIR || path.dirname(__dirname);
const KNOWN = {
  thegrid2: { name: 'The Grid', port: 4200 },
  'isometric-earth': { name: 'Daygo City', port: 5173 },
  prettierweb: { name: 'PrettierWeb', port: 3000 },
  drive: { name: 'Eucalyptus Drive', port: 5196 },
  skate: { name: 'Solstice Skate', port: 5174 },
  'neon-arena': { name: 'Neon Arena', port: 5175 },
};
const SKIP = new Set(['kani-browser', 'kani-chats', '_archive', '_logs', '_ops', '_tools', 'node_modules', 'handoffs', 'asset-packs', 'thegrid-data-backups']);

const procs = new Map();
let discovered = null;

function discover() {
  if (discovered) return discovered;
  const out = [];
  const usedPorts = new Set(Object.values(KNOWN).map((k) => k.port));
  let nextPort = 5200;
  let entries = [];
  try {
    entries = fs.readdirSync(ROOT, { withFileTypes: true });
  } catch {
    return [];
  }
  for (const ent of entries) {
    if (!ent.isDirectory() || ent.name.startsWith('.') || SKIP.has(ent.name)) continue;
    const dir = path.join(ROOT, ent.name);
    const pkgPath = path.join(dir, 'package.json');
    const htmlPath = path.join(dir, 'index.html');
    const k = KNOWN[ent.name];
    let hasDev = false;
    let portFromPkg = 0;
    if (fs.existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
        const sc = (pkg && pkg.scripts) || {};
        const devStr = sc.dev || sc.start || '';
        if (devStr && !/electron/i.test(devStr)) {
          hasDev = true;
          const m = /(?:--port|-p|PORT=)\s*(\d{4,5})/.exec(devStr);
          if (m) portFromPkg = +m[1];
        }
      } catch {}
    }
    if (!k && !hasDev && !fs.existsSync(htmlPath)) continue;
    let port = (k && k.port) || portFromPkg;
    if (!port) {
      while (usedPorts.has(nextPort)) nextPort++;
      port = nextPort++;
    }
    usedPorts.add(port);
    out.push({
      id: ent.name,
      name: (k && k.name) || ent.name,
      dir,
      port,
      pinned: !!k,
    });
  }
  out.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || a.name.localeCompare(b.name));
  discovered = out;
  return out;
}

function probe(port) {
  return new Promise((resolve) => {
    const s = net.createConnection({ host: '127.0.0.1', port });
    const done = (up) => {
      s.destroy();
      resolve(up);
    };
    s.setTimeout(120, () => done(false));
    s.on('connect', () => done(true));
    s.on('error', () => done(false));
  });
}

let listCache = null;
let listCacheAt = 0;

async function list(force) {
  if (!force && listCache && Date.now() - listCacheAt < 10000) return listCache;
  const all = discover();
  // Only TCP-probe the 6 pinned servers + any server we started (avoids hammering Windows TCP with 34 closed-port SYN retries on Ctrl+N / Ctrl+T).
  const states = await Promise.all(all.map((s) => (s.pinned || procs.has(s.id) ? probe(s.port) : Promise.resolve(false))));
  listCache = all.map((s, i) => ({
    id: s.id,
    name: s.name,
    port: s.port,
    url: `http://localhost:${s.port}`,
    on: states[i],
    pinned: s.pinned,
    owned: procs.has(s.id),
  }));
  listCacheAt = Date.now();
  return listCache;
}

function start(id) {
  const s = discover().find((x) => x.id === id);
  if (!s || !fs.existsSync(s.dir)) return { ok: false, error: 'Project folder not found' };
  if (procs.has(id)) return { ok: true };
  let cwd = s.dir;
  let cmd = 'npm';
  let args = ['run', 'dev'];
  try {
    const candidates = [s.dir, path.join(s.dir, 'app'), path.join(s.dir, 'web')];
    const hit = candidates.find((d) => fs.existsSync(path.join(d, 'package.json')));
    if (hit) {
      cwd = hit;
      const pkg = JSON.parse(fs.readFileSync(path.join(hit, 'package.json'), 'utf8'));
      const sc = (pkg && pkg.scripts) || {};
      const devStr = sc.dev || '';
      if (devStr) {
        args = /\bvite\b/i.test(devStr) && !/--port/i.test(devStr) ? ['run', 'dev', '--', '--port', String(s.port), '--strictPort'] : ['run', 'dev'];
      } else if (sc.start) {
        args = ['start'];
      } else {
        cmd = process.platform === 'win32' ? 'python' : 'python3';
        args = ['-m', 'http.server', String(s.port)];
      }
    } else {
      cmd = process.platform === 'win32' ? 'python' : 'python3';
      args = ['-m', 'http.server', String(s.port)];
    }
  } catch {}
  try {
    const child = spawn(cmd, args, {
      cwd,
      shell: true,
      detached: process.platform !== 'win32',
      windowsHide: true,
      stdio: 'ignore',
    });
    procs.set(id, child);
    listCache = null;
    child.on('exit', () => { procs.delete(id); listCache = null; });
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}

function stop(id) {
  listCache = null;
  const child = procs.get(id);
  if (child && child.pid) {
    if (process.platform === 'win32') {
      execFile('taskkill', ['/T', '/F', '/PID', String(child.pid)], { windowsHide: true }, () => {});
    } else {
      try { process.kill(-child.pid, 'SIGTERM'); } catch { try { child.kill('SIGTERM'); } catch {} }
    }
    procs.delete(id);
    return { ok: true };
  }
  const s = discover().find((x) => x.id === id);
  if (s) {
    if (process.platform === 'win32') {
      execFile(
        'powershell',
        ['-NoProfile', '-Command', `Get-NetTCPConnection -LocalPort ${s.port} -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }`],
        { windowsHide: true },
        () => {}
      );
    } else {
      execFile('fuser', ['-k', `${s.port}/tcp`], () => {});
    }
  }
  return { ok: true };
}

module.exports = { list, start, stop };
