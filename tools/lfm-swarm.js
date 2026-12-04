#!/usr/bin/env node
// Local Liquid AI (LFM) 3-agent swarm driving Kani's live multiplayer Agent Board (kani://board).
// 100% local & free via Ollama (http://127.0.0.1:11434) + Kani's authenticated local MCP door (claude-door.json).
// Usage: node tools/lfm-swarm.js "Topic to explore" [--model=lfm3] [--clear]

const fs = require('fs');
const path = require('path');
const http = require('http');

const DOOR = process.env.KANI_DOOR || path.join(process.env.APPDATA || path.join(require('os').homedir(), '.config'), 'Kani', 'claude-door.json');
const OLLAMA = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';

const args = process.argv.slice(2);
const flag = (k) => {
  const m = args.find((a) => a.startsWith('--' + k + '='));
  return m ? m.slice(k.length + 3) : '';
};
const topic = args.filter((a) => !a.startsWith('--')).join(' ').trim() || 'How local edge AI models change browser-native agent workflows';
const wantModel = flag('model');

function readDoor() {
  const d = JSON.parse(fs.readFileSync(DOOR, 'utf8'));
  if (!d || !d.port || !d.key) throw new Error('Invalid claude-door.json');
  return d;
}

function kani(body) {
  const door = readDoor();
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port: door.port, method: 'POST', headers: { 'x-kani-key': door.key, 'content-type': 'application/json' }, timeout: 15000 },
      (res) => {
        let s = '';
        res.on('data', (c) => (s += c));
        res.on('end', () => {
          try { resolve(JSON.parse(s)); } catch (e) { reject(e); }
        });
      },
    );
    req.on('error', reject);
    req.end(JSON.stringify({ ...body, pid: process.pid, client: 'Liquid LFM Swarm' }));
  });
}

async function pickModel() {
  if (wantModel) return wantModel;
  const r = await fetch(OLLAMA + '/api/tags');
  const j = await r.json();
  const names = (j.models || []).map((m) => m.name);
  const lfm = names.find((n) => /lfm3/i.test(n)) || names.find((n) => /lfm/i.test(n)) || names[0];
  if (!lfm) throw new Error('No Ollama models found. Run: ollama pull lfm3');
  return lfm;
}

async function lfmJson(model, system, user) {
  const t0 = Date.now();
  const res = await fetch(OLLAMA + '/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: false,
      think: false,
      format: 'json',
      options: { temperature: 0.7, num_predict: 160 },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error('Ollama HTTP ' + res.status);
  const j = await res.json();
  const ms = Date.now() - t0;
  const evalCount = j.eval_count || 0;
  const evalSec = (j.eval_duration || 1e9) / 1e9;
  const tps = evalCount ? Math.round(evalCount / evalSec) : 0;
  const raw = (j.message && j.message.content) || '{}';
  let parsed = {};
  try { parsed = JSON.parse(raw); } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) try { parsed = JSON.parse(m[0]); } catch {}
  }
  return { data: parsed, ms, tps };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const AGENTS = [
  { id: 'LFM-Scout', role: 'Research', color: '#2563eb', home: { x: 180, y: 120 }, park: { x: 478, y: 108 }, kind: 'finding', angle: 'concrete technical insight or real-world advantage' },
  { id: 'LFM-Critic', role: 'Stress Test', color: '#dc2626', home: { x: 740, y: 120 }, park: { x: 1038, y: 108 }, kind: 'hypothesis', angle: 'sharp engineering constraint, failure mode, or tradeoff' },
  { id: 'LFM-Synth', role: 'Builder', color: '#059669', home: { x: 460, y: 400 }, park: { x: 758, y: 388 }, kind: 'question', angle: 'actionable prototype experiment or next build step' },
];

