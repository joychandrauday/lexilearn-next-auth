/**
 * Retention system unit & DB integration verification on an isolated test DB.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import mongoose from 'mongoose';

import { AUDITED_EXAM_TRICKS } from '../lib/exam-tricks/seed-data.ts';
import { nextSm2 } from '../lib/mistake-sm2.ts';
import { addDays, dhakaWeekKey, todayDhaka } from '../lib/date-dhaka.ts';
import { notifyUserLogin, sendAdminDailyDigest } from '../lib/telegram.ts';
import { recordUserActivityStreakAndXp } from '../lib/userStreakXp.ts';
import UserProfile from '../lib/models/UserProfile.ts';
import UserProgress from '../lib/models/UserProgress.ts';

function readEnvFile() {
  if (!fs.existsSync('.env.local')) return {};
  const env = {};
  for (const line of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (m) env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  }
  return env;
}

// 1. Concept Lab grow40 + non-spoiled hook check
assert.ok(
  AUDITED_EXAM_TRICKS.length >= 40,
  `Expected >= 40 audited concepts, got ${AUDITED_EXAM_TRICKS.length}`
);
for (const c of AUDITED_EXAM_TRICKS) {
  assert.ok(c.hookQuestion && c.options?.length === 4, `Concept ${c.id} missing hookQuestion/options`);
}

// 2. Mistake SM-2 1/3/7d intervals
const r1 = nextSm2(undefined, 'good');
assert.equal(r1.interval, 1);
const r2 = nextSm2(r1, 'good');
assert.equal(r2.interval, 3);
const r3 = nextSm2(r2, 'good');
assert.equal(r3.interval, 7);

// 3. Telegram login notification (gap>7d flag, no password/IP) & daily digest
const sentMessages = [];
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    sentMessages.push(JSON.parse(body));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, result: { message_id: sentMessages.length } }));
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const savedEnv = {
  base: process.env.TELEGRAM_API_BASE,
  token: process.env.TELEGRAM_BOT_TOKEN,
  chat: process.env.TELEGRAM_CHAT_ID,
};
process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${port}`;
process.env.TELEGRAM_BOT_TOKEN = 'test-token';
process.env.TELEGRAM_CHAT_ID = '99999';

const oldDate = new Date(Date.now() - 9 * 24 * 60 * 60 * 1000);
const loginRes = await notifyUserLogin({
  email: 'learner@example.com',
  name: 'রাফি',
  targetExam: 'বিসিএস প্রিলিমিনারি (BCS)',
  previousActiveAt: oldDate,
  provider: 'credentials',
});
assert.equal(loginRes.ok, true);
assert.ok(sentMessages[0].text.includes('৭+ দিন পর ফিরেছেন'), 'gap>7d flag missing');
assert.ok(!sentMessages[0].text.toLowerCase().includes('password'));
assert.ok(!sentMessages[0].text.toLowerCase().includes('192.168'));

const digestRes = await sendAdminDailyDigest({
  dateStr: todayDhaka(),
  loginsCount: 12,
  completions: { daily10: 8, mocks: 2, mistakeReviews: 5, conceptAnswers: 14 },
  inactive3d: [{ email: 'a@example.com', name: 'A' }],
  inactive7d: [{ email: 'b@example.com', name: 'B' }],
});
assert.equal(digestRes.ok, true);
assert.ok(sentMessages[1].text.includes('দৈনিক অ্যাডমিন ডাইজেস্ট'));

server.close();
process.env.TELEGRAM_API_BASE = savedEnv.base;
process.env.TELEGRAM_BOT_TOKEN = savedEnv.token;
process.env.TELEGRAM_CHAT_ID = savedEnv.chat;

// 4. Streak + 1/week Freeze + 3-day milestone on isolated test DB
const fileEnv = readEnvFile();
const baseUri = process.env.TEST_MONGODB_URI || fileEnv.MONGODB_URI;
if (baseUri) {
  const testUri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_retention$2');
  process.env.MONGODB_URI = testUri;
  await mongoose.connect(testUri);
  try {
    const email = 'streak-test@example.com';
    const today = todayDhaka();
    const twoDaysAgo = addDays(today, -2);

    await UserProfile.deleteMany({ email });
    await UserProgress.deleteMany({ userEmail: email });

    await UserProfile.create({ email, name: 'Test', streakCount: 2 });
    await UserProgress.create({
      userEmail: email,
      streak: 2,
      longestStreak: 2,
      lastActiveDate: twoDaysAgo,
      todayDate: twoDaysAgo,
      xp: 20,
      level: 1,
    });

    const res = await recordUserActivityStreakAndXp({
      userEmail: email,
      xpEarned: 10,
      dateStr: today,
    });
    assert.equal(res.freezeUsed, true, 'expected 1/week freeze to preserve streak');
    assert.equal(res.streak, 3, 'expected streak to increment to 3');
    assert.equal(res.milestoneUnlocked, 3, 'expected 3-day milestone unlock');

    const updated = await UserProfile.findOne({ email }).lean();
    assert.equal(updated.streakFreezeWeek, dhakaWeekKey(new Date(`${today}T12:00:00+06:00`)));
    assert.ok(updated.badges.includes('৩ দিনের ধারা'));
  } finally {
    await mongoose.connection.dropDatabase().catch(() => {});
    await mongoose.disconnect().catch(() => {});
  }
}

console.log('PASS retention e2e:', {
  concepts: AUDITED_EXAM_TRICKS.length,
  sm2Intervals: [r1.interval, r2.interval, r3.interval],
  telegramAlerts: sentMessages.length,
  streakFreezeAndMilestone: Boolean(baseUri),
});
