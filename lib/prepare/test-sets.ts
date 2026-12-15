/**
 * TestSet generation & slug handling (server-side, Mongo).
 *
 * Slugs (self-describing, parsed back by parseSetSlug):
 *   mock-{trackSlug}-{setNumber}
 *   subject-{trackSlug}-{subjectKey}-{setNumber}
 *   topic-{categorySlug}-{subjectKey}-{topicKey}-{10|25}
 *
 * A slug's set is generated once, stored, and identical for everyone.
 * Numbered sets exclude questions used by earlier sets of the same
 * level/track/subject when the pool allows it (minimal overlap).
 */
import { connectDb } from '../db';
import QuestionBankItem from '../models/QuestionBank';
import TestSet, { type ITestSet } from '../models/TestSet';
import {
  PREPARE_CATEGORIES,
  PREPARE_TRACKS,
  getDefaultTrackSlug,
  getTrack,
  sourceSubjectKeys,
  type BlueprintSeed,
} from './blueprints';
import {
  PREPARE_SUBJECTS,
  PREPARE_TOPICS,
  bankCategoryForPrepareSlug,
  getPrepareSubject,
  getPrepareTopic,
} from './taxonomy';
import { publishableFilter, getBlueprintForTrack, getCategoryTopics, getWeakestTopics } from './queries';
import { allocateProportional, pickWithRepeatCap, seededShuffle } from './test-generator';
import { practiceCountForTopicTest } from './editorial';
import { hashSeed } from '../seeded';

export type SetSpec =
  | { kind: 'mock'; trackSlug: string; setNumber: number }
  | { kind: 'subject'; trackSlug: string; subjectKey: string; setNumber: number }
  | { kind: 'topic'; categorySlug: string; subjectKey: string; topicKey: string; count: number };

export function mockSlug(trackSlug: string, setNumber: number): string {
  return `mock-${trackSlug}-${setNumber}`;
}

export function subjectSlug(trackSlug: string, subjectKey: string, setNumber: number): string {
  return `subject-${trackSlug}-${subjectKey}-${setNumber}`;
}

export function topicSlug(
  categorySlug: string,
  subjectKey: string,
  topicKey: string,
  count: number
): string {
  return `topic-${categorySlug}-${subjectKey}-${topicKey}-${count}`;
}

const tracksByLength = [...PREPARE_TRACKS].sort((a, b) => b.slug.length - a.slug.length);
const subjectsByLength = [...PREPARE_SUBJECTS].sort((a, b) => b.key.length - a.key.length);

function matchTrackPrefix(rest: string): { trackSlug: string; tail: string } | null {
  for (const t of tracksByLength) {
    if (rest.startsWith(`${t.slug}-`)) return { trackSlug: t.slug, tail: rest.slice(t.slug.length + 1) };
  }
  return null;
}

export function parseSetSlug(slug: string): SetSpec | null {
  if (slug.startsWith('mock-')) {
    const m = matchTrackPrefix(slug.slice('mock-'.length));
    if (!m) return null;
    const n = Number(m.tail);
    if (!Number.isInteger(n) || n < 1) return null;
    return { kind: 'mock', trackSlug: m.trackSlug, setNumber: n };
  }
  if (slug.startsWith('subject-')) {
    const m = matchTrackPrefix(slug.slice('subject-'.length));
    if (!m) return null;
    for (const s of subjectsByLength) {
      if (m.tail.startsWith(`${s.key}-`)) {
        const n = Number(m.tail.slice(s.key.length + 1));
        if (Number.isInteger(n) && n >= 1) {
          return { kind: 'subject', trackSlug: m.trackSlug, subjectKey: s.key, setNumber: n };
        }
      }
    }
    return null;
  }
  if (slug.startsWith('topic-')) {
    const rest = slug.slice('topic-'.length);
    const countMatch = rest.match(/^(.*)-(10|25)$/);
    if (!countMatch) return null;
    const body = countMatch[1];
    const count = Number(countMatch[2]);
    for (const c of PREPARE_CATEGORIES) {
      if (!body.startsWith(`${c.slug}-`)) continue;
      const afterCat = body.slice(c.slug.length + 1);
      for (const s of subjectsByLength) {
        if (!afterCat.startsWith(`${s.key}-`)) continue;
        const topicKey = afterCat.slice(s.key.length + 1);
        const topic = getPrepareTopic(topicKey);
        if (topic && topic.subjectKey === s.key) {
          return { kind: 'topic', categorySlug: c.slug, subjectKey: s.key, topicKey, count };
        }
      }
    }
    return null;
  }
  return null;
}

