/**
 * Feedback end-to-end test: submit → admin moves to done → in-app
 * notification + email log for the requester.
 *
 * Run against a locally started server that uses an ISOLATED test database:
 *   BASE_URL=http://127.0.0.1:3102 node scripts/test-feedback-e2e.mjs
 *
 * The test derives a `owlprep_test_*` database from .env.local when
 * TEST_MONGODB_URI is not supplied, refuses anything else, and drops only
 * that verified test database at the end. Secrets are never printed.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import mongoose from 'mongoose';
import { encode } from 'next-auth/jwt';

const base = (process.env.BASE_URL || 'http://127.0.0.1:3102').replace(/\/$/, '');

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
const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || fileEnv.AUTH_SECRET || fileEnv.NEXTAUTH_SECRET;
assert.ok(secret, 'AUTH_SECRET/NEXTAUTH_SECRET missing');

let mongoUri = process.env.TEST_MONGODB_URI;
if (!mongoUri) {
  const prod = fileEnv.MONGODB_URI;
  assert.ok(prod, 'MONGODB_URI missing in .env.local');
  mongoUri = prod.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_ops$2');
}
const dbName = new URL(mongoUri.replace(/^mongodb(\+srv)?:\/\//, 'http://')).pathname.replace(/^\//, '').split('?')[0];
assert.ok(dbName.startsWith('owlprep_test_'), `refusing non-test database "${dbName}"`);

async function cookieFor(payload) {
  const token = await encode({ token: payload, secret, salt: 'authjs.session-token' });
  return `authjs.session-token=${token}`;
}

async function api(path, opts = {}) {
  const res = await fetch(`${base}${path}`, {
    ...opts,
    headers: {
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.cookie ? { cookie: opts.cookie } : {}),
      ...(opts.headers || {}),
    },
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, json };
}

const studentEmail = `e2e-student-${Date.now()}@example.com`;
const studentCookie = await cookieFor({ sub: 'e2e-student', id: 'e2e-student', email: studentEmail, name: 'E2E Student', role: 'STUDENT' });
const adminCookie = await cookieFor({ sub: 'e2e-admin', id: 'e2e-admin', email: 'joychandrauday@gmail.com', name: 'E2E Admin', role: 'ADMIN' });

let conn;
let feedbackId;
try {
  // Wait for the test server.
  let up = false;
  for (let i = 0; i < 40; i++) {
    try {
      if ((await fetch(`${base}/robots.txt`)).ok) { up = true; break; }
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  assert.ok(up, `server not reachable at ${base}`);

  conn = await mongoose.createConnection(mongoUri).asPromise();

  const submitted = await api('/api/feedback', {
    method: 'POST',
    cookie: studentCookie,
    body: JSON.stringify({
      type: 'feature',
      title: 'E2E: ডার্ক মোড দরকার',
      description: 'রাতের বেলা পড়ার জন্য ডার্ক মোড থাকলে চোখ আরাম পায়।',
      exam: 'বিসিএস',
    }),
  });
  assert.equal(submitted.status, 201, `submit failed: ${JSON.stringify(submitted.json)}`);
  feedbackId = submitted.json.request._id;
  assert.ok(feedbackId);

  const sequence = ['reviewing', 'planned', 'in-progress', 'done'];
  const applied = [];
  for (const status of sequence) {
    const patched = await api('/api/admin/feedback', {
      method: 'PATCH',
      cookie: adminCookie,
      body: JSON.stringify({
        id: feedbackId,
        status,
        adminReply: status === 'done' ? 'ডার্ক মোড লাইভ হয়েছে।' : '',
        releaseUrl: status === 'done' ? 'https://growwithowl.com/feedback' : '',
        releaseNote: status === 'done' ? 'প্রোফাইল থেকে থিম বদলানো যাবে।' : '',
      }),
    });
    assert.equal(patched.status, 200, `PATCH ${status} failed: ${JSON.stringify(patched.json)}`);
    applied.push(status);
  }

  const inbox = await api('/api/notifications?limit=20', { cookie: studentCookie });
  assert.equal(inbox.status, 200);
  assert.ok(inbox.json.unreadCount >= sequence.length, `expected >= ${sequence.length} unread, got ${inbox.json.unreadCount}`);
  const doneNote = inbox.json.items.find((n) => /সম্পন্ন/.test(n.title));
  assert.ok(doneNote, 'done notification missing');

  const emailLogs = await conn.db.collection('email_log').find({ relatedType: 'feedback', relatedId: String(feedbackId) }).toArray();
  assert.ok(emailLogs.length >= sequence.length, `expected ${sequence.length} email logs, got ${emailLogs.length}`);
  const emailStatuses = emailLogs.map((e) => e.status);

  const finalDoc = await conn.db.collection('feedbackrequests').findOne({ _id: new mongoose.Types.ObjectId(String(feedbackId)) });
  assert.equal(finalDoc.status, 'done');

  console.log('PASS feedback e2e:', {
    submitted: 'new',
    transitions: applied,
    notificationsUnread: inbox.json.unreadCount,
    emailLogs: emailLogs.length,
    emailStatuses: [...new Set(emailStatuses)],
    finalStatus: finalDoc.status,
  });
} finally {
  if (conn) {
    if (dbName.startsWith('owlprep_test_')) await conn.dropDatabase().catch(() => {});
    await conn.close().catch(() => {});
  }
}
