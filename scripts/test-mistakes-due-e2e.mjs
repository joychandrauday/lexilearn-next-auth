/**
 * Phase 3 E2E test: Mistake revision due queue (1/3/7/14d)
 * Verifies:
 * 1. SM-2 intervals progress 1 -> 3 -> 7 -> 14d on correct answers
 * 2. Wrong answer resets repetitions=0 and interval=1d
 * 3. Seeded mistakes due today appear in due queue with QuestionBank variant lookup
 * 4. Reviewing a mistake correctly advances its dueDate out of today's due queue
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

  const testUri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_mistakes_phase3$2');
  process.env.MONGODB_URI = testUri;

  const req = createRequire(import.meta.url);
  const jiti = req('jiti')(process.cwd() + '/index.js');

  const { nextSm2 } = jiti('./lib/mistake-sm2.ts');
  const MistakeVault = jiti('./lib/models/MistakeVault.ts').default;
  const QuestionBankItem = jiti('./lib/models/QuestionBank.ts').default;

  // 1. Verify 1 / 3 / 7 / 14d progression + reset on wrong
  const s1 = nextSm2(undefined, 'good');
  assert.equal(s1.interval, 1);
  assert.equal(s1.repetitions, 1);

  const s2 = nextSm2(s1, 'good');
  assert.equal(s2.interval, 3);
  assert.equal(s2.repetitions, 2);

  const s3 = nextSm2(s2, 'good');
  assert.equal(s3.interval, 7);
  assert.equal(s3.repetitions, 3);

  const s4 = nextSm2(s3, 'good');
  assert.equal(s4.interval, 14);
  assert.equal(s4.repetitions, 4);

  const reset = nextSm2(s4, 'again');
  assert.equal(reset.interval, 1, 'Wrong answer resets interval to 1d');
  assert.equal(reset.repetitions, 0, 'Wrong answer resets repetitions to 0');

  // 2. Seed mistakes due today + repeatGroupId variant in isolated DB
  await mongoose.connect(testUri);
  try {
    await MistakeVault.deleteMany({});
    await QuestionBankItem.deleteMany({});

    const email = 'mistake-due-test@example.com';
    await QuestionBankItem.insertMany([
      {
        sourceId: 'test-q-orig',
        question: 'বাংলাদেশের সংবিধান কার্যকর হয় কবে?',
        options: ['১৬ ডিসেম্বর ১৯৭২', '২৬ মার্চ ১৯৭১', '১৭ এপ্রিল ১৯৭১', '১০ জানুয়ারি ১৯৭২'],
        correctAnswer: '১৬ ডিসেম্বর ১৯৭২',
        answerIndex: 0,
        subject: 'bangladesh',
        topic: 'Constitution',
        repeatGroupId: 'grp-const-1',
        isPublished: true,
        verified: 'cross-checked',
      },
      {
        sourceId: 'test-q-var',
        question: 'বাংলাদেশের সংবিধান কোন তারিখ থেকে কার্যকর হয়?',
        options: ['২৬ মার্চ ১৯৭১', '১৬ ডিসেম্বর ১৯৭২', '৪ নভেম্বর ১৯৭২', '১০ জানুয়ারি ১৯৭২'],
        correctAnswer: '১৬ ডিসেম্বর ১৯৭২',
        answerIndex: 1,
        subject: 'bangladesh',
        topic: 'Constitution',
        repeatGroupId: 'grp-const-1',
        isPublished: true,
        verified: 'cross-checked',
      },
    ]);

    const pastDue = new Date(Date.now() - 60_000);
    const created = await MistakeVault.create({
      userEmail: email,
      itemType: 'mcq',
      wordOrTitle: 'বাংলাদেশের সংবিধান কার্যকর হয় কবে?',
      correctMeaning: '১৬ ডিসেম্বর ১৯৭২',
      userFailedAnswer: '২৬ মার্চ ১৯৭১',
      questionSourceId: 'test-q-orig',
      subject: 'Bangladesh Affairs',
      topic: 'Constitution',
      sm2: {
        ease: 2.5,
        interval: 1,
        repetitions: 1,
        dueDate: pastDue,
      },
      failureCount: 1,
      isResolved: false,
    });

    const now = new Date();
    const dueBefore = await MistakeVault.countDocuments({
      userEmail: email,
      isResolved: false,
      $or: [
        { 'sm2.dueDate': { $lte: now } },
        { sm2: { $exists: false } },
        { 'sm2.dueDate': null },
      ],
    });
    assert.equal(dueBefore, 1, 'Seeded mistake must be due today');

    // Verify variant exists in same repeatGroupId
    const variants = await QuestionBankItem.find({
      repeatGroupId: 'grp-const-1',
      sourceId: { $ne: created.questionSourceId },
      isPublished: true,
    }).lean();
    assert.equal(variants.length, 1, 'Variant question resolved via repeatGroupId');

    // Simulate correct answer -> advances interval from 1d -> 3d
    created.sm2 = nextSm2(created.sm2, 'good');
    await created.save();
    assert.equal(created.sm2.interval, 3, 'Correct review advances 1d -> 3d');

    const dueAfter = await MistakeVault.countDocuments({
      userEmail: email,
      isResolved: false,
      $or: [
        { 'sm2.dueDate': { $lte: new Date() } },
        { sm2: { $exists: false } },
        { 'sm2.dueDate': null },
      ],
    });
    assert.equal(dueAfter, 0, 'Reviewed mistake is no longer due today');

    console.log('PASS Phase 3 Mistake Due Queue E2E:', {
      intervals: [s1.interval, s2.interval, s3.interval, s4.interval],
      resetInterval: reset.interval,
      dueBefore,
      dueAfter,
      variantFound: variants[0].sourceId,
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