interface PoolRow {
  sourceId: string;
  repeatGroupId: string | null;
  subjectCanonical: string;
  topicCanonical: string;
  isPractice?: boolean;
}

function groupOf(q: { sourceId: string; repeatGroupId?: string | null }): string {
  return q.repeatGroupId || q.sourceId;
}

/** A pool doc is usable only if it can actually be asked and scored. */
function isUsableQuestion(q: any): boolean {
  if (!q?.sourceId || typeof q.question !== 'string' || !q.question.trim()) return false;
  if (!Array.isArray(q.options) || q.options.length < 2) return false;
  if (!q.options.every((o: any) => typeof o === 'string' && o.length > 0)) return false;
  const aiOk = Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < q.options.length;
  return aiOk || q.options.includes(q.correctAnswer);
}

async function loadPool(
  categorySlug: string,
  subjectKeys?: string[],
  opts?: { pyOnly?: boolean }
): Promise<PoolRow[]> {
  const bankCat = bankCategoryForPrepareSlug(categorySlug);
  const subject = subjectKeys?.map((k) => getPrepareSubject(k)?.canonical).filter(Boolean) as string[] | undefined;
  const filter = publishableFilter({
    ...(bankCat ? { category: bankCat } : {}),
    ...(subject?.length ? { subjectCanonical: { $in: subject } } : {}),
    // Subject sets, mocks and weak tests stay PY-only (Phase 5: mocks stay
    // PY-heavy until the reviewed practice pool is large).
    ...(opts?.pyOnly ? { isPractice: { $ne: true } } : {}),
  });
  const docs = await QuestionBankItem.find(filter, {
    sourceId: 1,
    repeatGroupId: 1,
    subjectCanonical: 1,
    topicCanonical: 1,
    isPractice: 1,
    question: 1,
    options: 1,
    answerIndex: 1,
    correctAnswer: 1,
  }).lean();
  const byId = new Map<string, PoolRow>();
  for (const d of docs as any[]) {
    if (!d.sourceId || !isUsableQuestion(d)) continue;
    if (!byId.has(d.sourceId)) byId.set(d.sourceId, d as PoolRow);
  }
  return [...byId.values()];
}

async function usedQuestionIds(spec: {
  level: string;
  trackSlug?: string | null;
  subjectKey?: string | null;
  setNumber: number;
}): Promise<Set<string>> {
  if (spec.setNumber <= 1) return new Set();
  const earlier = await TestSet.find({
    level: spec.level,
    trackSlug: spec.trackSlug || null,
    ...(spec.subjectKey ? { subjectKey: spec.subjectKey } : {}),
    setNumber: { $lt: spec.setNumber },
  })
    .select('questionIds')
    .lean();
  const set = new Set<string>();
  for (const s of earlier as any[]) for (const id of s.questionIds || []) set.add(id);
  return set;
}

/**
 * Mock picker (strict): exact blueprint quotas, PY-only pools.
 * - No duplicate sourceId and no duplicate repeat group inside one set
 *   (near-duplicate variants count as duplicates) — cap is 1 per group,
 *   with no cap-ignoring second pass.
 * - Minimal overlap with earlier sets of the same track: fresh ids+groups
 *   first, then fresh-id group variants, then earlier-set questions only
 *   to fill a quota the fresh pool cannot meet. Never pads with a
 *   wrong subject; if even that cannot fill the quota the set stays
 *   honestly short (caller logs it). Mirrors scripts/generate-mock-sets.mjs.
 */
