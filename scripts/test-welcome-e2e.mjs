/**
 * Welcome-mail e2e on an isolated test database + local SMTP capture.
 *
 * Start the app with fake (non-secret) SMTP env pointing at the capture port:
 *   MONGODB_URI=<owlprep_test_*> SMTP_HOST=127.0.0.1 SMTP_PORT=2526
 *   SMTP_SECURE=false SMTP_USER=test SMTP_PASS=test
 *   SMTP_FROM="OwlPrep Test <test@example.com>"
 *   npm start -- -p 3102
 * Then: BASE_URL=http://127.0.0.1:3102 node scripts/test-welcome-e2e.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import mongoose from 'mongoose';

const base = (process.env.BASE_URL || 'http://127.0.0.1:3102').replace(/\/$/, '');
const SMTP_PORT = 2526;

function readEnvFile() {
  if (!fs.existsSync('.env.local')) return {};
  const env = {};
  for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return env;
}

const fileEnv = readEnvFile();
let mongoUri = process.env.TEST_MONGODB_URI;
if (!mongoUri) {
  const prod = fileEnv.MONGODB_URI;
  assert.ok(prod, 'MONGODB_URI missing in .env.local');
  mongoUri = prod.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_ops$2');
}
const dbName = new URL(mongoUri.replace(/^mongodb(\+srv)?:\/\//, 'http://')).pathname.replace(/^\//, '').split('?')[0];
assert.ok(dbName.startsWith('owlprep_test_'), `refusing non-test database "${dbName}"`);

/** Minimal SMTP sink: accepts AUTH PLAIN, captures DATA. */
function startSmtpCapture(port) {
  const messages = [];
  let resolveNext = null;
  const server = net.createServer((socket) => {
    socket.write('220 localhost ESMTP\r\n');
    let buffer = '';
    let inData = false;
    let data = '';
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      let idx;
      while ((idx = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        if (inData) {
          if (line === '.') {
            inData = false;
            messages.push(data);
            const resolve = resolveNext;
            resolveNext = null;
            if (resolve) resolve(data);
            socket.write('250 2.0.0 Ok: queued\r\n');
          } else {
            data += `${line}\r\n`;
          }
          continue;
        }
        if (/^EHLO/i.test(line)) {
          socket.write('250-localhost\r\n250-SIZE 10485760\r\n250 AUTH PLAIN\r\n');
        } else if (/^HELO/i.test(line)) socket.write('250 localhost\r\n');
        else if (/^AUTH PLAIN/i.test(line)) socket.write('235 2.7.0 Authentication successful\r\n');
        else if (/^MAIL FROM/i.test(line)) { data = ''; socket.write('250 2.1.0 Ok\r\n'); }
        else if (/^RCPT TO/i.test(line)) socket.write('250 2.1.5 Ok\r\n');
        else if (/^DATA/i.test(line)) { inData = true; socket.write('354 End data with <CR><LF>.<CR><LF>\r\n'); }
        else if (/^QUIT/i.test(line)) { socket.write('221 Bye\r\n'); socket.end(); }
        else socket.write('250 2.0.0 Ok\r\n');
      }
    });
    socket.on('error', () => {});
  });
  const nextMessage = () => new Promise((resolve) => { resolveNext = resolve; });
  return {
    server,
    nextMessage,
    messages,
    listen: () => new Promise((resolve) => server.listen(port, '127.0.0.1', resolve)),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

const capture = startSmtpCapture(SMTP_PORT);
let conn;
try {
  let up = false;
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(`${base}/robots.txt`)).ok) { up = true; break; }
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  assert.ok(up, `server not reachable at ${base}`);

  await capture.listen();
  conn = await mongoose.createConnection(mongoUri).asPromise();
  await conn.db.collection('email_log').deleteMany({ template: 'welcome' });

  const email = `welcome-e2e-${Date.now()}@example.com`;
  const incoming = capture.nextMessage();

  const res = await fetch(`${base}/api/mobile/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'testpass123', name: 'Welcome E2E', targetExam: 'বিসিএস' }),
  });
  assert.equal(res.status, 200, `register failed ${res.status}`);

  const raw = await Promise.race([
    incoming,
    new Promise((_, reject) => setTimeout(() => reject(new Error('welcome mail not captured')), 15000)),
  ]);
  assert.ok(String(raw).includes(email), 'captured mail does not address the new user');

  // The SMTP capture resolves before the fire-and-forget log/stamp tail runs.
  let logs = [];
  for (let i = 0; i < 20; i++) {
    logs = await conn.db.collection('email_log').find({ template: 'welcome', to: email }).toArray();
    if (logs.length) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  assert.equal(logs.length, 1, `expected 1 welcome email log, got ${logs.length}`);
  assert.equal(logs[0].status, 'sent');
  assert.equal(logs[0].provider, 'smtp');

  // The log is written before the profile stamp; allow the fire-and-forget
  // tail to finish instead of assuming a fixed delay.
  let profile = null;
  for (let i = 0; i < 20; i++) {
    profile = await conn.db.collection('userprofiles').findOne({ email });
    if (profile?.welcomeEmailSentAt) break;
    await new Promise((r) => setTimeout(r, 400));
  }
  assert.ok(profile?.welcomeEmailSentAt, 'welcomeEmailSentAt was not stamped');

  const duplicate = await fetch(`${base}/api/mobile/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'testpass123', name: 'Welcome E2E', targetExam: 'বিসিএস' }),
  });
  assert.equal(duplicate.status, 409);
  await new Promise((r) => setTimeout(r, 800));
  const after = await conn.db.collection('email_log').countDocuments({ template: 'welcome', to: email });
  assert.equal(after, 1, 'welcome mail must never be sent twice');

  console.log('PASS welcome e2e:', {
    register: 200,
    smtpCaptured: true,
    emailLog: 'sent/smtp',
    stamp: 'welcomeEmailSentAt set',
    duplicateRegister: 409,
    welcomeLogsAfterDuplicate: after,
  });
} finally {
  await capture.close().catch(() => {});
  if (conn) {
    if (dbName.startsWith('owlprep_test_')) await conn.dropDatabase().catch(() => {});
    await conn.close().catch(() => {});
  }
}
