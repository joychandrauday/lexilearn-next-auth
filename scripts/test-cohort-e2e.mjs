/**
 * Phase 6 E2E test: Weekly cohort rank
 * Verifies:
 * 1. Weekly window resets Saturday in Asia/Dhaka
 * 2. <10 participants returns honest "আরও অংশগ্রহণকারী দরকার" with null rank/percentile
 * 3. >=10 opted-in participants in same track returns private rank + percentile
 * 4. Different exam tracks stay strictly isolated; no global board returned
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

  const testUri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_cohort_phase6$2');
  process.env.MONGODB_URI = testUri;

  const req = createRequire(import.meta.url);
  const jiti = req('jiti')(process.cwd() + '/index.js');

  const { dhakaSaturdayWeekRange } = jiti('./lib/date-dhaka.ts');
  const { getWeeklyCohortForUser } = jiti('./lib/weekly-cohort.ts');
  const UserProfile = jiti('./lib/models/UserProfile.ts').default;
  const Attempt = jiti('./lib/models/Attempt.ts').default;

  // 1. Saturday reset math (2026-12-25 is Friday -> weekStart should be Saturday 2026-12-19)
  const fri = new Date('2026-12-25T15:00:00+06:00');
  const friRange = dhakaSaturdayWeekRange(fri);
  assert.equal(friRange.weekStart, '2026-12-19');
  assert.equal(friRange.weekEnd, '2026-12-25');

  const sat = new Date('2026-12-26T00:05:00+06:00');
  const satRange = dhakaSaturdayWeekRange(sat);
  assert.equal(satRange.weekStart, '2026-12-26', 'Resets Saturday 00:00 Asia/Dhaka');

  await mongoose.connect(testUri);
  try {
    await Promise.all([UserProfile.deleteMany({}), Attempt.deleteMany({})]);

    // Seed 5 opted-in BCS users (< 10) + 1 bank user
    for (let i = 1; i <= 5; i++) {
      const email = `bcs${i}@example.com`;
      await UserProfile.create({
        email,
        name: `BCS ${i}`,
        cohortOptIn: true,
        cohortTrack: 'bcs',
      });
      await Attempt.insertMany(
        Array.from({ length: i }, () => ({
          userEmail: email,
          source: 'daily10',
          isCorrect: true,
          answeredAt: fri,
        }))
      );
    }

    await UserProfile.create({
      email: 'bank1@example.com',
      name: 'Bank 1',
      cohortOptIn: true,
      cohortTrack: 'bb-ad',
    });
    await Attempt.create({
      userEmail: 'bank1@example.com',
      source: 'daily10',
      isCorrect: true,
      answeredAt: fri,
    });

    const under10 = await getWeeklyCohortForUser('bcs5@example.com', fri);
    assert.equal(under10.participantsCount, 5);
    assert.equal(under10.eligible, false);
    assert.equal(under10.privateRank, null);
    assert.equal(under10.percentile, null);
    assert.equal(under10.messageBn, 'আরও অংশগ্রহণকারী দরকার');

    // Add 5 more opted-in BCS users -> total 10 active participants
    for (let i = 6; i <= 10; i++) {
      const email = `bcs${i}@example.com`;
      await UserProfile.create({
        email,
        name: `BCS ${i}`,
        cohortOptIn: true,
        cohortTrack: 'bcs',
      });
      await Attempt.insertMany(
        Array.from({ length: i }, () => ({
          userEmail: email,
          source: 'daily10',
          isCorrect: true,
          answeredAt: fri,
        }))
      );
    }

    const at10Top = await getWeeklyCohortForUser('bcs10@example.com', fri);
    assert.equal(at10Top.participantsCount, 10, 'Strictly BCS track only (bank user excluded)');
    assert.equal(at10Top.eligible, true);
    assert.equal(at10Top.privateRank, 1);
    assert.equal(at10Top.percentile, 100);
    assert.equal(at10Top.entries, undefined, 'No global board exposed');

    // Verify reset on Saturday drops previous week's attempts
    const afterReset = await getWeeklyCohortForUser('bcs10@example.com', sat);
    assert.equal(afterReset.participantsCount, 0);
    assert.equal(afterReset.privateRank, null);
    assert.equal(afterReset.messageBn, 'আরও অংশগ্রহণকারী দরকার');

    console.log('PASS Phase 6 Weekly Cohort E2E:', {
      under10Msg: under10.messageBn,
      at10Rank: at10Top.privateRank,
      at10Percentile: at10Top.percentile,
      afterSatResetCount: afterReset.participantsCount,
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
