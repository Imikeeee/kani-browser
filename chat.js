// The Claude panel's engine (PLANS.md, "Claude in Kani", step 3). It runs Claude Code, signed in as Sean, so it is
// the same Claude as his chats and costs his plan, not an API key. Claude gets only the Kani tools (tabs, read,
// look, point) and web search: no files, no commands. One conversation at a time; New starts a fresh one.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SAY = [
  "You live in a panel beside the page in Sean's Kani browser.",
  '"This page", "here" and the like mean the tab he is on: use the kani tools to see it (read first, look when the layout matters).',
  'When he asks where something is or how to do something on the page, ring it with point, then say it in one line.',
  'You cannot click or type on pages. Replies are short and plain: a few lines, no headings.',
].join(' ');

let proc = null;
let tell = () => {};
let dir = '';

function exe() {
  const own = path.join(os.homedir(), '.local', 'bin', 'claude.exe');
  return fs.existsSync(own) ? own : 'claude';
}

function start() {
  fs.mkdirSync(dir, { recursive: true });
  // the tool runs with the system's node, so it is copied out of the app's archive
  const tool = path.join(dir, 'kani-mcp.js');
  fs.writeFileSync(tool, fs.readFileSync(path.join(__dirname, 'kani-mcp.js')));
  const mcp = { mcpServers: { kani: { command: 'node', args: [tool] } } };
  const args = [
    '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
    '--tools', 'WebSearch', '--strict-mcp-config', '--mcp-config', JSON.stringify(mcp),
    '--allowedTools', 'mcp__kani__tabs,mcp__kani__read,mcp__kani__look,mcp__kani__point,WebSearch',
    '--append-system-prompt', SAY,
  ];
  const p = spawn(exe(), args, { cwd: dir, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
  proc = p;
  let buf = '';
  let err = '';
  p.stdout.on('data', (c) => {
    buf += c;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      try {
        read(JSON.parse(line));
      } catch {}
    }
  });
  p.stderr.on('data', (c) => (err = (err + c).slice(-600)));
  p.on('error', () => proc === p && ((proc = null), tell({ t: 'error', s: 'Claude Code is not installed, or not on this PC.' })));
  p.on('exit', () => {
    if (proc !== p) return;
    proc = null;
    tell({ t: 'error', s: 'Claude stopped. ' + (err.trim().split('\n').pop() || '') });
  });
}

const TOOL_SAY = { mcp__kani__read: 'Reading the page', mcp__kani__look: 'Looking at the page', mcp__kani__point: 'Pointing', mcp__kani__tabs: 'Checking your tabs', WebSearch: 'Searching the web' };

function read(j) {
  const e = j.type === 'stream_event' && j.event;
  if (e && e.type === 'content_block_delta' && e.delta && e.delta.type === 'text_delta') tell({ t: 'text', s: e.delta.text });
  else if (e && e.type === 'content_block_start' && e.content_block && e.content_block.type === 'tool_use') tell({ t: 'tool', s: TOOL_SAY[e.content_block.name] || 'Working' });
  else if (e && e.type === 'message_start') tell({ t: 'turn' });
  else if (j.type === 'result') tell({ t: 'done', error: j.is_error ? String(j.result || 'Something went wrong.') : '' });
}

function send(text) {
  if (!proc) start();
  proc.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } }) + '\n');
}

function stop() {
  const p = proc;
  proc = null;
  if (p) {
    try {
      p.stdin.end();
      p.kill();
    } catch {}
  }
}

function init(where, onEvent) {
  dir = where;
  tell = onEvent;
}

module.exports = { init, send, stop };
