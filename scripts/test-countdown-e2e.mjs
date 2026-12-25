/**
 * Phase 4 E2E test: Exam countdown plan
 * Verifies:
 * 1. Followed circular with real examDate computes exact countdown & dailyQuota = ceil(remaining/days)
 * 2. Followed circular without examDate/deadline does NOT invent dates (dailyQuota = null)
 * 3. Progress bar reflects mastered topics (>=3 attempts, >=60% accuracy)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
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

  const testUri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_countdown_phase4$2');
  process.env.MONGODB_URI = testUri;

  const req = createRequire(import.meta.url);
  const jiti = req('jiti')(process.cwd() + '/index.js', {
    alias: {
      './prepare/taxonomy': path.resolve('lib/prepare/taxonomy.ts'),
    },
  });

  const { getExamCountdownsForUser } = jiti('./lib/exam-countdown.ts');
  const Circular = jiti('./lib/models/Circular.ts').default;
  const CategoryTopic = jiti('./lib/models/CategoryTopic.ts').default;
  const Attempt = jiti('./lib/models/Attempt.ts').default;
  const UserProfile = jiti('./lib/models/UserProfile.ts').default;

  await mongoose.connect(testUri);
  try {
    await Promise.all([
      Circular.deleteMany({}),
      CategoryTopic.deleteMany({}),
      Attempt.deleteMany({}),
      UserProfile.deleteMany({}),
    ]);

    const email = 'countdown-tester@example.com';

    // Seed 10 CategoryTopics for bcs
    await CategoryTopic.insertMany(
      Array.from({ length: 10 }, (_, i) => ({
        categorySlug: 'bcs',
        subjectKey: 'bangla',
        topicKey: `topic-${i + 1}`,
        questionCount: 20,
        repeatWeight: 1,
      }))
    );

    // Master 2 topics (3 attempts each, 100% correct) -> 8 topics remaining
    await Attempt.insertMany([
      { userEmail: email, source: 'daily10', topic: 'topic-1', isCorrect: true },
      { userEmail: email, source: 'daily10', topic: 'topic-1', isCorrect: true },
      { userEmail: email, source: 'daily10', topic: 'topic-1', isCorrect: true },
      { userEmail: email, source: 'mock', topic: 'topic-2', isCorrect: true },
      { userEmail: email, source: 'mock', topic: 'topic-2', isCorrect: true },
      { userEmail: email, source: 'mock', topic: 'topic-2', isCorrect: true },
    ]);

    const now = new Date();
    const in10Days = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);

    const cReal = await Circular.create({
      titleBn: 'বিসিএস প্রিলি সার্কুলার (রিয়েল ডেট)',
      organisation: 'BPSC',
      category: 'bcs',
      examDate: in10Days,
      sourceUrl: 'https://www.bpsc.gov.bd/',
      sourceName: 'BPSC',
      lastCheckedAt: now,
      status: 'exam',
    });

    const cNoDate = await Circular.create({
      titleBn: 'তারিখ অঘোষিত সার্কুলার',
      organisation: 'Bank',
      category: 'bank',
      examDate: null,
      deadline: null,
      sourceUrl: 'https://erecruitment.bb.org.bd/',
      sourceName: 'BB',
      lastCheckedAt: now,
      status: 'open',
    });

    await UserProfile.create({
      email,
      name: 'Countdown Tester',
      followedCircularIds: [String(cReal._id), String(cNoDate._id)],
      circularAlertsOptIn: true,
    });

    const res = await getExamCountdownsForUser(email);
    assert.equal(res.followed.length, 2);
    assert.equal(res.alertOptIn, true);

    const realItem = res.followed.find((x) => x.circularId === String(cReal._id));
    assert.ok(realItem);
    assert.ok(realItem.countdownDaysLeft >= 9 && realItem.countdownDaysLeft <= 11);
    assert.equal(realItem.totalTopics, 10);
    assert.equal(realItem.completedTopics, 2);
    assert.equal(realItem.topicsRemaining, 8);
    assert.equal(realItem.progressPercent, 20);
    assert.equal(realItem.dailyQuota, Math.ceil(8 / realItem.countdownDaysLeft));

    const noDateItem = res.followed.find((x) => x.circularId === String(cNoDate._id));
    assert.ok(noDateItem);
    assert.equal(noDateItem.countdownDaysLeft, null, 'No invented date');
    assert.equal(noDateItem.dailyQuota, null, 'No invented quota without real date');

    console.log('PASS Phase 4 Exam Countdown E2E:', {
      daysLeft: realItem.countdownDaysLeft,
      progressPercent: realItem.progressPercent,
      dailyQuota: realItem.dailyQuota,
      noDateQuota: noDateItem.dailyQuota,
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
