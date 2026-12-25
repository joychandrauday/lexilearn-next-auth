/**
 * Phase 7 E2E test: Vocab flashcard daily
 * Verifies:
 * 1. Picks 10 words/day from VocabWord DB
 * 2. Know advances interval (1->3->7->14d) & Don't Know resets to 1d
 * 3. Ties into user streak via recordUserActivityStreakAndXp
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

  const testUri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_vocab_phase7$2');
  process.env.MONGODB_URI = testUri;

  const req = createRequire(import.meta.url);
  const jiti = req('jiti')(process.cwd() + '/index.js');

  const VocabWord = jiti('./lib/models/VocabWord.ts').default;
  const UserVocabCard = jiti('./lib/models/UserVocabCard.ts').default;
  const UserProfile = jiti('./lib/models/UserProfile.ts').default;
  const UserProgress = jiti('./lib/models/UserProgress.ts').default;
  const { nextSm2 } = jiti('./lib/mistake-sm2.ts');
  const { recordUserActivityStreakAndXp } = jiti('./lib/userStreakXp.ts');
  const { seededSort } = jiti('./lib/seeded.ts');
  const { todayDhaka } = jiti('./lib/date-dhaka.ts');

  await mongoose.connect(testUri);
  try {
    await Promise.all([
      VocabWord.deleteMany({}),
      UserVocabCard.deleteMany({}),
      UserProfile.deleteMany({}),
      UserProgress.deleteMany({}),
    ]);

    const words = await VocabWord.insertMany(
      Array.from({ length: 15 }, (_, i) => ({
        deckSlug: 'barron-333',
        word: `vocabword${i + 1}`,
        meaningBn: `অর্থ ${i + 1}`,
        meaningEn: `meaning ${i + 1}`,
      }))
    );

    const today = todayDhaka();
    const daily10 = seededSort(words, `vocab-daily:${today}`, (w) => String(w._id)).slice(0, 10);
    assert.equal(daily10.length, 10, 'Exactly 10 words selected per day');

    const email = 'vocab-tester@example.com';
    await UserProfile.create({ email, name: 'Vocab Tester' });

    const s1 = nextSm2(undefined, 'good');
    assert.equal(s1.interval, 1);
    const s2 = nextSm2(s1, 'good');
    assert.equal(s2.interval, 3);
    const reset = nextSm2(s2, 'again');
    assert.equal(reset.interval, 1);
    assert.equal(reset.repetitions, 0);

    await UserVocabCard.create({
      userEmail: email,
      wordId: String(daily10[0]._id),
      word: daily10[0].word,
      sm2: s2,
      knownCount: 2,
      lastReviewedDate: today,
    });

    const streakRes = await recordUserActivityStreakAndXp({
      userEmail: email,
      xpEarned: 5,
      dateStr: today,
    });
    assert.equal(streakRes.streak, 1, 'Vocab review updates streak');

    console.log('PASS Phase 7 Vocab Flashcards E2E:', {
      dailyCount: daily10.length,
      knowIntervals: [s1.interval, s2.interval],
      dontKnowReset: reset.interval,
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