async function pickForSubjectSection(args: {
  categorySlug: string;
  blueprintSubjects: BlueprintSeed['subjects'];
  slug: string;
  excludeIds: Set<string>;
  excludeGroups?: Set<string>;
}): Promise<{ ids: string[]; fallbackIds: string[] }> {
  const ids: string[] = [];
  const fallbackIds: string[] = [];
  const usedIds = new Set<string>();
  const usedGroups = new Set<string>();
  const excludeGroups = args.excludeGroups || new Set<string>();
  for (const section of args.blueprintSubjects) {
    const pool = await loadPool(args.categorySlug, sourceSubjectKeys(section), { pyOnly: true });
    const ordered = seededShuffle(pool, `${args.slug}:${section.subjectKey}`, (q) => q.sourceId);
    const wanted = section.questionCount;
    const tiersFactory = [
      ordered.filter((q) => !args.excludeIds.has(q.sourceId) && !excludeGroups.has(groupOf(q))),
      ordered.filter((q) => !args.excludeIds.has(q.sourceId)),
      ordered,
    ];
    let pickedCount = 0;
    for (const tier of tiersFactory) {
      for (const q of tier) {
        if (pickedCount >= wanted) break;
        const g = groupOf(q);
        if (usedIds.has(q.sourceId) || usedGroups.has(g)) continue;
        usedIds.add(q.sourceId);
        usedGroups.add(g);
        ids.push(q.sourceId);
        pickedCount += 1;
        if (args.excludeIds.has(q.sourceId) && !fallbackIds.includes(q.sourceId)) fallbackIds.push(q.sourceId);
      }
      if (pickedCount >= wanted) break;
    }
  }
  return { ids, fallbackIds };
}

async function pickTopicMix(args: {
  categorySlug: string;
  subjectKeys: string[];
  total: number;
  slug: string;
  excludeIds: Set<string>;
}): Promise<string[]> {
  const pool = await loadPool(args.categorySlug, args.subjectKeys, { pyOnly: true });
  const topicRows = await getCategoryTopics(args.categorySlug).catch(() => []);
  const weights = topicRows
    .filter((t) => args.subjectKeys.includes(t.subjectKey))
    .map((t) => ({ key: t.topicKey, weight: Math.max(t.frequencyScore, 0.01) }));
  const ordered = seededShuffle(pool, args.slug, (q) => q.sourceId);
  if (weights.length === 0) {
    const fresh = ordered.filter((q) => !args.excludeIds.has(q.sourceId));
    const chosen = pickWithRepeatCap(fresh.length >= args.total ? fresh : ordered, args.total);
    return seededShuffle(chosen, `${args.slug}:final`, (q) => q.sourceId).map((q) => q.sourceId);
  }
  const alloc = allocateProportional(weights, args.total);
  const topicKeyOf = (q: PoolRow) => {
    const t = PREPARE_TOPICS.find(
      (x) => x.subjectKey === args.subjectKeys.find((sk) => getPrepareSubject(sk)?.canonical === q.subjectCanonical) && x.canonical === q.topicCanonical
    );
    return t?.key || '';
  };
  const chosen: PoolRow[] = [];
  const usedIds = new Set<string>();
  for (const w of weights) {
    const n = alloc.get(w.key) || 0;
    if (n <= 0) continue;
    const inTopic = ordered.filter((q) => topicKeyOf(q) === w.key && !usedIds.has(q.sourceId));
    const fresh = inTopic.filter((q) => !args.excludeIds.has(q.sourceId));
    const picked = pickWithRepeatCap(fresh.length >= n ? fresh : inTopic, n);
    for (const q of picked) {
      chosen.push(q);
      usedIds.add(q.sourceId);
    }
  }
  if (chosen.length < args.total) {
    const rest = ordered.filter((q) => !usedIds.has(q.sourceId));
    const freshRest = rest.filter((q) => !args.excludeIds.has(q.sourceId));
    for (const q of pickWithRepeatCap(freshRest.length ? freshRest : rest, args.total - chosen.length)) {
      chosen.push(q);
      usedIds.add(q.sourceId);
    }
  }
  return seededShuffle(chosen, `${args.slug}:final`, (q) => q.sourceId).map((q) => q.sourceId);
}

