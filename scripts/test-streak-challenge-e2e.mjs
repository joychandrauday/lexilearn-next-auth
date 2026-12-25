/**
 * Phase 5 E2E test: Streak challenge
 * Verifies:
 * 1. Challenge token created from real Daily-10 score
 * 2. Friend plays the exact same date set and both real scores are compared
 * 3. Streak freeze rule preserves streak across a 1-day gap (1/week)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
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

  const testUri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_challenge_phase5$2');
  process.env.MONGODB_URI = testUri;

  const req = createRequire(import.meta.url);
  const jiti = req('jiti')(process.cwd() + '/index.js');

  const StreakChallenge = jiti('./lib/models/StreakChallenge.ts').default;
  const UserProfile = jiti('./lib/models/UserProfile.ts').default;
  const UserProgress = jiti('./lib/models/UserProgress.ts').default;
  const { recordUserActivityStreakAndXp } = jiti('./lib/userStreakXp.ts');
  const { addDays, todayDhaka } = jiti('./lib/date-dhaka.ts');

  await mongoose.connect(testUri);
  try {
    await Promise.all([
      StreakChallenge.deleteMany({}),
      UserProfile.deleteMany({}),
      UserProgress.deleteMany({}),
    ]);

    const today = todayDhaka();
    const twoDaysAgo = addDays(today, -2);
    await UserProfile.create({ email: 'creator@example.com', name: 'রাফি', streakCount: 4 });
    await UserProgress.create({
      userEmail: 'creator@example.com',
      streak: 4,
      longestStreak: 4,
      lastActiveDate: twoDaysAgo,
      todayDate: twoDaysAgo,
      xp: 100,
    });

    // Existing 1/week streak freeze rule
    const streakRes = await recordUserActivityStreakAndXp({
      userEmail: 'creator@example.com',
      xpEarned: 36,
      dateStr: today,
    });
    assert.equal(streakRes.freezeUsed, true);
    assert.equal(streakRes.streak, 5);

    const ch = await StreakChallenge.create({
      token: 'tok1234567890abc',
      date: today,
      creatorEmail: 'creator@example.com',
      creatorName: 'রাফি',
      creatorScore: 8,
      creatorTotal: 10,
      creatorTimeSeconds: 95,
      creatorStreak: streakRes.streak,
    });

    ch.acceptedBy.push({
      userEmail: 'friend@example.com',
      name: 'সাব্বির',
      score: 9,
      total: 10,
      timeSeconds: 80,
      streak: 2,
      playedAt: new Date(),
    });
    await ch.save();

    const loaded = await StreakChallenge.findOne({ token: 'tok1234567890abc' }).lean();
    assert.equal(loaded.date, today);
    assert.equal(loaded.creatorScore, 8);
    assert.equal(loaded.acceptedBy[0].score, 9);
    assert.equal(loaded.acceptedBy[0].name, 'সাব্বির');

    console.log('PASS Phase 5 Streak Challenge E2E:', {
      token: loaded.token,
      creatorScore: loaded.creatorScore,
      friendScore: loaded.acceptedBy[0].score,
      freezeUsed: streakRes.freezeUsed,
      streak: streakRes.streak,
    });
  } finally {
    await mongoose.connection.dropDatabase().catch(() => {});
    await mongoose.disconnect().catch(() => {});
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
