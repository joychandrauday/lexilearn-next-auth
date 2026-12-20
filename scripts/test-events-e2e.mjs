/**
 * Internal analytics pipeline e2e on an isolated test database.
 * Requires a local server on 3102 using an owlprep_test_* database.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import mongoose from 'mongoose';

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
let mongoUri = process.env.TEST_MONGODB_URI;
if (!mongoUri) {
  const prod = fileEnv.MONGODB_URI;
  assert.ok(prod, 'MONGODB_URI missing in .env.local');
  mongoUri = prod.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_ops$2');
}
const dbName = new URL(mongoUri.replace(/^mongodb(\+srv)?:\/\//, 'http://')).pathname.replace(/^\//, '').split('?')[0];
assert.ok(dbName.startsWith('owlprep_test_'), `refusing non-test database "${dbName}"`);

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
  conn = await mongoose.createConnection(mongoUri).asPromise();
  await conn.db.collection('trackevents').deleteMany({ name: 'daily10_start' });

  const res = await fetch(`${base}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'daily10_start',
      path: '/daily-10',
      params: { date: '2026-12-20', total: 10, email: 'secret@example.com', user: 'xyz' },
    }),
  });
  assert.equal(res.status, 200);

  const docs = await conn.db.collection('trackevents').find({ name: 'daily10_start' }).toArray();
  assert.equal(docs.length, 1, `expected 1 event, got ${docs.length}`);
  assert.equal(docs[0].meta.date, '2026-12-20');
  assert.equal(docs[0].meta.total, 10);
  assert.equal(docs[0].meta.email, undefined, 'email must be stripped');
  assert.equal(docs[0].meta.user, undefined, 'user must be stripped');
  assert.ok(docs[0].sessionId, 'session id should be assigned');

  const bad = await fetch(`${base}/api/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'bad name!', path: '/' }),
  });
  assert.equal(bad.status, 400);

  console.log('PASS analytics events e2e:', {
    stored: docs.length,
    name: docs[0].name,
    piiStripped: true,
    sessionId: Boolean(docs[0].sessionId),
    invalidName: bad.status,
  });
} finally {
  if (conn) {
    if (dbName.startsWith('owlprep_test_')) await conn.dropDatabase().catch(() => {});
    await conn.close().catch(() => {});
  }
}
