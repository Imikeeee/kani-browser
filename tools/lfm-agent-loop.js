#!/usr/bin/env node
// REAL Autonomous Multi-Step Tool-Calling Loop powered by local Liquid AI LFM3 (1.7B via Ollama).
// Zero hardcoded steps: LFM3 itself decides which Kani MCP browser tools to call (list_tabs, read_page,
// open_page, board_read, pin_finding, connect_cards) to research Liquid AI across live tabs and map it on kani://board.

const fs = require('fs');
const path = require('path');
const http = require('http');

const DOOR = process.env.KANI_DOOR || path.join(process.env.APPDATA || path.join(require('os').homedir(), '.config'), 'Kani', 'claude-door.json');
const OLLAMA = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';

function kani(body) {
  const door = JSON.parse(fs.readFileSync(DOOR, 'utf8'));
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port: door.port, method: 'POST', headers: { 'x-kani-key': door.key, 'content-type': 'application/json' }, timeout: 25000 },
      (res) => {
        let s = '';
        res.on('data', (c) => (s += c));
        res.on('end', () => {
          try { resolve(JSON.parse(s)); } catch (e) { reject(e); }
        });
      },
    );
    req.on('error', reject);
    req.end(JSON.stringify({ ...body, pid: process.pid, client: 'LFM3 Autonomous Loop' }));
  });
}

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'list_tabs',
      description: 'List open tabs in Kani browser (id, title, url).',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_page',
      description: 'Read the live text content of an open Kani browser tab by its numeric tab id.',
      parameters: { type: 'object', properties: { tab_id: { type: 'number', description: 'Numeric tab id from list_tabs' } }, required: ['tab_id'] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'open_page',
      description: 'Open a URL in a new Kani browser tab and return its text.',
      parameters: { type: 'object', properties: { url: { type: 'string', description: 'Full https:// URL to open' } }, required: ['url'] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'board_read',
      description: 'Read all cards currently pinned on the shared Agent Board.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'pin_finding',
      description: 'Pin a crisp, factual research card onto the shared Agent Board.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'Concise 4-7 word factual headline' },
          body: { type: 'string', description: '2 concise factual sentences extracted from the pages you read' },
          url: { type: 'string', description: 'Source URL you read' },
          kind: { type: 'string', enum: ['finding', 'hypothesis', 'note'] },
        },
        required: ['title', 'body'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'connect_cards',
      description: 'Connect two card IDs on the board with a 1-2 word relationship label (e.g. "hiring for", "powers", "builds").',
      parameters: {
        type: 'object',
        properties: {
          from_id: { type: 'string', description: 'Source card id (starts with c_)' },
          to_id: { type: 'string', description: 'Target card id (starts with c_)' },
          label: { type: 'string', description: 'Actual 1-2 word relationship like "powers" or "hiring for"' },
        },
        required: ['from_id', 'to_id', 'label'],
      },
    },
  },
];

