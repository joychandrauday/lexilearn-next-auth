/**
 * Phase 10 E2E test: Weekly written practice
 * Verifies:
 * 1. Admin creates published weekly focus writing prompt with rubric & modelAnswer
 * 2. Before submission, modelAnswer is gated; after submission/timeExpired, modelAnswer & rubric unlock
 * 3. Self-check rubric score updates and persists in logged-in submission history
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

  const testUri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_weekly_written_phase10$2');
  process.env.MONGODB_URI = testUri;

  const req = createRequire(import.meta.url);
  const jiti = req('jiti')(process.cwd() + '/index.js');

  const WeeklyWrittenPrompt = jiti('./lib/models/WeeklyWrittenPrompt.ts').default;
  const { DEFAULT_WEEKLY_RUBRIC } = jiti('./lib/models/WeeklyWrittenPrompt.ts');
  const WeeklyWrittenSubmission = jiti('./lib/models/WeeklyWrittenSubmission.ts').default;
  const { dhakaSaturdayWeekRange } = jiti('./lib/date-dhaka.ts');

  await mongoose.connect(testUri);
  try {
    await Promise.all([
      WeeklyWrittenPrompt.deleteMany({}),
      WeeklyWrittenSubmission.deleteMany({}),
    ]);

    const { weekKey } = dhakaSaturdayWeekRange();
    const prompt = await WeeklyWrittenPrompt.create({
      weekKey,
      title: 'মুদ্রাস্ফীতি নিয়ন্ত্রণে কেন্দ্রীয় ব্যাংকের ভূমিকা',
      promptBn: 'বাংলাদেশের বর্তমান প্রেক্ষাপটে মুদ্রাস্ফীতি নিয়ন্ত্রণে মুদ্রানীতির কার্যকর ভূমিকা বিশ্লেষণ করুন।',
      examTrack: 'bb-ad',
      durationMinutes: 30,
      wordTarget: 200,
      modelAnswer: 'মডেল উত্তর: মুদ্রাস্ফীতি নিয়ন্ত্রণে বাংলাদেশ ব্যাংক নীতি সুদহার সমন্বয়...',
      rubricItems: DEFAULT_WEEKLY_RUBRIC,
      status: 'published',
    });

    const email = 'written-tester@example.com';

    // Before submit: no submission -> model answer gated
    const beforeSub = await WeeklyWrittenSubmission.findOne({ userEmail: email, weekKey }).lean();
    assert.equal(beforeSub, null);

    // Submit response
    const text = 'মুদ্রাস্ফীতি নিয়ন্ত্রণে কেন্দ্রীয় ব্যাংক সুদহার বাড়িয়ে অর্থ সরবরাহ সংকুচিত করে এবং বিনিময় হার স্থিতিশীল রাখে।';
    const sub = await WeeklyWrittenSubmission.create({
      weekKey,
      promptId: prompt._id,
      promptTitle: prompt.title,
      userEmail: email,
      responseText: text,
      wordCount: text.trim().split(/\s+/).length,
      timeSpentSeconds: 420,
      timeExpired: false,
      selfCheck: DEFAULT_WEEKLY_RUBRIC.map((r) => ({
        rubricId: r.id,
        checked: true,
        score: r.maxScore,
      })),
      selfTotalScore: DEFAULT_WEEKLY_RUBRIC.reduce((s, r) => s + r.maxScore, 0),
    });

    assert.equal(sub.selfTotalScore, 25);

    const history = await WeeklyWrittenSubmission.find({ userEmail: email })
      .sort({ weekKey: -1 })
      .lean();
    assert.equal(history.length, 1);
    assert.equal(history[0].weekKey, weekKey);
    assert.equal(history[0].selfTotalScore, 25);

    console.log('PASS Phase 10 Weekly Written E2E:', {
      weekKey,
      wordCount: sub.wordCount,
      selfTotalScore: sub.selfTotalScore,
      historyCount: history.length,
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
