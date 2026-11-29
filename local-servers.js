// Localhost dev server manager for Kani Home Bento card.
// Probes ports asynchronously (non-blocking) and starts/stops local projects cleanly.

const fs = require('fs');
const path = require('path');
const net = require('net');
const { spawn, execFile } = require('child_process');

const SERVERS = [
  { id: 'thegrid2', name: 'The Grid', dir: 'E:\\vibecoding\\thegrid2', port: 4200 },
  { id: 'daygo', name: 'Daygo City', dir: 'E:\\vibecoding\\isometric-earth', port: 5173 },
  { id: 'prettierweb', name: 'PrettierWeb', dir: 'E:\\vibecoding\\prettierweb', port: 3000 },
  { id: 'drive', name: 'Eucalyptus Drive', dir: 'E:\\vibecoding\\drive', port: 5196 },
  { id: 'skate', name: 'Solstice Skate', dir: 'E:\\vibecoding\\skate', port: 5174 },
  { id: 'neon-arena', name: 'Neon Arena', dir: 'E:\\vibecoding\\neon-arena', port: 5175 },
];

const procs = new Map();

function probe(port) {
  return new Promise((resolve) => {
    const s = net.createConnection({ host: '127.0.0.1', port });
    const done = (up) => {
      s.destroy();
      resolve(up);
    };
    s.setTimeout(150, () => done(false));
    s.on('connect', () => done(true));
    s.on('error', () => done(false));
  });
}

async function list() {
  const existing = SERVERS.filter((s) => fs.existsSync(s.dir));
  const states = await Promise.all(existing.map((s) => probe(s.port)));
  return existing.map((s, i) => ({
    id: s.id,
    name: s.name,
    port: s.port,
    url: `http://localhost:${s.port}`,
    on: states[i],
    owned: procs.has(s.id),
  }));
}

function start(id) {
  const s = SERVERS.find((x) => x.id === id);
  if (!s || !fs.existsSync(s.dir)) return { ok: false, error: 'Project folder not found' };
  if (procs.has(id)) return { ok: true };
  let cmd = 'npm';
  let args = ['run', 'dev'];
  try {
    const pkgPath = path.join(s.dir, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const sc = (pkg && pkg.scripts) || {};
      if (sc.dev) args = ['run', 'dev'];
      else if (sc.start) args = ['start'];
      else {
        cmd = 'npx';
        args = ['vite', '--port', String(s.port)];
      }
    } else {
      cmd = 'python';
      args = ['-m', 'http.server', String(s.port)];
    }
  } catch {}
  try {
    const child = spawn(cmd, args, {
      cwd: s.dir,
      shell: true,
      windowsHide: true,
      stdio: 'ignore',
    });
    procs.set(id, child);
    child.on('exit', () => procs.delete(id));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}

function stop(id) {
  const child = procs.get(id);
  if (child && child.pid) {
    execFile('taskkill', ['/T', '/F', '/PID', String(child.pid)], { windowsHide: true }, () => {});
    procs.delete(id);
    return { ok: true };
  }
  // Fallback: kill listener on that port
  const s = SERVERS.find((x) => x.id === id);
  if (s) {
    execFile(
      'powershell',
      ['-NoProfile', '-Command', `Get-NetTCPConnection -LocalPort ${s.port} -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }`],
      { windowsHide: true },
      () => {}
    );
  }
  return { ok: true };
}

module.exports = { list, start, stop };
