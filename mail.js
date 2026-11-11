// Mail: every account in one inbox. Runs in the main process only; the UI gets plain text back.
// Each account signs in with an app password you type once. It is kept encrypted by Windows (DPAPI)
// in mail.json inside the profile, and is never sent to the UI, logged or written anywhere else.
const { app, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');

const G = { imap: 'imap.gmail.com', smtp: 'smtp.gmail.com', port: 465 };
const I = { imap: 'imap.mail.me.com', smtp: 'smtp.mail.me.com', port: 587 };
const KINDS = {
  gmail: G,
  icloud: I,
  yahoo: { imap: 'imap.mail.yahoo.com', smtp: 'smtp.mail.yahoo.com', port: 465 },
  fastmail: { imap: 'imap.fastmail.com', smtp: 'smtp.fastmail.com', port: 465 },
};

const file = () => path.join(app.getPath('userData'), 'mail.json');
let accounts = null;
function load() {
  if (accounts) return accounts;
  try {
    accounts = JSON.parse(fs.readFileSync(file(), 'utf8'));
  } catch {
    accounts = [];
  }
  return accounts;
}
const save = () => fs.writeFileSync(file(), JSON.stringify(accounts));
const secret = (a) => safeStorage.decryptString(Buffer.from(a.secret, 'base64'));
const text = (v, max) => String(v == null ? '' : v).slice(0, max);
const within = (p, ms, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(what + ' took too long')), ms))]);
const why = (e) => {
  const m = String((e && (e.responseText || e.message)) || e);
  if (/auth|credential|password|login/i.test(m)) return 'Sign-in refused. Check the address and use an app password, not your normal one.';
  return m.slice(0, 160);
};

function imap(a, pass) {
  const { ImapFlow } = require('imapflow');
  const c = new ImapFlow({ host: a.imap, port: 993, secure: true, auth: { user: a.email, pass: pass || secret(a) }, logger: false });
  c.on('error', () => {});
  return c;
}

async function withInbox(a, fn, pass) {
  const c = imap(a, pass);
  await within(c.connect(), 20000, 'Connecting');
  try {
    const lock = await c.getMailboxLock('INBOX');
    try {
      return await fn(c);
    } finally {
      lock.release();
    }
  } finally {
    c.logout().catch(() => {});
  }
}

const pub = (a) => ({ id: a.id, email: a.email, name: a.name, kind: a.kind, label: a.label || '', color: a.color || '' });

async function add(op) {
  const email = text(op.email, 200).trim().toLowerCase();
  const pass = text(op.password, 200).replace(/\s+/g, '');
  const k = KINDS[op.kind];
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !pass || !k) return { error: 'Fill in the address, the app password and the provider.' };
  if (!safeStorage.isEncryptionAvailable()) return { error: 'Windows encryption is not available, so the password cannot be kept safely.' };
  if (load().some((a) => a.email === email)) return { error: 'That account is already here.' };
  const a = { id: Date.now().toString(36), email, name: text(op.name, 80).trim() || email.split('@')[0], kind: op.kind, imap: k.imap, smtp: k.smtp, port: k.port };
  try {
    await withInbox(a, async () => true, pass);
  } catch (e) {
    return { error: why(e) };
  }
  a.secret = safeStorage.encryptString(pass).toString('base64');
  accounts.push(a);
  save();
  return { ok: true };
}

async function inboxOf(a, limit) {
  return within(
    withInbox(a, async (c) => {
      const total = c.mailbox.exists;
      const out = [];
      if (!total) return out;
      for await (const m of c.fetch(`${Math.max(1, total - limit + 1)}:*`, { envelope: true, flags: true, uid: true })) {
        const env = m.envelope || {};
        const f = (env.from || [])[0] || {};
        out.push({
          acct: a.id,
          uid: m.uid,
          from: text(f.name || f.address, 120),
          addr: text(f.address, 200),
          subject: text(env.subject, 300) || '(no subject)',
          date: +new Date(env.date || 0) || 0,
          seen: m.flags ? m.flags.has('\\Seen') : true,
        });
      }
      return out;
    }),
    45000,
    'Reading ' + a.email,
  );
}

async function inbox() {
  const list = load();
  const errors = [];
  const sets = await Promise.all(
    list.map((a) =>
      inboxOf(a, 40).catch((e) => {
        errors.push(a.email + ': ' + why(e));
        return [];
      }),
    ),
  );
  return { messages: sets.flat().sort((x, y) => y.date - x.date), errors };
}

