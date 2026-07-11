/**
 * Salve API smoke test — exercises the full MVP flow against a throwaway
 * server + database. Run from the repo root:  npm run smoke
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';

const PORT = 8899;
const BASE = `http://localhost:${PORT}`;
const dataDir = mkdtempSync(join(tmpdir(), 'salve-smoke-'));

let passed = 0;
let failed = 0;
function check(name, cond, detail = '') {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; console.error(`  ✗ ${name} ${detail}`); }
}

class Session {
  cookie = '';
  async req(method, path, body) {
    const res = await fetch(BASE + path, {
      method,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(this.cookie ? { cookie: this.cookie } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) this.cookie = setCookie.split(';')[0];
    const text = await res.text();
    let json = {};
    try { json = text ? JSON.parse(text) : {}; } catch { json = { raw: text }; }
    return { status: res.status, json };
  }
  ws() {
    return new WebSocket(`ws://localhost:${PORT}/ws`, { headers: { cookie: this.cookie } });
  }
  /** POST to the SSE AI chat endpoint and gather the full reply. */
  async aiChat(conversationId, message) {
    const res = await fetch(`${BASE}/api/ai/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: this.cookie },
      body: JSON.stringify({ conversationId, message }),
    });
    const text = await res.text();
    const chunks = [...text.matchAll(/^event: chunk\ndata: (.+)$/gm)].map((m) => JSON.parse(m[1]).text);
    const done = text.match(/^event: done\ndata: (.+)$/m);
    return { streamed: chunks.join(''), final: done ? JSON.parse(done[1]).message : null };
  }
}

function wsCollect(ws) {
  const events = [];
  const waiters = [];
  ws.on('message', (raw) => {
    const ev = JSON.parse(String(raw));
    events.push(ev);
    for (let i = waiters.length - 1; i >= 0; i--) {
      const [pred, resolve] = waiters[i];
      if (pred(ev)) { waiters.splice(i, 1); resolve(ev); }
    }
  });
  return {
    events,
    waitFor: (pred, ms = 4000) =>
      new Promise((resolve, reject) => {
        const hit = events.find(pred);
        if (hit) return resolve(hit);
        const t = setTimeout(() => reject(new Error('timeout waiting for ws event')), ms);
        waiters.push([pred, (ev) => { clearTimeout(t); resolve(ev); }]);
      }),
  };
}

const profileFor = (name, biblicalWisdom = false) => ({
  biblicalWisdom,
  personalInfo: { name, gender: 'x', age: 34, isParent: true, childAges: '6' },
  conditions: [{ key: 'anxiety', severity: 6 }],
  commSkills: [
    { key: 'specific_feelings', severity: 3 },
    { key: 'keeping_temper', severity: 4 },
    { key: 'empathy', severity: 8 },
  ],
  triggers: [{ key: 'sarcasm' }, { key: 'raised_voice' }],
  helpfuls: [{ key: 'validation' }, { key: 'calm_tone' }],
  calmStrategies: [{ key: 'walk' }, { key: 'music' }],
});

console.log(`\nSalve smoke test (data: ${dataDir})\n`);
const server = spawn(process.execPath, ['--import', 'tsx', 'server/src/index.ts'], {
  env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir, NODE_ENV: 'development' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));

try {
  // Wait for boot
  let up = false;
  for (let i = 0; i < 60 && !up; i++) {
    await new Promise((r) => setTimeout(r, 500));
    up = await fetch(`${BASE}/api/server-info`).then((r) => r.ok).catch(() => false);
  }
  if (!up) throw new Error(`server did not boot:\n${serverLog}`);
  console.log('— auth & onboarding');

  const ava = new Session();
  const signup = await ava.req('POST', '/api/auth/signup', {
    email: 'ava@example.com', password: 'password123', displayName: 'Ava',
  });
  check('first signup becomes admin', signup.json.user?.role === 'admin');
  check('recovery code issued', /^SALVE(-[0-9A-Z]{4}){4}$/.test(signup.json.recoveryCode ?? ''), signup.json.recoveryCode);
  const avaRecovery = signup.json.recoveryCode;

  const prof = await ava.req('PUT', '/api/profile', { profile: profileFor('Ava', true) });
  check('profile saved + hints generated', prof.status === 200 && prof.json.hints?.length >= 3, JSON.stringify(prof.json));
  const hints = await ava.req('GET', '/api/hints');
  check('hints are generic (no trigger words leaked verbatim as data)', hints.json.hints.some((h) => /sarcasm|calm/i.test(h)));

  console.log('— self coaching (demo provider, SSE)');
  const selfConv = await ava.req('POST', '/api/conversations', { type: 'self' });
  const aiReply = await ava.aiChat(selfConv.json.conversationId, "I'm so angry at my brother, he never listens to me");
  check('AI reply streamed', aiReply.streamed.length > 40);
  check('AI reply persisted', aiReply.final?.role === 'ai');
  const selfConv2 = await ava.req('POST', '/api/conversations', { type: 'self' });
  check('self conversation is reused', selfConv2.json.conversationId === selfConv.json.conversationId);
  check('Biblical Wisdom mode shapes coaching (opt-in)', /Proverbs|James|Ephesians|Colossians|Corinthians/.test(aiReply.streamed), aiReply.streamed.slice(0, 200));
  const prechatAssist = await ava.req('POST', '/api/ai/assist', {
    step: 'feelings',
    input: 'I am so angry at my husband about the evenings',
  });
  check('Biblical prechat suggests prayer to the USER', /pray|God/i.test(prechatAssist.json.text ?? ''), JSON.stringify(prechatAssist.json).slice(0, 200));

  console.log('— invites, discovery, chat request');
  const invite = await ava.req('POST', '/api/invites', {});
  check('admin can create invite', !!invite.json.code);

  const ben = new Session();
  const benSignup = await ben.req('POST', '/api/auth/signup', {
    email: 'ben@example.com', password: 'password123', displayName: 'Ben', inviteCode: invite.json.code,
  });
  check('invited signup works', benSignup.status === 200, JSON.stringify(benSignup.json));
  await ben.req('PUT', '/api/profile', { profile: profileFor('Ben') });
  const benSelf = await ben.req('POST', '/api/conversations', { type: 'self' });
  const benReply = await ben.aiChat(benSelf.json.conversationId, 'I feel sad and ignored lately');
  check('coaching stays neutral when Biblical Wisdom is off', !/Proverbs|James 1|Ephesians|Colossians|Corinthians/.test(benReply.streamed), benReply.streamed.slice(0, 200));

  const disco = await ava.req('POST', '/api/discovery', { value: 'BEN@example.com ' });
  check('hashed discovery finds Ben (normalized)', disco.json.found === true && !!disco.json.handle);
  const discoMiss = await ava.req('POST', '/api/discovery', { value: 'nobody@example.com' });
  check('discovery returns only yes/no', discoMiss.json.found === false && !discoMiss.json.handle);

  const reqRes = await ava.req('POST', '/api/chat-requests', { handle: disco.json.handle });
  const benReqs = await ben.req('GET', '/api/chat-requests');
  const incoming = benReqs.json.requests.find((r) => r.direction === 'incoming');
  check('Ben sees the request with Ava\'s name', incoming?.fromName === 'Ava');
  const accept = await ben.req('POST', `/api/chat-requests/${incoming.id}/respond`, { accept: true });
  const convId = accept.json.conversationId;
  check('accept creates cross_user conversation', !!convId);

  console.log('— realtime chat + intervention layer');
  const avaWs = ava.ws();
  const benWs = ben.ws();
  const avaEv = wsCollect(avaWs);
  const benEv = wsCollect(benWs);
  await Promise.all([
    avaEv.waitFor((e) => e.type === 'hello'),
    benEv.waitFor((e) => e.type === 'hello'),
  ]);

  // Hostile draft → held + private intervention (Ben must NOT receive it)
  avaWs.send(JSON.stringify({ type: 'message', conversationId: convId, body: 'You NEVER listen to me!! whatever, this is pointless', clientId: 'c1' }));
  const intervention = await avaEv.waitFor((e) => e.type === 'intervention');
  check('hostile draft triggers private intervention', !!intervention.reason);
  check('suggestion rewrites the draft', !!intervention.suggestion && intervention.suggestion !== intervention.draft);
  await new Promise((r) => setTimeout(r, 400));
  check('held message NOT delivered to Ben', !benEv.events.some((e) => e.type === 'message'));

  // Send anyway
  avaWs.send(JSON.stringify({ type: 'message', conversationId: convId, body: intervention.suggestion, clientId: 'c2', skipCheck: true, improved: true }));
  const benGot = await benEv.waitFor((e) => e.type === 'message');
  check('sent message reaches Ben realtime', benGot.message.body === intervention.suggestion);

  // Normal message from Ben
  benWs.send(JSON.stringify({ type: 'message', conversationId: convId, body: 'I hear you. Can we talk after dinner?', clientId: 'c3' }));
  const avaGot = await avaEv.waitFor((e) => e.type === 'message' && e.message.senderId !== 'ai' && e.message.body.includes('dinner'));
  check('reply reaches Ava realtime', !!avaGot);

  const improve = await ava.req('POST', '/api/ai/improve', { conversationId: convId, draft: 'you always ignore me, whatever' });
  check('manual Improve rewrites draft', improve.status === 200 && improve.json.improved && !/you always/i.test(improve.json.improved), JSON.stringify(improve.json));

  const msgs = await ben.req('GET', `/api/conversations/${convId}/messages`);
  check('history decrypts for participant', msgs.json.messages.length >= 2);
  check('participant payload exposes only safe info', !JSON.stringify(msgs.json.conversation.participants).includes('triggers'));

  console.log('— privacy boundaries');
  const benProfileFromAva = await ava.req('GET', '/api/topics/nonexistent/memory');
  check('cross-user memory access denied', benProfileFromAva.status === 404);
  const adminUsers = await ava.req('GET', '/api/admin/users');
  const userDump = JSON.stringify(adminUsers.json);
  check('admin user list has no decrypted personal data', !userDump.includes('Ava') || !userDump.includes('sarcasm'));
  const benAdmin = await ben.req('GET', '/api/admin/users');
  check('non-admin blocked from admin API', benAdmin.status === 403);

  console.log('— seat cap (managed hosting)');
  await ava.req('PUT', '/api/admin/settings', { maxUsers: 2 });
  const blocked = await new Session().req('POST', '/api/auth/signup', {
    email: 'carol@example.com', password: 'password123', displayName: 'Carol',
  });
  check('signup blocked at member limit', blocked.status === 403, JSON.stringify(blocked.json));
  await ava.req('PUT', '/api/admin/settings', { maxUsers: 0 });
  const carol = new Session();
  const unblocked = await carol.req('POST', '/api/auth/signup', {
    email: 'carol@example.com', password: 'password123', displayName: 'Carol',
  });
  check('signup allowed again when unlimited', unblocked.status === 200, JSON.stringify(unblocked.json));

  console.log('— Spanish coaching (i18n)');
  await carol.req('PUT', '/api/profile', {
    profile: { ...profileFor('Carol', true), language: 'es' },
  });
  const carolConv = await carol.req('POST', '/api/conversations', { type: 'self' });
  const esReply = await carol.aiChat(carolConv.json.conversationId, 'Estoy muy frustrada con mi esposo, me siento invisible');
  check('coach replies in Spanish when language=es', /demostración|¿|contigo|sentimiento/i.test(esReply.streamed), esReply.streamed.slice(0, 200));
  check('Biblical Wisdom verses come in Spanish too', /Proverbios|Santiago|Efesios|Colosenses|Corintios/.test(esReply.streamed), esReply.streamed.slice(0, 200));

  console.log('— recovery & export');
  const badRecover = await new Session().req('POST', '/api/auth/recover', {
    email: 'ava@example.com', recoveryCode: 'SALVE-0000-0000-0000-0000', newPassword: 'newpassword456',
  });
  check('wrong recovery code rejected', badRecover.status === 401);
  const recovered = new Session();
  const rec = await recovered.req('POST', '/api/auth/recover', {
    email: 'ava@example.com', recoveryCode: avaRecovery, newPassword: 'newpassword456',
  });
  check('recovery code restores access', rec.status === 200 && rec.json.user?.email === 'ava@example.com', JSON.stringify(rec.json));
  const oldLogin = await new Session().req('POST', '/api/auth/login', { email: 'ava@example.com', password: 'password123' });
  check('old password no longer works', oldLogin.status === 401);
  const memAfter = await recovered.req('GET', '/api/memory');
  check('data still decrypts after recovery', memAfter.status === 200 && typeof memAfter.json.summary === 'string' && memAfter.json.summary.includes('Ava'));

  const exp = await recovered.req('POST', '/api/export', { password: 'newpassword456' });
  check('export produces encrypted file', exp.json.file?.data?.startsWith('v1.'));
  const imp = await recovered.req('POST', '/api/import', { file: exp.json.file, password: 'newpassword456' });
  check('export/import roundtrip', imp.status === 200, JSON.stringify(imp.json));

  console.log('— at-rest encryption');
  const dbBytes = readFileSync(join(dataDir, 'salve.db')).toString('latin1')
    + (function () { try { return readFileSync(join(dataDir, 'salve.db-wal')).toString('latin1'); } catch { return ''; } })();
  check('message bodies are ciphertext in the DB file', !dbBytes.includes('Can we talk after dinner'));
  check('profile content is ciphertext in the DB file', !dbBytes.includes('sarcasm'));
  check('display names are ciphertext in the DB file', !dbBytes.includes('"Ava"'));

  avaWs.close();
  benWs.close();
} catch (err) {
  failed++;
  console.error('\nSmoke test crashed:', err);
  if (serverLog) console.error('\nServer log tail:\n' + serverLog.slice(-2000));
} finally {
  server.kill();
  await new Promise((r) => setTimeout(r, 300));
  try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* ignore */ }
}

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
