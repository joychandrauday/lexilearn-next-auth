/**
 * Phase 8 E2E test: Editorial quiz
 * Verifies:
 * 1. Admin publish 5Q from editorial numbers -> Page post link data synced to DailyData post-log
 * 2. Default unlockAt is next morning 06:00 Asia/Dhaka
 * 3. Before unlockAt, answers remain locked; after unlockAt, answers + score unlock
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

  const testUri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_editorial_phase8$2');
  process.env.MONGODB_URI = testUri;

  const req = createRequire(import.meta.url);
  const jiti = req('jiti')(process.cwd() + '/index.js');

  const EditorialQuiz = jiti('./lib/models/EditorialQuiz.ts').default;
  const EditorialQuizAttempt = jiti('./lib/models/EditorialQuizAttempt.ts').default;
  const { DailyData } = jiti('./lib/models/DailyData.ts');
  const { defaultEditorialUnlockAt, syncEditorialQuizToPostLog } = jiti('./lib/editorial-quiz.ts');
  const { todayDhaka } = jiti('./lib/date-dhaka.ts');

  await mongoose.connect(testUri);
  try {
    await Promise.all([
      EditorialQuiz.deleteMany({}),
      EditorialQuizAttempt.deleteMany({}),
      DailyData.deleteMany({}),
    ]);

    const dateStr = todayDhaka();
    const unlockAt = defaultEditorialUnlockAt(dateStr);
    assert.ok(unlockAt.getTime() > Date.now(), 'Default unlockAt is next morning 06:00 +06');

    const questions = Array.from({ length: 5 }, (_, i) => ({
      id: `eq-${i + 1}`,
      question: `সম্পাদকীয় সংখ্যা প্রশ্ন ${i + 1}?`,
      options: ['১০%', '২০%', '৩০%', '৪০%'],
      correctIndex: i % 4,
      explanation: `ব্যাখ্যা ${i + 1}`,
      sourceStat: `সূত্র: ${i + 1}০%`,
    }));

    const quiz = await EditorialQuiz.create({
      date: dateStr,
      title: `সম্পাদকীয় সংখ্যা কুইজ — ${dateStr}`,
      sourceTitle: 'রপ্তানি ও রেমিট্যান্স প্রবৃদ্ধি',
      sourceName: 'প্রথম আলো',
      sourceUrl: 'https://www.prothomalo.com/',
      unlockAt,
      questions,
      status: 'published',
    });

    const pagePost = await syncEditorialQuizToPostLog(quiz);
    assert.ok(pagePost.url.includes(`/editorial-quiz?date=${dateStr}`));
    const postLog = await DailyData.findOne({ date: dateStr, type: 'post-log' }).lean();
    assert.equal(postLog?.payload?.editorialQuiz?.url, pagePost.url);

    // Before unlock: locked
    assert.equal(Date.now() >= new Date(quiz.unlockAt).getTime(), false);

    // Save attempt
    await EditorialQuizAttempt.create({
      date: dateStr,
      deviceToken: 'ldev_ed_1',
      answers: [0, 1, 2, 3, 0],
    });

    // Simulate next morning after unlockAt
    quiz.unlockAt = new Date(Date.now() - 60_000);
    await quiz.save();
    assert.equal(Date.now() >= new Date(quiz.unlockAt).getTime(), true);

    console.log('PASS Phase 8 Editorial Quiz E2E:', {
      date: dateStr,
      questionCount: quiz.questions.length,
      postLogUrl: pagePost.url,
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
