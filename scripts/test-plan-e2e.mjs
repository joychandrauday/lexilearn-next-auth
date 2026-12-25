/**
 * Phase 2 E2E test: Weak-topic personal plan
 * Verifies:
 * 1. Wrong answers on a specific topic (>= min sample 3) produce that exact weak topic
 * 2. Weak topic card includes valid 1 note link + 10Q practice link + live MistakeVault count
 * 3. Today's plan has <= 3 tasks, checkbox persists in DB, tomorrow's plan is generated
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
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

  const testUri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_plan_phase2$2');
  process.env.MONGODB_URI = testUri;

  const { createRequire } = await import('node:module');
  const path = await import('node:path');
  const req = createRequire(import.meta.url);
  const jiti = req('jiti')(process.cwd() + '/index.js', {
    alias: {
      './prepare/taxonomy': path.default.resolve('lib/prepare/taxonomy.ts'),
    },
  });

  const planLib = jiti('./lib/personal-plan.ts');
  const Attempt = jiti('./lib/models/Attempt.ts').default;
  const MistakeVault = jiti('./lib/models/MistakeVault.ts').default;
  const UserProfile = jiti('./lib/models/UserProfile.ts').default;
  const DailyPlan = jiti('./lib/models/DailyPlan.ts').default;
  const { todayDhaka } = jiti('./lib/date-dhaka.ts');
  const { PREPARE_TOPICS } = jiti('./lib/prepare/taxonomy.ts');

  const {
    computeWeakTopicsForUser,
    computeWeakTopicsFromSessionItems,
    getOrGenerateUserPlan,
    togglePlanTask,
  } = planLib;

  await mongoose.connect(testUri);
  try {
    await Promise.all([
      Attempt.deleteMany({}),
      MistakeVault.deleteMany({}),
      UserProfile.deleteMany({}),
      DailyPlan.deleteMany({}),
    ]);

    const email = 'plan-tester@example.com';
    await UserProfile.create({
      email,
      name: 'Plan Tester',
      targetExam: 'বিসিএস প্রিলিমিনারি (BCS)',
    });

    // Pick two real topics from taxonomy
    const targetTopic = PREPARE_TOPICS[0]; // e.g. Bangla / first topic
    const strongTopic = PREPARE_TOPICS[1];
    assert.ok(targetTopic && strongTopic);

    // Seed 4 wrong attempts + 1 correct on targetTopic (20% accuracy, >=3 sample)
    // and 4 correct on strongTopic (100% accuracy)
    await Attempt.insertMany([
      { userEmail: email, source: 'daily10', subject: 'Bangla', topic: targetTopic.canonical, isCorrect: false },
      { userEmail: email, source: 'daily10', subject: 'Bangla', topic: targetTopic.canonical, isCorrect: false },
      { userEmail: email, source: 'mock', subject: 'Bangla', topic: targetTopic.canonical, isCorrect: false },
      { userEmail: email, source: 'mock', subject: 'Bangla', topic: targetTopic.canonical, isCorrect: false },
      { userEmail: email, source: 'mock', subject: 'Bangla', topic: targetTopic.canonical, isCorrect: true },
      { userEmail: email, source: 'daily10', subject: 'Bangla', topic: strongTopic.canonical, isCorrect: true },
      { userEmail: email, source: 'daily10', subject: 'Bangla', topic: strongTopic.canonical, isCorrect: true },
      { userEmail: email, source: 'daily10', subject: 'Bangla', topic: strongTopic.canonical, isCorrect: true },
      { userEmail: email, source: 'daily10', subject: 'Bangla', topic: strongTopic.canonical, isCorrect: true },
    ]);

    // Seed 2 unresolved mistakes for targetTopic
    await MistakeVault.insertMany([
      {
        userEmail: email,
        itemType: 'mcq',
        wordOrTitle: 'Q1 wrong',
        correctMeaning: 'Ans 1',
        topic: targetTopic.canonical,
        isResolved: false,
      },
      {
        userEmail: email,
        itemType: 'mcq',
        wordOrTitle: 'Q2 wrong',
        correctMeaning: 'Ans 2',
        topic: targetTopic.canonical,
        isResolved: false,
      },
    ]);

    // 1. Weak topic computation matches exact topic + links + mistake count
    const weak = await computeWeakTopicsForUser(email, 'bcs', 3);
    assert.equal(weak.length, 1, 'Only topic with wrong answers & >=3 samples appears');
    assert.equal(weak[0].topicKey, targetTopic.key);
    assert.equal(weak[0].accuracy, 20);
    assert.equal(weak[0].mistakeCount, 2);
    assert.equal(weak[0].noteHref, `/prepare/bcs/${targetTopic.subjectKey}/${targetTopic.key}`);
    assert.equal(weak[0].practiceHref, `/tests/topic-bcs-${targetTopic.subjectKey}-${targetTopic.key}-10`);

    // 2. Plan generation: <= 3 tasks + tomorrow plan generated
    const today = todayDhaka();
    const plan = await getOrGenerateUserPlan(email, today);
    assert.ok(plan.tasks.length >= 1 && plan.tasks.length <= 3, 'Today plan max 3 tasks');
    assert.ok(plan.tomorrowTasks.length >= 1 && plan.tomorrowTasks.length <= 3, 'Tomorrow plan generated');
    assert.equal(plan.tasks[0].topicKey, targetTopic.key);
    assert.equal(plan.tasks[0].completed, false);

    // 3. Checkbox persist
    const toggled = await togglePlanTask(email, today, plan.tasks[0].id, true);
    assert.equal(toggled?.tasks[0].completed, true, 'Task completion persisted');

    const reloaded = await getOrGenerateUserPlan(email, today);
    assert.equal(reloaded.tasks[0].completed, true, 'Completion survives regeneration');

    // 4. Session wrong-answer helper works immediately for guests/users
    const sessionCards = await computeWeakTopicsFromSessionItems(
      [
        { topicCanonical: targetTopic.canonical, isCorrect: false },
        { topicCanonical: targetTopic.canonical, isCorrect: false },
        { topicCanonical: strongTopic.canonical, isCorrect: true },
      ],
      { categorySlug: 'bcs', userEmail: email }
    );
    assert.equal(sessionCards.length, 1);
    assert.equal(sessionCards[0].topicKey, targetTopic.key);
    assert.equal(sessionCards[0].mistakeCount, 2);

    console.log('PASS Phase 2 Personal Plan E2E:', {
      weakTopic: weak[0].topicKey,
      noteHref: weak[0].noteHref,
      practiceHref: weak[0].practiceHref,
      mistakeCount: weak[0].mistakeCount,
      todayTasks: plan.tasks.length,
      tomorrowTasks: plan.tomorrowTasks.length,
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
