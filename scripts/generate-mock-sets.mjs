#!/usr/bin/env node
/**
 * Generate (pre-seed) full mock TestSets 1..3 for every MCQ prepare track.
 *
 * Why: /prepare counts stored TestSets (level='mock'); sets were only created
 * lazily on first open, so every category showed 0.
 *
 * Rules (mirrors lib/prepare/test-sets.ts mock picker — keep in sync):
 * - Publishable PY only: isPublished && verified='cross-checked',
 *   cancelled/stale excluded, isPractice excluded (PY only for mocks).
 * - Exact blueprint subject quotas; wrong-subject padding is never used.
 * - Seeded deterministic order: seededShuffle by hashSeed(`${slug}:${subjectKey}:${sourceId}`)
 *   (same FNV-1a hash + comparator as lib/seeded.ts / test-generator.ts).
 * - No duplicate sourceId and no duplicate repeatGroupId inside one set
 *   (near-duplicate variants count as duplicates; null group = own sourceId).
 * - Minimal overlap between sets of the same track: fresh questions/groups
 *   first; earlier-set questions only fill a quota the fresh pool cannot meet.
 * - Shortfall honesty: if unique repeat groups in a subject pool < quota for
 *   even ONE set, that set is NOT written and the shortfall is reported.
 *   Disjoint-3 shortfalls (pool < 3x quota) are reported as overlap warnings.
 * - Stable: existing slug with identical questionIds is skipped; a differing
 *   existing set refuses overwrite (sets are identical for everyone) unless
 *   --force-overwrite is passed explicitly.
 *
 * Usage:
 *   node scripts/generate-mock-sets.mjs --dry-run   # report only, no writes
 *   node scripts/generate-mock-sets.mjs             # write missing sets
 *   node scripts/generate-mock-sets.mjs --verify    # compare DB sets vs recomputed plan
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const dryRun = process.argv.includes('--dry-run');
const verifyOnly = process.argv.includes('--verify');
const force = process.argv.includes('--force-overwrite');
const SETS_PER_TRACK = 3;

// --- env (same loader pattern as seed-prepare.mjs) ---
for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}
if (!process.env.MONGODB_URI) { console.error('MONGODB_URI missing'); process.exit(1); }

// --- seed data (blueprints/taxonomy); DB blueprint wins like getBlueprintForTrack ---
const seedData = JSON.parse(fs.readFileSync(path.join(ROOT, 'lib', 'prepare', 'seed-data.json'), 'utf8'));
const taxonomy = JSON.parse(fs.readFileSync(path.join(ROOT, 'lib', 'prepare', 'taxonomy.json'), 'utf8'));
const canonicalBySubjectKey = new Map(taxonomy.subjects.map((s) => [s.key, s.canonical]));
const BANK_CAT = { bank: 'bank', bcs: 'bcs', ntrca: 'ntrca', primary: 'primary', govt: 'psc-noncadre' };
const trackLabel = new Map(seedData.tracks.map((t) => [t.slug, t.labelBn]));

// --- deterministic helpers: exact copies of lib/seeded.ts hashSeed + seededShuffle ---
function hashSeed(value) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) { h ^= value.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function seededShuffle(items, seed, key) {
  return [...items].sort((a, b) => hashSeed(`${seed}:${key(a)}`) - hashSeed(`${seed}:${key(b)}`));
}
const groupOf = (q) => q.repeatGroupId || q.sourceId;

function isValidQuestion(q) {
  if (!q.sourceId || typeof q.question !== 'string' || !q.question.trim()) return false;
  if (!Array.isArray(q.options) || q.options.length < 2) return false;
  if (!q.options.every((o) => typeof o === 'string' && o.length > 0)) return false;
  const aiOk = Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < q.options.length;
  return aiOk || q.options.includes(q.correctAnswer);
}

const PY_FILTER = {
  cancelled: { $ne: true }, stale: { $ne: true },
  isPublished: true, verified: 'cross-checked', isPractice: { $ne: true },
};

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();
const QB = db.collection('questionbankitems');
const TestSets = db.collection('testsets');
const Blueprints = db.collection('blueprints');
console.log(`DB ${db.databaseName} mode=${dryRun ? 'dry-run' : verifyOnly ? 'verify' : 'write'}${force ? ' force-overwrite' : ''}`);

// MCQ tracks: current DB blueprint if present else seed; skip written (totalQuestions=0/kind=written).
const tracks = [];
for (const t of seedData.tracks) {
  const seedBp = seedData.blueprints.find((b) => b.trackSlug === t.slug && b.isCurrent) || null;
  const dbBp = await Blueprints.findOne({ trackSlug: t.slug, isCurrent: true });
  const bp = dbBp ? {
    trackSlug: dbBp.trackSlug, categorySlug: dbBp.categorySlug, version: dbBp.version,
    totalQuestions: dbBp.totalQuestions, durationMinutes: dbBp.durationMinutes,
    negativeMark: dbBp.negativeMark, subjects: dbBp.subjects,
  } : seedBp;
  if (!bp || bp.kind === 'written' || !bp.totalQuestions) continue;
  tracks.push({ trackSlug: t.slug, categorySlug: bp.categorySlug, labelBn: t.labelBn, blueprint: bp, fromDb: !!dbBp });
}
console.log(`MCQ tracks (${tracks.length}): ${tracks.map((t) => t.trackSlug).join(', ')}`);

// Pool cache per (bankCategory, canonicalSubject)
const poolCache = new Map();
async function loadPool(bankCategory, canonicals) {
  const cacheKey = `${bankCategory}|${[...canonicals].sort().join(',')}`;
  if (poolCache.has(cacheKey)) return poolCache.get(cacheKey);
  const docs = await QB.find(
    { ...PY_FILTER, category: bankCategory, subjectCanonical: { $in: canonicals } },
    { projection: { sourceId: 1, repeatGroupId: 1, subjectCanonical: 1, topicCanonical: 1, question: 1, options: 1, answerIndex: 1, correctAnswer: 1 } }
  ).toArray();
  const byId = new Map();
  let invalid = 0;
  for (const d of docs) {
    if (!d.sourceId) continue;
    if (!isValidQuestion(d)) { invalid++; continue; }
    if (!byId.has(d.sourceId)) byId.set(d.sourceId, d);
  }
  const pool = [...byId.values()];
  const out = { pool, raw: docs.length, invalid, uniqueGroups: new Set(pool.map(groupOf)).size };
  poolCache.set(cacheKey, out);
  return out;
}

// Build plan for one set. excludeIds/excludeGroups come from earlier sets of same track.
function planSet(track, setNumber, excludeIds, excludeGroups, sectionPools) {
  const slug = `mock-${track.trackSlug}-${setNumber}`;
  const ids = [];
  const usedIds = new Set();
  const usedGroups = new Set();
  const sections = [];
  for (const section of track.blueprint.subjects) {
    const { pool, raw, invalid, uniqueGroups } = sectionPools.get(section.subjectKey);
    const ordered = seededShuffle(pool, `${slug}:${section.subjectKey}`, (q) => q.sourceId);
    const tiers = [
      ordered.filter((q) => !excludeIds.has(q.sourceId) && !excludeGroups.has(groupOf(q))), // fresh id + group
      ordered.filter((q) => !excludeIds.has(q.sourceId)),                                     // fresh id, group variant of earlier
      ordered,                                                                                 // earlier-set question (overlap fill)
    ];
    const picked = [];
    for (const tier of tiers) {
      for (const q of tier) {
        if (picked.length >= section.questionCount) break;
        if (usedIds.has(q.sourceId) || usedGroups.has(groupOf(q))) continue;
        picked.push(q); usedIds.add(q.sourceId); usedGroups.add(groupOf(q)); ids.push(q.sourceId);
      }
      if (picked.length >= section.questionCount) break;
    }
    const overlapIds = picked.filter((q) => excludeIds.has(q.sourceId)).length;
    sections.push({
      subjectKey: section.subjectKey, quota: section.questionCount, picked: picked.length,
      shortfall: Math.max(0, section.questionCount - picked.length),
      poolRaw: raw, poolValidUniqueGroups: uniqueGroups, poolInvalidExcluded: invalid,
      disjoint3Shortfall: Math.max(0, section.questionCount * SETS_PER_TRACK - uniqueGroups),
      overlapWithEarlierSets: overlapIds,
    });
  }
  return { slug, ids, sections };
}

let failures = 0;
const summary = [];
for (const track of tracks) {
  const bankCategory = BANK_CAT[track.categorySlug];
  const sectionPools = new Map();
  for (const section of track.blueprint.subjects) {
    const keys = section.topicSubjectKeys?.length ? section.topicSubjectKeys : [section.subjectKey];
    const canonicals = keys.map((k) => canonicalBySubjectKey.get(k)).filter(Boolean);
    sectionPools.set(section.subjectKey, await loadPool(bankCategory, canonicals));
  }
  // existing sets for this track (for exclusion + stability check)
  const existing = new Map();
  for (let n = 1; n <= SETS_PER_TRACK; n++) {
    const doc = await TestSets.findOne({ slug: `mock-${track.trackSlug}-${n}` });
    if (doc) existing.set(n, doc);
  }
  const excludeIds = new Set();
  const excludeGroups = new Set();
  // seed exclusions with any existing earlier sets in order (recomputed below per n anyway)
  console.log(`\n=== ${track.trackSlug} (cat=${track.categorySlug} bank=${bankCategory} bpv=${track.blueprint.version} ${track.fromDb ? 'DB' : 'seed'}) totalQ=${track.blueprint.totalQuestions} dur=${track.blueprint.durationMinutes} neg=${track.blueprint.negativeMark} ===`);
  for (const s of track.blueprint.subjects) {
    const p = sectionPools.get(s.subjectKey);
    console.log(`  pool ${s.subjectKey.padEnd(24)} quota=${String(s.questionCount).padStart(3)}/set validUniqueGroups=${p.uniqueGroups} (raw=${p.raw} invalidExcluded=${p.invalid}) 3xDisjointNeed=${s.questionCount * 3}`);
  }
  const planned = [];
  for (let n = 1; n <= SETS_PER_TRACK; n++) {
    const plan = planSet(track, n, excludeIds, excludeGroups, sectionPools);
    planned.push(plan);
    const shortSections = plan.sections.filter((s) => s.shortfall > 0);
    const overlapTotal = plan.sections.reduce((a, s) => a + s.overlapWithEarlierSets, 0);
    console.log(`  set ${n}: picked=${plan.ids.length}/${track.blueprint.totalQuestions}` +
      ` overlapWithEarlier=${n === 1 ? 0 : overlapTotal}` +
      (shortSections.length ? ` SHORTFALL: ${shortSections.map((s) => `${s.subjectKey} -${s.shortfall}`).join(', ')}` : ''));
    for (const s of plan.sections) {
      if (s.disjoint3Shortfall > 0) console.log(`    WARN disjoint-3 shortfall ${s.subjectKey}: pool ${s.poolValidUniqueGroups} < 3xquota ${s.quota * 3} (missing ${s.disjoint3Shortfall}) -> set${n} overlapWithEarlier=${s.overlapWithEarlierSets}`);
    }
    // invariants
    const dupIds = plan.ids.length - new Set(plan.ids).size;
    if (dupIds) { console.error(`  FAIL duplicate sourceIds in set ${n}: ${dupIds}`); failures++; }
    const groupById = new Map();
    for (const p of sectionPools.values()) for (const q of p.pool) groupById.set(q.sourceId, groupOf(q));
    const groups = plan.ids.map((id) => groupById.get(id));
    const dupGroups = groups.length - new Set(groups).size;
    if (dupGroups) { console.error(`  FAIL duplicate repeatGroups in set ${n}: ${dupGroups}`); failures++; }

    const doc = {
      slug: plan.slug, level: 'mock', categorySlug: track.categorySlug, trackSlug: track.trackSlug,
      subjectKey: null, topicKey: null, blueprintVersion: track.blueprint.version,
      questionIds: plan.ids, durationMinutes: track.blueprint.durationMinutes,
      negativeMark: track.blueprint.negativeMark, seed: plan.slug, setNumber: n,
      titleBn: `${track.labelBn} — ফুল মক টেস্ট সেট ${n}`,
    };
    const ex = existing.get(n);
    if (verifyOnly) {
      if (!ex) { console.log(`  VERIFY set ${n}: MISSING in DB`); failures++; }
      else if (JSON.stringify(ex.questionIds) === JSON.stringify(plan.ids)) console.log(`  VERIFY set ${n}: identical (${plan.ids.length}q)`);
      else { console.log(`  VERIFY set ${n}: DIFFERS from recomputed plan (DB ${ex.questionIds?.length}q vs plan ${plan.ids.length}q)`); failures++; }
    } else if (ex) {
      if (JSON.stringify(ex.questionIds) === JSON.stringify(plan.ids)) console.log(`  set ${n}: already exists identical — skip`);
      else if (force) {
        console.log(`  set ${n}: exists DIFFERENT — --force-overwrite replacing`);
        if (!dryRun && !shortSections.length) await TestSets.replaceOne({ slug: plan.slug }, { ...doc, createdAt: ex.createdAt, updatedAt: new Date() });
      } else {
        console.error(`  set ${n}: exists DIFFERENT (DB ${ex.questionIds?.length}q) — refusing overwrite (stability). Use --force-overwrite only if wrongly generated.`);
        failures++;
      }
    } else if (shortSections.length) {
      console.error(`  set ${n}: SHORTFALL — not writing incomplete set`);
      failures++;
    } else if (dryRun) {
      console.log(`  set ${n}: would insert (${plan.ids.length}q)`);
    } else {
      await TestSets.insertOne({ ...doc, createdAt: new Date(), updatedAt: new Date() });
      console.log(`  set ${n}: inserted (${plan.ids.length}q)`);
    }
    // exclusions for next set come from the PLANNED set (stable plan), regardless of write mode
    for (const id of plan.ids) { excludeIds.add(id); const g = groupById.get(id); if (g) excludeGroups.add(g); }
  }
  // pairwise overlaps (planned)
  const pair = (a, b) => planned[a].ids.filter((id) => new Set(planned[b].ids).has(id)).length;
  summary.push({ track: track.trackSlug, total: track.blueprint.totalQuestions, overlap12: pair(0, 1), overlap13: pair(0, 2), overlap23: pair(1, 2), sets: planned.map((p) => p.ids.length) });
}

console.log('\n=== SUMMARY (planned) ===');
for (const s of summary) console.log(`${s.track.padEnd(26)} sets=${s.sets.join('/')} overlap 1-2=${s.overlap12} 1-3=${s.overlap13} 2-3=${s.overlap23}`);
await client.close();
console.log(failures ? `\nFAILURES: ${failures}` : '\nALL OK (no failures)');
process.exit(failures ? 1 : 0);