export async function ensureTestSet(slug: string): Promise<ITestSet | null> {
  await connectDb();
  const existing = await TestSet.findOne({ slug });
  if (existing) return existing;

  const spec = parseSetSlug(slug);
  if (!spec) return null;

  try {
    let doc: any = null;

    if (spec.kind === 'topic') {
      const topic = getPrepareTopic(spec.topicKey);
      if (!topic) return null;
      const pool = await loadPool(spec.categorySlug, [spec.subjectKey]);
      const inTopic = pool.filter((q) => q.topicCanonical === topic.canonical);
      // Phase 5 mix: topic tests are PY:practice = 70:30 when the published
      // practice pool allows it; short pools stay honestly short.
      const pyOrdered = seededShuffle(inTopic.filter((q) => !q.isPractice), `${slug}:py`, (q) => q.sourceId);
      const practiceOrdered = seededShuffle(inTopic.filter((q) => q.isPractice), `${slug}:practice`, (q) => q.sourceId);
      const practiceN = practiceCountForTopicTest(spec.count, practiceOrdered.length);
      const pickedPool = [
        ...pickWithRepeatCap(practiceOrdered, practiceN),
        ...pickWithRepeatCap(pyOrdered, Math.max(0, spec.count - practiceN)),
      ];
      if (pickedPool.length < spec.count) {
        const pickedIds = new Set(pickedPool.map((q) => q.sourceId));
        for (const q of [...pyOrdered, ...practiceOrdered]) {
          if (pickedPool.length >= spec.count) break;
          if (!pickedIds.has(q.sourceId)) pickedPool.push(q);
        }
      }
      const picked = seededShuffle(pickedPool, `${slug}:final`, (q) => q.sourceId);
      if (picked.length === 0) return null;
      const defaultTrack = getDefaultTrackSlug(spec.categorySlug);
      const { blueprint: topicBlueprint } = defaultTrack
        ? await getBlueprintForTrack(defaultTrack)
        : { blueprint: null };
      doc = {
        slug,
        level: 'topic',
        categorySlug: spec.categorySlug,
        trackSlug: defaultTrack,
        subjectKey: spec.subjectKey,
        topicKey: spec.topicKey,
        blueprintVersion: topicBlueprint?.version ?? null,
        questionIds: picked.map((q) => q.sourceId),
        durationMinutes: Math.max(5, picked.length),
        negativeMark: topicBlueprint?.negativeMark ?? 0.25,
        seed: slug,
        setNumber: 0,
        titleBn: `${topic.labelBn} — টপিক টেস্ট (${picked.length} প্রশ্ন)`,
      };
    } else if (spec.kind === 'subject') {
      const track = getTrack(spec.trackSlug);
      const { blueprint } = await getBlueprintForTrack(spec.trackSlug);
      if (!track || !blueprint || blueprint.kind === 'written') return null;
      const section = blueprint.subjects.find(
        (s) => s.subjectKey === spec.subjectKey || sourceSubjectKeys(s).includes(spec.subjectKey)
      );
      if (!section) return null;
      const excludeIds = await usedQuestionIds({
        level: 'subject',
        trackSlug: spec.trackSlug,
        subjectKey: spec.subjectKey,
        setNumber: spec.setNumber,
      });
      const ids = await pickTopicMix({
        categorySlug: blueprint.categorySlug,
        subjectKeys: sourceSubjectKeys(section),
        total: section.questionCount,
        slug,
        excludeIds,
      });
      if (ids.length === 0) return null;
      const pace = blueprint.durationMinutes / blueprint.totalQuestions;
      doc = {
        slug,
        level: 'subject',
        categorySlug: blueprint.categorySlug,
        trackSlug: spec.trackSlug,
        subjectKey: spec.subjectKey,
        topicKey: null,
        blueprintVersion: blueprint.version,
        questionIds: ids,
        durationMinutes: Math.max(5, Math.round(ids.length * pace)),
        negativeMark: blueprint.negativeMark,
        seed: slug,
        setNumber: spec.setNumber,
        titleBn: `${section.labelBn} সেট ${spec.setNumber} — ${track.labelBn}`,
      };
    } else {
      const track = getTrack(spec.trackSlug);
      const { blueprint } = await getBlueprintForTrack(spec.trackSlug);
      if (!track || !blueprint || blueprint.kind === 'written') return null;
      const excludeIds = await usedQuestionIds({
        level: 'mock',
        trackSlug: spec.trackSlug,
        setNumber: spec.setNumber,
      });
      const excludeGroups = new Set<string>();
      if (excludeIds.size) {
        const fullPool = await loadPool(blueprint.categorySlug, undefined, { pyOnly: true });
        const groupById = new Map(fullPool.map((q) => [q.sourceId, groupOf(q)]));
        for (const id of excludeIds) {
          const g = groupById.get(id);
          if (g) excludeGroups.add(g);
        }
      }
      const { ids } = await pickForSubjectSection({
        categorySlug: blueprint.categorySlug,
        blueprintSubjects: blueprint.subjects,
        slug,
        excludeIds,
        excludeGroups,
      });
      if (ids.length === 0) return null;
      if (ids.length !== blueprint.totalQuestions) {
        console.warn(
          `[prepare] mock ${slug} is short: ${ids.length}/${blueprint.totalQuestions} questions ` +
            `(publishable PY pool too thin for exact quotas — not padded)`
        );
      }
      doc = {
        slug,
        level: 'mock',
        categorySlug: blueprint.categorySlug,
        trackSlug: spec.trackSlug,
        subjectKey: null,
        topicKey: null,
        blueprintVersion: blueprint.version,
        questionIds: ids,
        durationMinutes: blueprint.durationMinutes,
        negativeMark: blueprint.negativeMark,
        seed: slug,
        setNumber: spec.setNumber,
        titleBn: `${track.labelBn} — ফুল মক টেস্ট সেট ${spec.setNumber}`,
      };
    }

    const created = await TestSet.create(doc);
    return created;
  } catch (err: any) {
    // Concurrent first-open may have created it already.
    if (err?.code === 11000) return TestSet.findOne({ slug });
    throw err;
  }
}