async function runAgent(cfg) {
  const trace = [];
  let totalTok = 0;
  let totalSec = 0;
  let pinnedId = null;

  const messages = [
    {
      role: 'system',
      content:
        `You are ${cfg.id}, an autonomous local Liquid AI LFM3 agent inside Kani Browser. ` +
        `Use your browser tools to inspect real pages and pin ONE crisp, factual card to the Agent Board. ` +
        `Never invent facts or use hashtags/marketing fluff. Stop as soon as you have pinned your card (and connected it if asked).`,
    },
    { role: 'user', content: cfg.goal },
  ];

  await kani({ do: 'board_cursor', agent: cfg.id, role: cfg.role, color: cfg.color, x: cfg.park.x, y: cfg.park.y, status: 'working', thought: 'Planning tool calls…' });

  for (let turn = 0; turn < 5; turn++) {
    const res = await fetch(OLLAMA + '/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'lfm3:latest', stream: false, think: false, tools: TOOLS, options: { temperature: 0.25 }, messages }),
    });
    const j = await res.json();
    totalTok += j.eval_count || 0;
    totalSec += (j.eval_duration || 0) / 1e9;
    const tps = totalSec > 0 ? Math.round(totalTok / totalSec) : 0;
    const msg = j.message || {};
    messages.push(msg);

    const calls = msg.tool_calls || [];
    if (!calls.length) break;

    for (const tc of calls) {
      const fn = tc.function && tc.function.name;
      const args = (tc.function && tc.function.arguments) || {};
      const label = fn === 'read_page' ? `read(${args.tab_id})` : fn === 'open_page' ? `open(${String(args.url || '').replace(/^https?:\/\//, '').slice(0, 22)})` : `${fn}()`;
      trace.push(label);
      console.log(`  [${cfg.id}] tool -> ${label}`);
      await kani({ do: 'board_cursor', agent: cfg.id, role: `${tps || '…'} tok/s`, color: cfg.color, x: cfg.park.x, y: cfg.park.y, status: 'calling', thought: `tool: ${label}` });

      let result = {};
      if (fn === 'list_tabs') {
        const r = await kani({ do: 'tabs' });
        result = { tabs: (r.tabs || []).map((t) => ({ id: t.id, title: t.title, url: t.url })).slice(0, 12) };
      } else if (fn === 'read_page') {
        const r = await kani({ do: 'read', tab: Number(args.tab_id) });
        result = { title: r.title, url: r.url, text: String(r.text || '').slice(0, 1600) };
      } else if (fn === 'open_page') {
        const r = await kani({ do: 'open', url: String(args.url || ''), newTab: true });
        result = { id: r.id, title: r.title, url: r.url, text: String(r.text || '').slice(0, 1600) };
      } else if (fn === 'board_read') {
        const r = await kani({ do: 'board_read' });
        result = { cards: (r.cards || []).map((c) => ({ id: c.id, agent: c.agentName, title: c.title, body: c.body })) };
      } else if (fn === 'pin_finding') {
        const r = await kani({
          do: 'board_pin',
          agent: cfg.id,
          role: `lfm3 · ${tps} tok/s`,
          color: cfg.color,
          kind: args.kind || cfg.kind,
          title: String(args.title || 'Finding').slice(0, 80),
          body: String(args.body || '').slice(0, 320),
          url: String(args.url || ''),
          trace: `${trace.join(' → ')} · ${tps} tok/s`,
          x: cfg.home.x,
          y: cfg.home.y,
        });
        pinnedId = r.card && r.card.id;
        result = { ok: true, card_id: pinnedId };
      } else if (fn === 'connect_cards') {
        const r = await kani({ do: 'board_connect', from: args.from_id, to: args.to_id, label: String(args.label || 'relates').slice(0, 18), agent: cfg.id });
        result = { ok: !r.error, edge: r.edge };
      }

      messages.push({ role: 'tool', content: JSON.stringify(result) });
    }
    if (pinnedId && !cfg.mustConnect) break;
  }

  const finalTps = totalSec > 0 ? Math.round(totalTok / totalSec) : 0;
  await kani({ do: 'board_cursor', agent: cfg.id, role: `lfm3 · ${finalTps} tok/s`, color: cfg.color, x: cfg.park.x, y: cfg.park.y, status: 'done', thought: '' });
  console.log(`[${cfg.id}] finished (${trace.length} autonomous tool calls, ${finalTps} tok/s local)`);
  return { id: pinnedId, trace, tps: finalTps };
}

async function main() {
  console.log('\nLFM3 Autonomous Multi-Step Tool-Calling Benchmark -> Kani Board\n');

  const r1 = await runAgent({
    id: 'LFM-1',
    role: 'Model Audit',
    color: '#2d5bff',
    kind: 'finding',
    home: { x: 140, y: 120 },
    park: { x: 468, y: 112 },
    goal: 'Call list_tabs, find a Liquid AI models tab (or open https://www.liquid.ai/models), call read_page on it, and call pin_finding summarizing the exact LFM model lineup and sizes.',
  });

  const r2 = await runAgent({
    id: 'LFM-2',
    role: 'Hiring Audit',
    color: '#e04f2e',
    kind: 'finding',
    home: { x: 640, y: 120 },
    park: { x: 968, y: 112 },
    goal: 'Call list_tabs, find Maxime Labonne\'s X post tab (or liquid.ai/careers), call read_page on it, and call pin_finding listing the exact open roles mentioned.',
  });

  await runAgent({
    id: 'LFM-3',
    role: 'Synthesizer',
    color: '#1e8e5a',
    kind: 'note',
    home: { x: 390, y: 390 },
    park: { x: 718, y: 382 },
    mustConnect: true,
    goal: `Call board_read to inspect the two cards just pinned (${r1.id || 'first'} and ${r2.id || 'second'}), call pin_finding with a sharp 2-sentence synthesis of how those open roles map to the LFM models, then call connect_cards to link both earlier cards to your new card.`,
  });

  console.log('\nComplete! Hit Fit (0) on kani://board.');
}

main().catch((e) => { console.error(e); process.exit(1); });
