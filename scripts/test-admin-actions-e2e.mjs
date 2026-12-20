/**
 * Admin mail actions e2e on an isolated test database + local SMTP capture.
 *
 * Start the app with fake, non-secret env:
 *   MONGODB_URI=<owlprep_test_*> SMTP_HOST=127.0.0.1 SMTP_PORT=2526
 *   SMTP_SECURE=false SMTP_USER=test SMTP_PASS=test
 *   OWL_PREP_ADMIN_KEY=test-admin-key OWL_PREP_MUSE_KEY=test-muse-key
 *   npm start -- -p 3102
 * Then: BASE_URL=http://127.0.0.1:3102 node scripts/test-admin-actions-e2e.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import mongoose from 'mongoose';

const base = (process.env.BASE_URL || 'http://127.0.0.1:3102').replace(/\/$/, '');
const SMTP_PORT = 2526;
const ADMIN_KEY = 'test-admin-key';
const MUSE_KEY = 'test-muse-key';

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

function startSmtpCapture(port) {
  const messages = [];
  let waiters = [];
  const push = (msg) => {
    messages.push(msg);
    waiters = waiters.filter((w) => {
      if (messages.length >= w.n) { w.resolve(); return false; }
      return true;
    });
  };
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
            push(data);
            socket.write('250 2.0.0 Ok: queued\r\n');
          } else data += `${line}\r\n`;
          continue;
        }
        if (/^EHLO/i.test(line)) socket.write('250-localhost\r\n250-SIZE 10485760\r\n250 AUTH PLAIN\r\n');
        else if (/^HELO/i.test(line)) socket.write('250 localhost\r\n');
        else if (/^AUTH PLAIN/i.test(line)) socket.write('235 2.7.0 Authentication successful\r\n');
        else if (/^MAIL FROM/i.test(line)) { data = ''; socket.write('250 2.1.0 Ok\r\n'); }
        else if (/^RCPT TO/i.test(line)) socket.write('250 2.1.5 Ok\r\n');
        else if (/^DATA/i.test(line)) { inData = true; socket.write('354 End data\r\n'); }
        else if (/^QUIT/i.test(line)) { socket.write('221 Bye\r\n'); socket.end(); }
        else socket.write('250 2.0.0 Ok\r\n');
      }
    });
    socket.on('error', () => {});
  });
  return {
    server,
    messages,
    waitFor: (n) =>
      messages.length >= n
        ? Promise.resolve()
        : new Promise((resolve, reject) => {
            waiters.push({ n, resolve });
            setTimeout(() => reject(new Error(`timed out waiting for ${n} mails`)), 15000);
          }),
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

  const api = async (path, { key, body, method = 'GET' } = {}) => {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(key ? { 'x-owlprep-key': key } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, json: await res.json().catch(() => null) };
  };

  const testEmail = `mail-e2e-${Date.now()}@example.com`;
  await conn.db.collection('userprofiles').insertOne({
    email: testEmail,
    name: 'Mail E2E',
    role: 'STUDENT',
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const created = await api('/api/admin/newsletter', {
    key: ADMIN_KEY,
    method: 'POST',
    body: { action: 'campaign-create', title: 'E2E campaign', subject: 'E2E subject', htmlBody: '<p>E2E body</p>' },
  });
  assert.equal(created.status, 200, `campaign-create: ${JSON.stringify(created.json)}`);
  const campaignId = created.json.data._id;
  assert.ok(campaignId);

  const museTest = await api('/api/admin/newsletter', {
    key: MUSE_KEY,
    method: 'POST',
    body: { action: 'campaign-test', id: campaignId, to: testEmail },
  });
  assert.equal(museTest.status, 403, 'muse key must not test-send');

  const adminTest = await api('/api/admin/newsletter', {
    key: ADMIN_KEY,
    method: 'POST',
    body: { action: 'campaign-test', id: campaignId, to: testEmail },
  });
  assert.equal(adminTest.status, 200, `admin test-send: ${JSON.stringify(adminTest.json)}`);
  assert.equal(adminTest.json.data.mail.status, 'sent');

  const museNotice = await api('/api/admin/notifications', {
    key: MUSE_KEY,
    method: 'POST',
    body: { mode: 'single', email: testEmail, title: 'E2E notice', body: 'hello', sendEmail: true },
  });
  assert.equal(museNotice.status, 403, 'muse key must not send notifications');

  const adminNotice = await api('/api/admin/notifications', {
    key: ADMIN_KEY,
    method: 'POST',
    body: { mode: 'single', email: testEmail, title: 'E2E notice', body: 'hello', sendEmail: true },
  });
  assert.equal(adminNotice.status, 200, `admin notification: ${JSON.stringify(adminNotice.json)}`);
  assert.equal(adminNotice.json.data.inApp, 1);
  assert.equal(adminNotice.json.data.emailStats.sent, 1);

  await capture.waitFor(2);
  const logs = await conn.db
    .collection('email_log')
    .find({ template: { $in: ['newsletter_test', 'admin_broadcast'] } })
    .toArray();
  assert.equal(logs.length, 2, `expected 2 email logs, got ${logs.length}`);
  assert.ok(logs.every((l) => l.status === 'sent' && l.provider === 'smtp'));

  const inApp = await conn.db.collection('notifications').countDocuments({ recipientEmail: testEmail });
  assert.equal(inApp, 1);

  console.log('PASS admin mail actions e2e:', {
    museNewsletterTest: museTest.status,
    adminNewsletterTest: adminTest.json.data.mail.status,
    museNotification: museNotice.status,
    adminNotification: { inApp: adminNotice.json.data.inApp, email: adminNotice.json.data.emailStats.sent },
    emailLogs: logs.map((l) => `${l.template}:${l.status}/${l.provider}`),
    inAppNotifications: inApp,
  });
} finally {
  await capture.close().catch(() => {});
  if (conn) {
    if (dbName.startsWith('owlprep_test_')) await conn.dropDatabase().catch(() => {});
    await conn.close().catch(() => {});
  }
}
