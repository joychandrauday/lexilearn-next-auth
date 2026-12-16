/**
 * Verification for the prepare foundation (Phase 0–2 logic).
 * Run: npx tsx scripts/verify-prepare.ts     (SKIP_DB=1 to skip DB checks)
 * DB checks are read-only. Lib modules are imported dynamically AFTER
 * .env.local is loaded because lib/db.ts reads MONGODB_URI at load time.
 */
import fs from 'node:fs';

function loadEnvLocal() {
  try {
    const text = fs.readFileSync('.env.local', 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
    }
  } catch {
    /* optional when SKIP_DB */
  }
}

async function main() {
  loadEnvLocal();
  let failures = 0;
  const check = (name: string, cond: boolean, detail = '') => {
    console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
    if (!cond) failures += 1;
  };

  const { validateAllSeedBlueprints, SEED_BLUEPRINTS } = await import('../lib/prepare/blueprints');
  const { scoreAttempt, overtimeSeconds } = await import('../lib/prepare/scoring');
  const { computeCategoryTopics } = await import('../lib/prepare/frequency');
  const { allocateProportional, pickWithRepeatCap, seededShuffle } = await import('../lib/prepare/test-generator');
  const { mockSlug, subjectSlug, topicSlug, parseSetSlug } = await import('../lib/prepare/test-sets');
  const { PREPARE_SUBJECTS, PREPARE_TOPICS, topicKeyForBankRow } = await import('../lib/prepare/taxonomy');

  // 1. Blueprints
  const bpErrors = validateAllSeedBlueprints();
  check('blueprint validation (sums + sources)', bpErrors.length === 0, bpErrors.join('; '));
  check('11 blueprints seeded (8 prelim + 2 BCS written + 1 BB AD written)', SEED_BLUEPRINTS.length === 11, String(SEED_BLUEPRINTS.length));
  const writtenGeneral = SEED_BLUEPRINTS.find((b) => b.trackSlug === 'bcs-written-general');
  const writtenTech = SEED_BLUEPRINTS.find((b) => b.trackSlug === 'bcs-written-technical');
  check('BCS written general = 900 (200/200/200/100/100/100)', !!writtenGeneral && writtenGeneral.subjects.reduce((s, x) => s + x.marks, 0) === 900 && writtenGeneral.subjects[0].marks === 200 && writtenGeneral.kind === 'written');
  check('BCS written technical = 900 (Bangla 100, post-related 200)', !!writtenTech && writtenTech.subjects.reduce((s, x) => s + x.marks, 0) === 900 && writtenTech.subjects[0].marks === 100 && writtenTech.subjects.some((s) => s.labelBn === 'পদ-সংশ্লিষ্ট বিষয়' && s.marks === 200));
  check('written blueprints carry official BPSC source', [writtenGeneral, writtenTech].every((b) => b?.sourceUrl.startsWith('https://bpsc.gov.bd/') && b?.lastCheckedAt === '2026-12-16'));
  check('no bank-written blueprint (section marks unverified officially)', !SEED_BLUEPRINTS.some((b) => b.trackSlug === 'bank-written'));
  check('all current blueprints have sourceUrl + lastCheckedAt', SEED_BLUEPRINTS.filter((b) => b.isCurrent).every((b) => b.sourceUrl && b.lastCheckedAt));

  // 2. Scoring (worked example from the plan)
  const bcs = scoreAttempt({ total: 200, correct: 120, wrong: 40, blank: 40, negativeMark: 0.5 });
  check('BCS scoring example 120/40/40 -> net 100', bcs.netScore === 100 && bcs.blank === 40, JSON.stringify(bcs));
  const bank = scoreAttempt({ total: 100, correct: 60, wrong: 20, blank: 20, negativeMark: 0.25 });
  check('Bank scoring 60/20/20 (-0.25) -> net 55', bank.netScore === 55, JSON.stringify(bank));
  check('overtime: 130min on 120min test -> 600s', overtimeSeconds(130 * 60, 120) === 600);

  // 3. Frequency on synthetic rows
  const rows = [
    ...Array.from({ length: 12 }, (_, i) => ({ categorySlug: 'bcs', subjectKey: 'bangla', topicKey: 'vocabulary-idioms', exam: `P${i}`, year: 2020 + (i % 4), repeatGroupId: i < 4 ? 'g1' : null })),
    ...Array.from({ length: 3 }, (_, i) => ({ categorySlug: 'bcs', subjectKey: 'bangla', topicKey: 'other-bangla', exam: `P${i}`, year: 2019, repeatGroupId: null })),
    ...Array.from({ length: 6 }, (_, i) => ({ categorySlug: 'bcs', subjectKey: 'bangla', topicKey: 'phonetics-letters-spelling', exam: `P${i}`, year: 2022, repeatGroupId: null })),
  ];
  const freq = computeCategoryTopics(rows as any);
  const vocab = freq.find((f) => f.topicKey === 'vocabulary-idioms');
  check('frequency: vocab counted 12q/12 papers', vocab?.questionCount === 12 && vocab?.papersContaining === 12, JSON.stringify(vocab));
  check('frequency: vocab ranks first + priority high', freq[0]?.topicKey === 'vocabulary-idioms' && vocab?.priority === 'high');
  check('frequency: avgPerPaper = 12/20 papers = 0.6', vocab?.avgPerPaper === 0.6, `totalPapers=${vocab?.totalPapers}`);

  // 4. Deterministic selection helpers
  const alloc = allocateProportional([{ key: 'a', weight: 3 }, { key: 'b', weight: 1 }, { key: 'c', weight: 1 }], 25);
  check('proportional allocation sums to 25', [...alloc.values()].reduce((s, n) => s + n, 0) === 25, JSON.stringify([...alloc.entries()]));
  const pool = Array.from({ length: 10 }, (_, i) => ({ sourceId: `q${i}`, repeatGroupId: i < 6 ? 'grp' : null }));
  const picked = pickWithRepeatCap(pool, 5, 2);
  check('repeat cap allows 2 per group in first pass', picked.filter((q) => q.repeatGroupId === 'grp').length === 2, picked.map((q) => q.sourceId).join(','));
  const s1 = seededShuffle(pool, 'seed-1', (q) => q.sourceId).map((q) => q.sourceId).join(',');
  const s2 = seededShuffle(pool, 'seed-1', (q) => q.sourceId).map((q) => q.sourceId).join(',');
  check('seeded shuffle deterministic', s1 === s2, s1);

  // 5. Slug round-trips
  const cases: Array<[string, any]> = [
    [mockSlug('bcs-prelim', 2), { kind: 'mock', trackSlug: 'bcs-prelim', setNumber: 2 }],
    [mockSlug('combined-officer-general', 3), { kind: 'mock', trackSlug: 'combined-officer-general', setNumber: 3 }],
    [subjectSlug('bb-ad', 'mental-ability', 1), { kind: 'subject', trackSlug: 'bb-ad', subjectKey: 'mental-ability', setNumber: 1 }],
    [subjectSlug('combined-senior-officer', 'banking-gk', 12), { kind: 'subject', trackSlug: 'combined-senior-officer', subjectKey: 'banking-gk', setNumber: 12 }],
    [topicSlug('bank', 'bangla', 'vocabulary-idioms', 25), { kind: 'topic', categorySlug: 'bank', subjectKey: 'bangla', topicKey: 'vocabulary-idioms', count: 25 }],
    [topicSlug('govt', 'bangla', 'other-bangla', 10), { kind: 'topic', categorySlug: 'govt', subjectKey: 'bangla', topicKey: 'other-bangla', count: 10 }],
    [topicSlug('bank', 'banking-gk', 'sports-awards-books-personalities-banking-gk', 10), { kind: 'topic', categorySlug: 'bank', subjectKey: 'banking-gk', topicKey: 'sports-awards-books-personalities-banking-gk', count: 10 }],
  ];
  for (const [slug, expected] of cases) {
    const parsed: any = parseSetSlug(slug);
    check(`slug round-trip ${slug}`, JSON.stringify(parsed) === JSON.stringify(expected), JSON.stringify(parsed));
  }
  check('invalid slug rejected', parseSetSlug('nonsense-123') === null);

  // 6. Taxonomy integrity
  check('12 subjects', PREPARE_SUBJECTS.length === 12);
  check('105 topics (104 bank pairs + new LCM/HCF topic)', PREPARE_TOPICS.length === 105, String(PREPARE_TOPICS.length));
  check('every topic has a Bangla label', PREPARE_TOPICS.every((t) => /[\u0980-\u09FF]/.test(t.labelBn)));
  check('topic keys unique', new Set(PREPARE_TOPICS.map((t) => t.key)).size === PREPARE_TOPICS.length);
  check('Other resolves per subject', topicKeyForBankRow('Bangla', 'Other') === 'other-bangla' && topicKeyForBankRow('English', 'Other') === 'other-english');
  check('cross-subject topic disambiguated', topicKeyForBankRow('Banking & GK', 'Sports, Awards, Books & Personalities') === 'sports-awards-books-personalities-banking-gk');

  // 6b. Editorial validation (Phase 5, pure)
  const { validatePracticeInput, validateNoteForStatus, validatePracticeForPublish, practiceCountForTopicTest, canEditEmail } =
    await import('../lib/prepare/editorial');
  const validPractice = validatePracticeInput({ question: 'Q?', options: ['a', 'b', 'c', 'd'], correctIndex: 1, explanationBn: 'ব্যাখ্যা', topicKey: 'vocabulary-idioms', difficulty: 'easy' });
  check('practice input valid passes', validPractice.length === 0, validPractice.join('; '));
  check('practice without explanation rejected', validatePracticeInput({ question: 'Q?', options: ['a', 'b', 'c', 'd'], correctIndex: 0, explanationBn: '', topicKey: 'x' }).length > 0);
  check('practice duplicate options rejected', validatePracticeInput({ question: 'Q?', options: ['a', 'a', 'c', 'd'], correctIndex: 0, explanationBn: 'ব্যাখ্যা', topicKey: 'x' }).length > 0);
  check('publish note without text rejected', validateNoteForStatus({ noteBn: '' }, 'published').length > 0);
  check('draft note without text allowed', validateNoteForStatus({ noteBn: '' }, 'draft').length === 0);
  check('publish practice without explanation rejected', validatePracticeForPublish({ explanationBn: '' }).length > 0);
  check('topic-test mix 25 -> 8 practice (30%)', practiceCountForTopicTest(25, 100) === 8, String(practiceCountForTopicTest(25, 100)));
  check('topic-test mix capped by pool', practiceCountForTopicTest(25, 2) === 2);
  check('topic-test mix zero pool -> 0', practiceCountForTopicTest(25, 0) === 0);
  check('editorial guard: no session denied', canEditEmail(null, false, false) === false);
  check('editorial guard: session ok when allowlist unset', canEditEmail('a@b.c', false, false) === true);
  check('editorial guard: allowlist enforced when configured', canEditEmail('a@b.c', true, false) === false && canEditEmail('a@b.c', true, true) === true);
  check('low-confidence gate blocks publish unreviewed', validateNoteForStatus({ noteBn: 'নোট' }, 'published', { lowConfidenceCount: 3, lowConfidenceReviewed: false }).length > 0);
  check('low-confidence gate passes when reviewed', validateNoteForStatus({ noteBn: 'নোট' }, 'published', { lowConfidenceCount: 3, lowConfidenceReviewed: true }).length === 0);
  check('low-confidence gate ignores drafts', validateNoteForStatus({ noteBn: '' }, 'draft', { lowConfidenceCount: 3 }).length === 0);

  const { weeklyMockSetNumber, isoWeekNumber } = await import('../lib/prepare/weekly');
  const w1 = weeklyMockSetNumber('2026-12-14');
  const w2 = weeklyMockSetNumber('2026-12-21');
  const w1again = weeklyMockSetNumber('2026-12-14');
  check('weekly mock set in 1..3 + deterministic', [w1, w2].every((n) => n >= 1 && n <= 3) && w1 === w1again, `w1=${w1} w2=${w2}`);
  check('ISO week sanity (2026-12-15 is week 51)', isoWeekNumber(new Date('2026-12-15T12:00:00+06:00')) === 51, String(isoWeekNumber(new Date('2026-12-15T12:00:00+06:00'))));

  // 7. DB spot-checks (read-only, except the practice-pool probe which cleans up)
  if (process.env.SKIP_DB) {
    console.log('SKIP_DB set — DB checks skipped');
  } else {
    const { connectDb } = await import('../lib/db');
    const { getPublishableCount, publishableFilter, getCategoryTopics, getTopicPyQuestions } = await import('../lib/prepare/queries');
    const { default: QuestionBankItem } = await import('../lib/models/QuestionBank');
    await connectDb();
    const canonical = await getPublishableCount();
    const direct = await QuestionBankItem.countDocuments(publishableFilter());
    check('canonical publishable count == direct count', canonical === direct && canonical > 0, `${canonical}`);
    const lowTotal = await QuestionBankItem.countDocuments({ confidence: 'low' });
    check('low-confidence backfill complete (209 in current bank)', lowTotal === 209, String(lowTotal));

    // Confidence-review probe: mark one low doc reviewed, counts shift, restore.
    const probe: any = await QuestionBankItem.findOne({
      confidence: 'low',
      $or: [{ confidenceReviewedAt: null }, { confidenceReviewedAt: { $exists: false } }],
    }).lean();
    if (probe) {
      const before = await QuestionBankItem.countDocuments({ confidence: 'low', confidenceReviewedAt: { $type: 'date' } });
      try {
        await QuestionBankItem.updateOne(
          { sourceId: probe.sourceId },
          { $set: { confidenceReviewedAt: new Date(), confidenceReviewedBy: 'verify-prepare' } }
        );
        const after = await QuestionBankItem.countDocuments({ confidence: 'low', confidenceReviewedAt: { $type: 'date' } });
        check('confidence review marking shifts counts', after === before + 1, `${before} -> ${after}`);
      } finally {
        await QuestionBankItem.updateOne(
          { sourceId: probe.sourceId },
          { $set: { confidenceReviewedAt: null, confidenceReviewedBy: '' } }
        );
      }
    } else {
      console.log('SKIP  confidence review probe (no unreviewed low docs)');
    }
    const leaked = await QuestionBankItem.countDocuments({
      isPublished: true,
      $or: [{ verified: { $ne: 'cross-checked' } }, { cancelled: true }],
    });
    check('no single-source/unverified/cancelled is published', leaked === 0, String(leaked));

    const spot: Array<[string, string, string]> = [
      ['bcs', 'Bangla', 'Literature: Authors & Works'],
      ['bank', 'Mathematics', 'Algebra, Sets & Functions'],
      ['primary', 'Mathematics', 'Number System & Arithmetic Basics'],
    ];
    for (const [cat, subj, top] of spot) {
      const directCount = await QuestionBankItem.countDocuments(
        publishableFilter({ category: cat, subjectCanonical: subj, topicCanonical: top })
      );
      const catTopics = await getCategoryTopics(cat);
      const key = topicKeyForBankRow(subj, top);
      const row = catTopics.find((t) => t.topicKey === key);
      check(`frequency spot-check ${cat}/${top}`, row?.questionCount === directCount, `computed=${row?.questionCount} direct=${directCount}`);
    }

    // Topic-hub dedupe: no repeated repeat-group cards; unique total <= raw rows.
    const hub = await getTopicPyQuestions('bcs', 'bangla', 'vocabulary-idioms', 30);
    const groupKeys = hub.questions.map((q: any) => q.repeatGroupId || q.sourceId);
    check('topic hub dedupes repeat variants', new Set(groupKeys).size === groupKeys.length, `shown=${hub.questions.length} uniqueTotal=${hub.total} raw=${hub.rawTotal}`);
    check('topic hub totals sane (unique <= raw)', hub.total <= hub.rawTotal && hub.questions.length <= Math.min(30, hub.total));

    // Topic-note publish state (Batch 1+2 approved = 12 published, held stay draft).
    const { default: TopicNote } = await import('../lib/models/TopicNote');
    const publishedNotes = await TopicNote.find({ status: 'published', categorySlug: null }).lean() as any[];
    const publishedKeys = new Set(publishedNotes.map((n) => n.topicKey));
    const APPROVED = ['literature-authors-works', 'vocabulary-idioms', 'grammar-parts-of-speech-sentence-structure', 'analogy-sentence-completion', 'word-formation-sandhi-samas-prefix-suffix', 'number-system-arithmetic-basics', 'phonetics-letters-spelling', 'vocabulary-synonym-antonym', 'vocabulary-idioms-phrases-one-word-substitution', 'bangladesh-history-liberation-war', 'grammar-tense-voice-narration', 'grammar-prepositions', 'history-ancient-medieval-bengal', 'profit-loss-discount', 'interest', 'speed-distance-trains-boats', 'probability-permutation-combination', 'data-database-programming', 'global-politics-diplomacy', 'physics', 'software-operating-system-applications', 'number-letter-series', 'biology-human-body-health', 'syllogism-logical-deduction', 'world-geography', 'time-work-pipes', 'average-age-partnership', 'series-sequences-data-interpretation', 'sports-awards-books-personalities-general-knowledge', 'lcm-hcf-divisibility', 'hardware-devices', 'international-organisations', 'bangladesh-gk', 'countries-capitals-world-geography', 'international-gk', 'economy-agriculture-industry', 'language-movement-liberation-war', 'economy-finance-markets', 'good-governance-concepts-principles', 'bangladesh-geography-rivers'];
    check('40 approved notes published (all approved batches incl. final held pass)', APPROVED.every((k) => publishedKeys.has(k)), `publishedTotal=${publishedNotes.length}`);
    const note01 = publishedNotes.find((n) => n.topicKey === 'literature-authors-works');
    const note11 = publishedNotes.find((n) => n.topicKey === 'vocabulary-synonym-antonym');
    check('Note 59 merged into 01 topic', Boolean(note01) && String(note01.noteBn).includes('(Note 59 সংযোজন)'));
    check('Note 60 merged into 11 topic (Fatalist preserved)', Boolean(note11) && String(note11.noteBn).includes('(Note 60 সংযোজন)') && /Fatalist/i.test(String(note11.noteBn)));
    // Glitch-free bodies across ALL TopicNotes (step-2 requirement).
    const glitchy = publishedNotes.concat(await TopicNote.find({ status: 'draft' }).lean() as any[]).filter((n: any) =>
      `${n.noteBn || ''}${(n.tricks || []).join('')}${(n.traps || []).join('')}`.includes('\uFFFD')
    );
    check('zero U+FFFD glitches in all note bodies', glitchy.length === 0, glitchy.map((n: any) => n.topicKey).join(','));
    // Ratified by Joy (2026-12-16): parallel-session publishes of 02/07/12/14/16/17/18 stand.
    // 21/57 legally verified + published (supremecourt.gov.bd judgment 20.11.2025; bdlaws Act 81/2026);
    // 27 published on officially verified items only (HCD judgment 17.12.2024 + referendum gazettes),
    // with the AD-dismissal date-stamped as reported pending official AD text.
    // Still held: 08 (incomplete stem).
    const HELD = ['geometry-mensuration-trigonometry'];
    check('held notes stay draft (08 only; 21/27/57 verified+published; 02/07/12/14/16/17/18 ratified-published)', HELD.every((k) => !publishedKeys.has(k)));
    check('notes 21/27/57 published with verified legal updates',
      publishedKeys.has('bangladesh-constitution-government-institutions') &&
      publishedKeys.has('constitution-law-government') &&
      publishedKeys.has('cyber-security-emerging-technology'));
    const note04 = publishedNotes.find((n) => n.topicKey === 'grammar-parts-of-speech-sentence-structure');
    check('Note 04 mater typo fixed at import', Boolean(note04) && String(note04.noteBn).includes('discussed about the matter.') && !String(note04.noteBn).includes('discussed about the mater.'));

    // Practice-pool probe: draft practice invisible, published visible (then cleaned up).
    const probeId = `practice-verify-${Date.now().toString(36)}`;
    try {
      await QuestionBankItem.create({
        sourceId: probeId,
        category: 'bcs',
        exam: '',
        year: null,
        verified: 'unverified',
        answerIndex: 0,
        isPublished: false,
        question: 'VERIFY PROBE QUESTION',
        options: ['a', 'b', 'c', 'd'],
        correctAnswer: 'a',
        explanationBn: 'প্রোব ব্যাখ্যা',
        explanation: 'প্রোব ব্যাখ্যা',
        isPractice: true,
        reviewStatus: 'draft',
        subjectCanonical: 'Bangla',
        subjectLabelBn: 'বাংলা',
        topicCanonical: 'Vocabulary & Idioms',
        topicLabelBn: 'শব্দভাণ্ডার ও বাগধারা',
        subject: 'bangla',
        topic: 'Vocabulary & Idioms',
        examTags: [],
        repeatCount: 1,
        repeatLevel: 'standard',
        difficulty: 'easy',
      });
      const draftVisible = await QuestionBankItem.countDocuments(publishableFilter({ sourceId: probeId }));
      check('draft practice invisible to publishable pool', draftVisible === 0, String(draftVisible));
      await QuestionBankItem.updateOne({ sourceId: probeId }, { $set: { reviewStatus: 'published' } });
      const publishedVisible = await QuestionBankItem.countDocuments(publishableFilter({ sourceId: probeId }));
      check('published practice visible to pool', publishedVisible === 1, String(publishedVisible));
      const pyOnlyVisible = await QuestionBankItem.countDocuments(publishableFilter({ sourceId: probeId, isPractice: { $ne: true } }));
      check('PY-only pools exclude practice', pyOnlyVisible === 0, String(pyOnlyVisible));
    } finally {
      await QuestionBankItem.deleteMany({ sourceId: probeId });
    }
  }

  console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Verification crashed:', err);
  process.exit(1);
});
