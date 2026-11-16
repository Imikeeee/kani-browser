#!/usr/bin/env node
// Lets a Claude chat see Kani: an MCP server over stdio that passes each ask to the door Kani opens (claude.js).
// Added to Claude Code with: claude mcp add --scope user kani -- node E:/vibecoding/kani-browser/kani-mcp.js
// Removed with:             claude mcp remove --scope user kani
const fs = require('fs');
const path = require('path');
const http = require('http');

const DOOR = path.join(process.env.APPDATA || path.join(require('os').homedir(), '.config'), 'Kani', 'claude-door.json');

const TOOLS = [
  { name: 'tabs', description: "List the tabs open in Sean's Kani browser: id, title, address, which one he is on.", inputSchema: { type: 'object', properties: {} } },
  {
    name: 'look',
    description: "A picture of a tab in Sean's Kani browser as he sees it. Without a tab id, the one he is on. Only tabs on screen.",
    inputSchema: { type: 'object', properties: { tab: { type: 'number', description: 'Tab id from tabs' } } },
  },
  {
    name: 'read',
    description: "The address and text of a tab in Sean's Kani browser. Without a tab id, the one he is on. Gives the page's main part when it has one; full: true for everything (menus, footer).",
    inputSchema: { type: 'object', properties: { tab: { type: 'number', description: 'Tab id from tabs' }, full: { type: 'boolean' } } },
  },
  {
    name: 'point',
    description:
      "Ring things on the page in Sean's Kani browser so he can press them himself: each step names the words on a button, link, menu item or field, and gets a numbered ring with a short note. Use when he asks where something is or how to do something on the page. Rings clear when he clicks or presses Esc. Read or look first to know the exact words.",
    inputSchema: {
      type: 'object',
      properties: {
        tab: { type: 'number', description: 'Tab id from tabs' },
        steps: { type: 'array', items: { type: 'object', properties: { text: { type: 'string', description: 'The words on the thing' }, note: { type: 'string', description: 'A few words shown beside the ring' } }, required: ['text'] } },
      },
      required: ['steps'],
    },
  },
  {
    name: 'open',
    description: "Open an address (or words to search) in Sean's Kani browser, in the tab he is on or a new tab. Gives back the address it ended on and the page's text.",
    inputSchema: { type: 'object', properties: { url: { type: 'string', description: 'Address, or words to search' }, newTab: { type: 'boolean' } }, required: ['url'] },
  },
  {
    name: 'switch',
    description: "Bring a tab to the front in Sean's Kani browser. Gives back its address and text.",
    inputSchema: { type: 'object', properties: { tab: { type: 'number', description: 'Tab id from tabs' } }, required: ['tab'] },
  },
  {
    name: 'scroll',
    description: "Scroll a tab in Sean's Kani browser: down or up by screens (amount, default 1), or to the top or bottom. Gives back how far down it is and the text now on screen.",
    inputSchema: { type: 'object', properties: { tab: { type: 'number', description: 'Tab id from tabs' }, direction: { type: 'string', enum: ['down', 'up', 'top', 'bottom'] }, amount: { type: 'number' } } },
  },
];

function ask(body) {
  let door;
  try {
    door = JSON.parse(fs.readFileSync(DOOR, 'utf8'));
  } catch {
    return Promise.resolve({ error: 'Kani is not open.' });
  }
  return new Promise((done) => {
    const req = http.request(
      { host: '127.0.0.1', port: door.port, method: 'POST', headers: { 'x-kani-key': door.key, 'content-type': 'application/json' }, timeout: 40000 },
      (res) => {
        let s = '';
        res.on('data', (c) => (s += c));
        res.on('end', () => {
          try {
            done(JSON.parse(s));
          } catch {
            done({ error: 'Kani gave an answer that could not be read.' });
          }
        });
      },
    );
    req.on('error', () => done({ error: 'Kani is not open.' }));
    req.on('timeout', () => req.destroy());
    req.end(JSON.stringify(body));
  });
}

async function call(name, args) {
  const r = await ask({ ...(args || {}), do: name });
  if (r.error) return { content: [{ type: 'text', text: r.error }], isError: true };
  if (name === 'tabs') return { content: [{ type: 'text', text: r.tabs.map((t) => `${t.id}${t.active && t.front ? ' (he is here)' : t.active ? ' (front of its window)' : ''}  ${t.title}\n   ${t.url}`).join('\n') || 'No tabs.' }] };
  if (name === 'point') return { content: [{ type: 'text', text: r.steps.map((s) => `${s.step}. "${s.text}": ${s.found ? 'ringed, on "' + s.on + '"' : 'not found on the page'}`).join('\n') }] };
  if (name === 'look') return { content: [{ type: 'text', text: `${r.title}\n${r.url}` }, { type: 'image', data: r.png, mimeType: 'image/png' }] };
  if (r.part === 'screen' || ['open', 'switch'].includes(name))
    return { content: [{ type: 'text', text: `Tab ${r.id}: ${r.title}\n${r.url}${r.scrolled !== undefined ? `\n${r.scrolled}% of the way down. On screen:` : ''}\n\n${r.text}${r.cut ? '\n\n(cut short; read for all of it)' : ''}` }] };
  return { content: [{ type: 'text', text: `${r.title}\n${r.url}\n\n${r.text}${r.cut ? '\n\n(cut short)' : ''}${r.part === 'main' ? '\n\n(main part only; full: true for the whole page)' : ''}` }] };
}

const send = (m) => process.stdout.write(JSON.stringify(m) + '\n');
let buf = '';
process.stdin.on('data', (c) => {
  buf += c;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (line) handle(JSON.parse(line)).catch(() => {});
  }
});

async function handle(m) {
  if (m.id === undefined) return; // notifications need no answer
  const ok = (result) => send({ jsonrpc: '2.0', id: m.id, result });
  if (m.method === 'initialize')
    return ok({ protocolVersion: (m.params && m.params.protocolVersion) || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'kani', version: '1.0.0' } });
  if (m.method === 'tools/list') return ok({ tools: TOOLS });
  if (m.method === 'tools/call') return ok(await call(m.params.name, m.params.arguments));
  if (m.method === 'ping') return ok({});
  send({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Unknown method' } });
}
