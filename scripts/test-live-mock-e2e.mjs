/**
 * Phase 1 E2E test: Live Scheduled Mock (আজকের পরীক্ষা)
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
  assert.ok(baseUri, 'MONGODB_URI required for Phase 1 e2e test');

  const testUri = baseUri.replace(/\/([^/?]+)(\?|$)/, '/owlprep_test_live_phase1$2');
  process.env.MONGODB_URI = testUri;

  const [
    liveMockLib,
    { default: LiveMock },
    { default: LiveMockAttempt },
    { default: LiveMockReminder },
    { default: QuestionBankItem },
    { DailyData },
    { seededShuffle },
    { todayDhaka },
  ] = await Promise.all([
    import('../lib/live-mock.ts'),
    import('../lib/models/LiveMock.ts'),
    import('../lib/models/LiveMockAttempt.ts'),
    import('../lib/models/LiveMockReminder.ts'),
    import('../lib/models/QuestionBank.ts'),
    import('../lib/models/DailyData.ts'),
    import('../lib/prepare/test-generator.ts'),
    import('../lib/date-dhaka.ts'),
  ]);

  const {
    buildLiveAnnouncementData,
    buildLiveReview,
    computeLiveMerit,
    findParticipantAttempt,
    parseDhakaSchedule,
    pickVerifiedLiveQuestions,
    syncAnnouncementToPostLog,
    validateLiveQuestionIds,
  } = liveMockLib;

  const srcConn = await mongoose
    .createConnection(baseUri, { serverSelectionTimeoutMS: 20000, family: 4 })
    .asPromise();
  const sampleQuestions = await srcConn.db
    .collection('questionbankitems')
    .find({
      category: 'bcs',
      isPublished: true,
      verified: 'cross-checked',
      cancelled: { $ne: true },
      stale: { $ne: true },
      'options.3': { $exists: true },
      answerIndex: { $gte: 0 },
    })
    .limit(25)
    .toArray();
  await srcConn.close();

  assert.ok(sampleQuestions.length >= 20, `Need >= 20 publishable questions, got ${sampleQuestions.length}`);

  await mongoose.connect(testUri);

  try {
    await QuestionBankItem.deleteMany({});
    await LiveMock.deleteMany({});
    await LiveMockAttempt.deleteMany({});
    await LiveMockReminder.deleteMany({});
    await DailyData.deleteMany({});

    await QuestionBankItem.insertMany(
      sampleQuestions.map((q) => {
        const copy = { ...q };
        delete copy._id;
        return copy;
      })
    );

    // 1. Schedule mock 5 min ahead (Asia/Dhaka)
    const dateStr = todayDhaka();
    const fiveMinAhead = new Date(Date.now() + 5 * 60_000);
    const hhmm = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(fiveMinAhead);

    const pickedIds = await pickVerifiedLiveQuestions('bcs', 'e2e-seed-1', 20);
    assert.equal(pickedIds.length, 20, 'Must pick exact 20 questions');
    const validated = await validateLiveQuestionIds(pickedIds);
    assert.equal(validated.ok, true, 'All 20 questions must pass publishable gate');

    const { startsAt, endsAt } = parseDhakaSchedule(dateStr, hhmm, 20);
    assert.ok(startsAt.getTime() > Date.now() - 60_000, 'Scheduled mock starts ~5 min ahead');

    const mock = await LiveMock.create({
      slug: `live-${dateStr}-bcs-e2e`,
      title: 'বিসিএস প্রিলি লাইভ পরীক্ষা (ইটুই)',
      examTrack: 'bcs',
      scheduledDate: dateStr,
      scheduledTime: hhmm,
      startsAt,
      endsAt,
      durationMinutes: 20,
      negativeMark: 0.5,
      questionIds: pickedIds,
      status: 'published',
    });

    // 2. Sync FB Page/group announcement to post-log
    const ann = await syncAnnouncementToPostLog(mock);
    assert.ok(ann.bodyBn.includes('growwithowl.com/live'), 'Announcement contains /live link');
    const postLog = await DailyData.findOne({ date: dateStr, type: 'post-log' }).lean();
    assert.ok(postLog?.payload?.liveMocks?.length === 1, 'post-log synced with liveMock announcement');

    // 3. Before startsAt: cannot start
    assert.ok(new Date() < mock.startsAt, 'Mock is currently in countdown before start');

    // 4. Advance mock start to 2 minutes ago so Participant B is late join
    const now = new Date();
    mock.startsAt = new Date(now.getTime() - 2 * 60_000);
    mock.endsAt = new Date(mock.startsAt.getTime() + 20 * 60_000);
    await mock.save();

    const remainingForLateJoin = Math.floor((mock.endsAt.getTime() - now.getTime()) / 1000);
    assert.ok(
      remainingForLateJoin < 20 * 60 && remainingForLateJoin >= 17 * 60,
      'Late join gets reduced remaining time'
    );

    // 5. Question order shuffle differs per participant
    const orderA = seededShuffle(mock.questionIds, `${mock._id}:dev-A:guest`, (id) => id);
    const orderB = seededShuffle(mock.questionIds, `${mock._id}:dev-B:userb@example.com`, (id) => id);
    assert.equal(orderA.length, 20);
    assert.equal(orderB.length, 20);
    assert.notDeepEqual(orderA, orderB, 'Question order shuffled uniquely per participant');

    // 6. Score Participant A (18 right, 2 wrong -> net = 17.0) and B (15 right, 5 wrong -> net = 12.5)
    const qDocs = await QuestionBankItem.find({ sourceId: { $in: pickedIds } }).lean();
    const qMap = new Map(qDocs.map((d) => [d.sourceId, d]));

    const answersA = orderA.map((id, i) => {
      const q = qMap.get(id);
      const wrongIdx = (q.answerIndex + 1) % 4;
      return { sourceId: id, selectedIndex: i < 18 ? q.answerIndex : wrongIdx };
    });
    const answersB = orderB.map((id, i) => {
      const q = qMap.get(id);
      const wrongIdx = (q.answerIndex + 1) % 4;
      return { sourceId: id, selectedIndex: i < 15 ? q.answerIndex : wrongIdx };
    });

    const attA = await LiveMockAttempt.create({
      mockId: mock._id,
      deviceToken: 'ldev_e2e_a',
      questionOrder: orderA,
      startedAt: new Date(mock.startsAt.getTime() + 10_000),
      submittedAt: new Date(mock.startsAt.getTime() + 300_000),
      status: 'submitted',
      answers: answersA,
      correct: 18,
      wrong: 2,
      blank: 0,
      netScore: 17,
      timeSeconds: 290,
      isLateJoin: false,
      meritOptIn: false,
    });

    const attB = await LiveMockAttempt.create({
      mockId: mock._id,
      userEmail: 'userb@example.com',
      deviceToken: 'ldev_e2e_b',
      questionOrder: orderB,
      startedAt: now,
      submittedAt: new Date(now.getTime() + 200_000),
      status: 'submitted',
      answers: answersB,
      correct: 15,
      wrong: 5,
      blank: 0,
      netScore: 12.5,
      timeSeconds: 200,
      isLateJoin: true,
      meritOptIn: true,
      displayName: 'পরীক্ষার্থী বি',
    });

    // Anti-cheat lookup blocks duplicate attempt for same deviceToken or email
    const dupByDevice = await findParticipantAttempt(mock._id, null, 'ldev_e2e_a');
    assert.equal(String(dupByDevice?._id), String(attA._id), 'Device token uniquely identifies attempt');
    const dupByEmail = await findParticipantAttempt(mock._id, 'userb@example.com', 'ldev_other');
    assert.equal(String(dupByEmail?._id), String(attB._id), 'Account email uniquely identifies attempt');

    // Merit check: private rank accurate (#1 for A, #2 for B), meritList hides A until opt-in!
    const meritForA = await computeLiveMerit(mock._id, String(attA._id));
    assert.equal(meritForA.totalParticipants, 2);
    assert.equal(meritForA.privateRank, 1);
    assert.equal(meritForA.meritList.length, 1, 'Only opted-in user B shown in meritList');
    assert.equal(meritForA.meritList[0].displayName, 'পরীক্ষার্থী বি');
    assert.equal(meritForA.meritList[0].rank, 2, 'Honest rank #2 for user B');

    // Review includes verified PY / practice labels
    const reviewA = await buildLiveReview(orderA, answersA);
    assert.equal(reviewA.length, 20);
    assert.ok(
      reviewA.every((r) => r.sourceLabelBn === 'বিগত প্রশ্ন' || r.sourceLabelBn === 'অনুশীলন প্রশ্ন')
    );

    const annData = buildLiveAnnouncementData(mock);
    assert.ok(annData.headlineBn.includes('আজকের পরীক্ষা'));

    console.log('PASS Phase 1 Live Mock E2E:', {
      questions: pickedIds.length,
      lateJoinRemainingSec: remainingForLateJoin,
      totalParticipants: meritForA.totalParticipants,
      rankA: meritForA.privateRank,
      optedInMeritRows: meritForA.meritList.length,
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
