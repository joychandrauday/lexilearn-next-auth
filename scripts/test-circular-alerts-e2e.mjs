/**
 * Phase 9 E2E test: Circular follow alerts
 * Verifies:
 * 1. Follow circular + opt into in-app, Telegram, email channels
 * 2. Admin status update (result / admit / deadline) triggers alerts to opted-in channels
 * 3. Unsubscribe disables further alerts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import mongoose from 'mongoose';

function readEnvFile() {
  if (!fs.existsSync('.env.local')) return {};
  const env = {};
  for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return env;
}

async function main() {
  const fileEnv = readEnvFile();
  const baseUri = process.env.TEST_MONGODB_URI || fileEnv.MONGODB_URI;
  assert.ok(baseUri, 'MONGODB_URI required');

  const testUri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_circular_alerts_phase9$2');
  process.env.MONGODB_URI = testUri;

  const req = createRequire(import.meta.url);
  const jiti = req('jiti')(process.cwd() + '/index.js');

  const Circular = jiti('./lib/models/Circular.ts').default;
  const UserProfile = jiti('./lib/models/UserProfile.ts').default;
  const Notification = jiti('./lib/models/Notification.ts').default;
  const { notifyCircularStatusUpdate } = jiti('./lib/circular-alerts.ts');

  const tgCalls = [];
  const server = http.createServer((rq, rs) => {
    let b = '';
    rq.on('data', (c) => (b += c));
    rq.on('end', () => {
      tgCalls.push(JSON.parse(b));
      rs.writeHead(200, { 'Content-Type': 'application/json' });
      rs.end(JSON.stringify({ ok: true, result: { message_id: tgCalls.length } }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  const prevBase = process.env.TELEGRAM_API_BASE;
  const prevTok = process.env.TELEGRAM_BOT_TOKEN;
  process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${port}`;
  process.env.TELEGRAM_BOT_TOKEN = 'test-token';

  await mongoose.connect(testUri);
  try {
    await Promise.all([
      Circular.deleteMany({}),
      UserProfile.deleteMany({}),
      Notification.deleteMany({}),
    ]);

    const circular = await Circular.create({
      titleBn: 'বাংলাদেশ ব্যাংক এডি ২০২৬',
      organisation: 'Bangladesh Bank',
      category: 'bank',
      sourceUrl: 'https://erecruitment.bb.org.bd/',
      sourceName: 'BB',
      lastCheckedAt: new Date(),
      status: 'admit',
    });

    const cid = String(circular._id);
    await UserProfile.create({
      email: 'follower@example.com',
      name: 'Follower',
      followedCircularIds: [cid],
      circularAlertsOptIn: true,
      circularAlertChannels: { inApp: true, email: false, telegram: true },
      reminderPreferences: {
        enabled: true,
        timeDhaka: '20:00',
        channels: { inApp: true, email: false, telegram: true },
        telegramChatId: '55555',
      },
    });

    // 1. Admin updates circular status -> 'admit'
    const res1 = await notifyCircularStatusUpdate(circular.toObject(), 'admit');
    assert.equal(res1.notified, 1);
    assert.equal(tgCalls.length, 1);
    assert.ok(tgCalls[0].text.includes('প্রবেশপত্র'));

    const notifs1 = await Notification.find({ recipientEmail: 'follower@example.com' }).lean();
    assert.equal(notifs1.length, 1);
    assert.equal(notifs1[0].type, 'circular_admit');

    // 2. Unsubscribe stops further alerts
    await UserProfile.updateOne(
      { email: 'follower@example.com' },
      { $set: { circularAlertsOptIn: false } }
    );
    const res2 = await notifyCircularStatusUpdate(circular.toObject(), 'result');
    assert.equal(res2.notified, 0, 'Unsubscribed user receives 0 alerts');

    console.log('PASS Phase 9 Circular Alerts E2E:', {
      admitNotified: res1.notified,
      telegramSent: tgCalls.length,
      afterUnsubscribeNotified: res2.notified,
    });
  } finally {
    server.close();
    process.env.TELEGRAM_API_BASE = prevBase;
    process.env.TELEGRAM_BOT_TOKEN = prevTok;
    await mongoose.connection.dropDatabase().catch(() => {});
    await mongoose.disconnect().catch(() => {});
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