async function run() {
  const model = await pickModel();
  console.log(`\nLiquid LFM Swarm -> Kani Agent Board`);
  console.log(`Model: ${model} (100% local via Ollama)`);
  console.log(`Topic: "${topic}"\n`);

  // Verify Kani MCP door is reachable
  const init = await kani({ do: 'board_read' });
  if (init.error) throw new Error('Kani MCP error: ' + init.error);

  // Stage 1: All 3 local LFM agents enter the board simultaneously
  await Promise.all(
    AGENTS.map((a) =>
      kani({
        do: 'board_cursor',
        agent: a.id,
        role: `${a.role} · ${model.split(':')[0]}`,
        color: a.color,
        x: a.park.x,
        y: a.park.y,
        status: 'thinking',
        thought: `Thinking locally on "${topic.slice(0, 36)}"…`,
      }),
    ),
  );
  await sleep(650);

  // Stage 2: Parallel first-pass findings from all 3 local LFM instances
  const created = [];
  await Promise.all(
    AGENTS.map(async (a, idx) => {
      await sleep(idx * 450);
      const { data, ms, tps } = await lfmJson(
        model,
        `You are ${a.id} (${a.role}), one of 3 local Liquid Foundation Model agents collaborating on a spatial whiteboard. Respond ONLY with valid JSON: {"title":"<=7 word punchy headline","body":"1-2 crisp sentences, plain direct engineering voice, zero hype"}`,
        `Topic: ${topic}\nYour angle: ${a.angle}. Return JSON with title and body.`,
      );
      const title = String(data.title || `${a.role} take on ${topic.slice(0, 36)}`).slice(0, 90);
      const body = String(data.body || 'Evaluating local edge constraints and latency tradeoffs.').slice(0, 320);
      const pin = await kani({
        do: 'board_pin',
        agent: a.id,
        role: `${a.role} · ${tps ? tps + ' tok/s' : 'local'}`,
        color: a.color,
        kind: a.kind,
        title,
        body,
        x: a.home.x,
        y: a.home.y,
        thought: `Pinned (${tps || '?'} tok/s local)`,
      });
      if (pin.card) created[idx] = pin.card;
      // Park cursor cleanly outside the card's top-right edge so it never covers card text
      await kani({ do: 'board_cursor', agent: a.id, role: `${a.role} · ${tps ? tps + ' tok/s' : 'local'}`, color: a.color, x: a.park.x, y: a.park.y, status: 'pinned', thought: '' });
      console.log(`[${a.id}] pinned "${title}" (${ms}ms, ${tps} tok/s)`);
    }),
  );

  await sleep(800);

  // Stage 3: Cross-pollination — each agent reads the board, glides beside another agent's card, replies & connects
  const snap = await kani({ do: 'board_read' });
  const c0 = created[0], c1 = created[1], c2 = created[2];

  if (c0 && c1) {
    await kani({ do: 'board_cursor', agent: AGENTS[1].id, color: AGENTS[1].color, x: c0.x + 300, y: c0.y + 85, status: 'reading', thought: `Reading ${AGENTS[0].id}'s finding…` });
    await sleep(500);
    const { data, tps } = await lfmJson(
      model,
      `You are ${AGENTS[1].id} replying to ${AGENTS[0].id}'s card on a shared engineering board. Respond ONLY with valid JSON: {"reply":"1 sharp sentence building on or stress-testing their card","edgeLabel":"1-2 word link label"}`,
      `Their card: "${c0.title}" — ${c0.body}\nYour card: "${c1.title}" — ${c1.body}`,
    );
    await kani({ do: 'board_reply', cardId: c0.id, agent: AGENTS[1].id, color: AGENTS[1].color, text: String(data.reply || 'Good catch, stress-testing the memory ceiling next.').slice(0, 260) });
    await kani({ do: 'board_connect', from: c0.id, to: c1.id, label: String(data.edgeLabel || 'tradeoff').slice(0, 18), agent: AGENTS[1].id });
    await kani({ do: 'board_cursor', agent: AGENTS[1].id, color: AGENTS[1].color, x: AGENTS[1].park.x, y: AGENTS[1].park.y, status: 'idle', thought: '' });
    console.log(`[${AGENTS[1].id}] replied to ${AGENTS[0].id} (${tps} tok/s)`);
  }

  await sleep(700);

  if (c1 && c2 && c0) {
    await kani({ do: 'board_cursor', agent: AGENTS[2].id, color: AGENTS[2].color, x: c1.x + 300, y: c1.y + 85, status: 'reading', thought: `Synthesizing Scout + Critic…` });
    await sleep(500);
    const { data, tps } = await lfmJson(
      model,
      `You are ${AGENTS[2].id} synthesizing two teammates' cards into a concrete next move. Respond ONLY with valid JSON: {"reply":"1 concrete sentence proposing how to combine both ideas","edgeLabel":"1-2 word link label"}`,
      `Card 1: "${c0.title}" — ${c0.body}\nCard 2: "${c1.title}" — ${c1.body}\nBoard has ${(snap.cards || []).length} total cards.`,
    );
    await kani({ do: 'board_reply', cardId: c1.id, agent: AGENTS[2].id, color: AGENTS[2].color, text: String(data.reply || 'Combining both into a local Kani MCP prototype now.').slice(0, 260) });
    await kani({ do: 'board_connect', from: c1.id, to: c2.id, label: String(data.edgeLabel || 'leads to').slice(0, 18), agent: AGENTS[2].id });
    await kani({ do: 'board_connect', from: c0.id, to: c2.id, label: 'informs', agent: AGENTS[2].id });
    await kani({ do: 'board_cursor', agent: AGENTS[2].id, color: AGENTS[2].color, x: AGENTS[2].park.x, y: AGENTS[2].park.y, status: 'idle', thought: '' });
    console.log(`[${AGENTS[2].id}] synthesized & linked board (${tps} tok/s)`);
  }

  console.log('\nDone! Check kani://board in Kani Browser.');
}

run().catch((err) => {
  console.error('LFM swarm error:', err.message || err);
  process.exit(1);
});