/** Hydrate questions in set order (full docs, server-side only). */
export async function getSetQuestionDocs(questionIds: string[]) {
  await connectDb();
  if (!questionIds.length) return [];
  const docs = await QuestionBankItem.find({ sourceId: { $in: questionIds } }).lean();
  const byId = new Map((docs as any[]).map((d) => [d.sourceId, d]));
  return questionIds.map((id) => byId.get(id)).filter(Boolean);
}

/** "দুর্বল টপিক থেকে টেস্ট" — 25 questions from the user's weakest topics. */
export async function generateWeakTestSet(userEmail: string): Promise<ITestSet | null> {
  const weakest = await getWeakestTopics(userEmail, 5);
  if (!weakest.length) return null;
  const suffix = (hashSeed(`${userEmail}:${Date.now()}`) >>> 0).toString(36).slice(0, 8);
  const slug = `weak-${suffix}`;
  await connectDb();
  const existing = await TestSet.findOne({ slug });
  if (existing) return existing;

  const topicKeys = weakest.map((w) => w.topicKey);
  // Weakest topics are global: merge pools from every category once.
  const allPools: PoolRow[] = [];
  for (const cat of PREPARE_CATEGORIES) {
    allPools.push(...(await loadPool(cat.slug, undefined, { pyOnly: true }).catch(() => [] as PoolRow[])));
  }
  const ids: string[] = [];
  for (const tk of topicKeys) {
    const topic = getPrepareTopic(tk)!;
    const inTopic = allPools.filter(
      (q) => q.topicCanonical === topic.canonical && q.subjectCanonical === getPrepareSubject(topic.subjectKey)?.canonical
    );
    const shuffled = seededShuffle(inTopic, `${slug}:${tk}`, (q) => q.sourceId);
    for (const q of pickWithRepeatCap(shuffled, 5)) if (!ids.includes(q.sourceId)) ids.push(q.sourceId);
  }
  // Top up from any weakest-topic questions in other categories if short.
  if (ids.length < 25) {
    for (const cat of PREPARE_CATEGORIES) {
      if (ids.length >= 25) break;
      const pool = await loadPool(cat.slug, undefined, { pyOnly: true }).catch(() => [] as PoolRow[]);
      const inWeak = (pool as PoolRow[]).filter((q) => {
        const canonicals = topicKeys.map((tk) => getPrepareTopic(tk)?.canonical);
        return canonicals.includes(q.topicCanonical) && !ids.includes(q.sourceId);
      });
      const shuffled = seededShuffle(inWeak, `${slug}:topup:${cat.slug}`, (q) => q.sourceId);
      for (const q of shuffled) {
        if (ids.length >= 25) break;
        ids.push(q.sourceId);
      }
    }
  }
  if (!ids.length) return null;
  return TestSet.create({
    slug,
    level: 'subject',
    categorySlug: 'bcs',
    trackSlug: null,
    subjectKey: null,
    topicKey: null,
    blueprintVersion: null,
    questionIds: ids.slice(0, 25),
    durationMinutes: 25,
    negativeMark: 0.25,
    seed: slug,
    setNumber: 0,
    titleBn: 'দুর্বল টপিক থেকে টেস্ট (২৫ প্রশ্ন)',
  });
}
