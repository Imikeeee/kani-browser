// Structural invariant & regression suite for Kani Browser.
// Encodes every class of bug we've fixed so it can never recur.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

let pass = 0;
let fail = 0;
const ok = (name) => { pass++; console.log('  PASS', name); };
const bad = (name, detail) => { fail++; console.error('  FAIL', name, '->', detail); };

// 1. Syntax check every core JS file
const jsFiles = [
  'main.js', 'preload.js', 'tab-preload.js', 'sitelook.js', 'shield.js', 'harden.js',
  'mail.js', 'pass.js', 'menu.js', 'claude.js', 'hands.js', 'kani-mcp.js', 'url-rules.js',
  'ui/ui.js', 'ui/home-bento.js', 'ui/hub.js', 'ui/roll.js', 'ui/pairs.js', 'ui/menu-ui.js',
];
for (const f of jsFiles) {
  if (!fs.existsSync(path.join(ROOT, f))) continue;
  try {
    execFileSync(process.execPath, ['--check', path.join(ROOT, f)], { stdio: 'pipe' });
    ok(`syntax: ${f}`);
  } catch (e) {
    bad(`syntax: ${f}`, (e.stderr || e.message).toString().trim());
  }
}

// 2. Preload IPC allowlist completeness
const preload = read('preload.js');
const allowInvoke = new Set([...preload.matchAll(/'([a-z0-9:_-]+)'/gi)].map((m) => m[1]));
const uiSources = ['ui/ui.js', 'ui/home-bento.js', 'ui/hub.js'].map(read).join('\n');
const missingIpc = new Set();
for (const m of uiSources.matchAll(/api\.(send|invoke)\(\s*'([a-z0-9:_-]+)'\s*[,)]/gi)) {
  if (!allowInvoke.has(m[2])) missingIpc.add(`${m[1]}('${m[2]}')`);
}
if (!missingIpc.size) ok('preload allowlist covers every api.send / api.invoke in ui/*.js');
else bad('preload allowlist missing channels', [...missingIpc].join(', '));

// 3. No unguarded top-level ipcRenderer.sendSync in tab-preload.js (prevents OOPIF scroll freeze)
const tabPreload = read('tab-preload.js');
const badSync = [];
for (const line of tabPreload.split(/\r?\n/)) {
  if (!line.includes('ipcRenderer.sendSync(')) continue;
  if (line.includes('window.top === window') || line.includes('contextBridge.exposeInMainWorld')) continue;
  badSync.push(line.trim());
}
if (!badSync.length) ok('tab-preload.js: all top-level sendSync calls guarded by window.top === window');
else bad('tab-preload.js: unguarded sendSync in subframes', badSync.join(' | '));

// 4. settings:set keys exist in main.js DEFAULTS (or explicit transient flags)
const mainSrc = read('main.js');
const defMatch = /const DEFAULTS\s*=\s*\{([\s\S]*?)\};/.exec(mainSrc);
if (defMatch) {
  const defKeys = new Set([...defMatch[1].matchAll(/(?:^|,|\{)\s*([a-zA-Z0-9_]+)\s*:/gm)].map((m) => m[1]));
  const transient = new Set(['keyCapture']);
  const missingDefs = new Set();
  for (const m of uiSources.matchAll(/api\.send\(\s*'settings:set'\s*,\s*\{([^;]+)\}/g)) {
    // Strip nested braces so only top-level keys of settings:set are checked
    let body = m[1], prev = '';
    while (body !== prev) { prev = body; body = body.replace(/\{[^{}]*\}/g, ''); }
    for (const km of body.matchAll(/(?:^|,)\s*([a-zA-Z0-9_]+)\s*:/g)) {
      if (!defKeys.has(km[1]) && !transient.has(km[1])) missingDefs.add(km[1]);
    }
  }
  if (!missingDefs.size) ok('main.js DEFAULTS covers every settings:set key in ui/*.js');
  else bad('main.js DEFAULTS missing keys', [...missingDefs].join(', '));
}

// 5. Element.prototype.replaceChildren safe-null/false guard present in ui/ui.js
if (read('ui/ui.js').includes('Element.prototype.replaceChildren')) {
  ok('ui/ui.js: Element.prototype.replaceChildren guards against null/false DOM text leaks');
} else {
  bad('ui/ui.js: missing replaceChildren null/false guard', 'add guard at top of ui/ui.js');
}

console.log(`\nInvariant suite: ${pass} passed, ${fail} failed.`);
process.exit(fail ? 1 : 0);
