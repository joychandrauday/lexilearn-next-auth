/**
 * Editorial end-to-end test against an isolated test database:
 * topic note draft → read back → practice question create → publish.
 *
 * Run against a local server started with MONGODB_URI pointing at a
 * `owlprep_test_*` database:
 *   BASE_URL=http://127.0.0.1:3102 node scripts/test-editorial-e2e.mjs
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

const taxonomy = JSON.parse(fs.readFileSync('lib/prepare/taxonomy.json', 'utf8'));
const topic = taxonomy.topics[0];
assert.ok(topic?.key, 'taxonomy topic missing');

const token = await encode({
  token: { sub: 'e2e-admin', id: 'e2e-admin', email: 'joychandrauday@gmail.com', name: 'E2E Admin', role: 'ADMIN' },
  secret,
  salt: 'authjs.session-token',
});
const cookie = `authjs.session-token=${token}`;

async function call(path, opts = {}) {
  const res = await fetch(`${base}${path}`, {
    ...opts,
    headers: {
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      cookie,
      ...(opts.headers || {}),
    },
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, json };
}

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

  const topics = await call('/api/admin/prepare?mode=topics');
  assert.equal(topics.status, 200, `topics failed: ${JSON.stringify(topics.json)}`);

  const noteText = `E2E নোট ${Date.now()} — এই টপিকের মূল নিয়ম ও উদাহরণ।`;
  const saved = await call('/api/admin/prepare', {
    method: 'POST',
    body: JSON.stringify({ action: 'save-note', topicKey: topic.key, categorySlug: null, noteBn: noteText, status: 'draft' }),
  });
  assert.equal(saved.status, 200, `save-note failed: ${JSON.stringify(saved.json)}`);

  const readBack = await call(`/api/admin/prepare?mode=note&topicKey=${encodeURIComponent(topic.key)}&categorySlug=`);
  assert.equal(readBack.status, 200);
  assert.equal(readBack.json.note?.noteBn, noteText);

  const question = `E2E প্রশ্ন ${Date.now()}: নিচের কোনটি সঠিক?`;
  const created = await call('/api/admin/prepare', {
    method: 'POST',
    body: JSON.stringify({
      action: 'create-practice',
      question,
      options: ['অপশন এক', 'অপশন দুই', 'অপশন তিন', 'অপশন চার'],
      correctIndex: 1,
      explanationBn: 'E2E ব্যাখ্যা — দ্বিতীয় অপশনটি সঠিক।',
      topicKey: topic.key,
      difficulty: 'medium',
    }),
  });
  assert.equal(created.status, 200, `create-practice failed: ${JSON.stringify(created.json)}`);
  const sourceId = created.json.sourceId;

  const queue = await call('/api/admin/prepare?mode=practice&reviewStatus=draft');
  assert.equal(queue.status, 200);
  assert.ok(queue.json.items.some((i) => i.sourceId === sourceId), 'practice question not in draft queue');

  const published = await call('/api/admin/prepare', {
    method: 'POST',
    body: JSON.stringify({ action: 'publish-practice', sourceId }),
  });
  assert.equal(published.status, 200, `publish failed: ${JSON.stringify(published.json)}`);

  console.log('PASS editorial e2e:', {
    topicsStatus: topics.status,
    noteSaved: true,
    noteReadBack: true,
    practiceCreated: sourceId,
    practicePublished: published.json.reviewStatus,
  });
} finally {
  if (conn) {
    if (dbName.startsWith('owlprep_test_')) await conn.dropDatabase().catch(() => {});
    await conn.close().catch(() => {});
  }
}