async function read(op) {
  const a = load().find((x) => x.id === op.acct);
  const uid = String(parseInt(op.uid, 10));
  if (!a || uid === 'NaN') return { error: 'That message is gone.' };
  try {
    return await within(
      withInbox(a, async (c) => {
        const m = await c.fetchOne(uid, { source: true }, { uid: true });
        if (!m || !m.source) return { error: 'That message is gone.' };
        const { simpleParser } = require('mailparser');
        const p = await simpleParser(m.source, { skipImageLinks: true });
        c.messageFlagsAdd(uid, ['\\Seen'], { uid: true }).catch(() => {});
        const first = (p.from && p.from.value && p.from.value[0]) || {};
        return {
          subject: text(p.subject, 300) || '(no subject)',
          from: text(p.from && p.from.text, 300),
          replyTo: text((p.replyTo && p.replyTo.value && p.replyTo.value[0] && p.replyTo.value[0].address) || first.address, 200),
          to: text(p.to && p.to.text, 300),
          date: +new Date(p.date || 0) || 0,
          text: text(p.text, 200000).replace(/\n{4,}/g, '\n\n\n'),
          files: (p.attachments || []).map((x) => text(x.filename, 120)).filter(Boolean).slice(0, 20),
          id: text(p.messageId, 300),
        };
      }),
      45000,
      'Opening the message',
    );
  } catch (e) {
    return { error: why(e) };
  }
}

async function send(op) {
  const a = load().find((x) => x.id === op.from);
  const to = text(op.to, 2000).trim();
  if (!a) return { error: 'Pick an account to send from.' };
  if (!/@/.test(to)) return { error: 'Who is it to?' };
  try {
    const nodemailer = require('nodemailer');
    const t = nodemailer.createTransport({ host: a.smtp, port: a.port, secure: a.port === 465, auth: { user: a.email, pass: secret(a) } });
    await within(
      t.sendMail({
        from: { name: a.name, address: a.email },
        to,
        ...(text(op.cc, 2000).trim() ? { cc: text(op.cc, 2000).trim() } : {}),
        ...(text(op.bcc, 2000).trim() ? { bcc: text(op.bcc, 2000).trim() } : {}),
        subject: text(op.subject, 300),
        text: text(op.text, 500000),
        ...(op.html ? { html: text(op.html, 2000000) } : {}),
        attachments: (Array.isArray(op.files) ? op.files : []).slice(0, 30).map((f) => ({
          filename: text(f && f.name, 200).replace(/[\\/]/g, '_') || 'file',
          content: Buffer.from(text(f && f.data, 40000000), 'base64'),
          ...(f && f.type ? { contentType: text(f.type, 100) } : {}),
        })),
        ...(op.inReplyTo ? { inReplyTo: text(op.inReplyTo, 300), references: text(op.inReplyTo, 300) } : {}),
      }),
      45000,
      'Sending',
    );
    return { ok: true };
  } catch (e) {
    return { error: why(e) };
  }
}

// A name of your own for an account, shown instead of its address (handy when sharing your screen).
function rename(op) {
  load();
  const a = accounts.find((x) => x.id === op.id);
  if (!a) return { error: 'No such account.' };
  a.label = text(op.label, 60).trim();
  save();
  return { ok: true };
}
// A colour of your own for an account, so its mail is easy to tell apart in the shared inbox.
function recolor(op) {
  load();
  const a = accounts.find((x) => x.id === op.id);
  if (!a) return { error: 'No such account.' };
  a.color = /^#[0-9a-f]{6}$/i.test(op.color || '') ? op.color : '';
  save();
  return { ok: true };
}

function remove(op) {
  load();
  accounts = accounts.filter((a) => a.id !== op.id);
  save();
  return { ok: true };
}

module.exports = function mail(op) {
  if (!op || typeof op !== 'object') return null;
  if (op.do === 'accounts') return load().map(pub);
  if (op.do === 'add') return add(op);
  if (op.do === 'inbox') return inbox();
  if (op.do === 'read') return read(op);
  if (op.do === 'send') return send(op);
  if (op.do === 'remove') return remove(op);
  if (op.do === 'rename') return rename(op);
  if (op.do === 'color') return recolor(op);
  return null;
};
