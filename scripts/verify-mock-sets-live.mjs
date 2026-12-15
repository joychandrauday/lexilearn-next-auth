#!/usr/bin/env node
/**
 * Live verification for Slice 1 mock sets.
 * Usage: node scripts/verify-mock-sets-live.mjs [baseUrl] [--submit] [--cleanup]
 * - Parses /prepare category mock counts from SSR HTML.
 * - Opens every mock set 1..3 for the 8 MCQ tracks via /api/tests/{slug}
 *   (question count, duration, negativeMark, PY-only flags, subject mix).
 * - With --submit: submits one deterministic synthetic attempt per bullet
 *   track (60% correct / 30% wrong / 10% blank, timeSeconds = duration+754s)
 *   and asserts netScore + overtimeSeconds from the server result.
 * - With --cleanup: deletes the synthetic guest TestAttempts it created.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = (process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'http://localhost:3100').replace(/\/$/, '');
const doSubmit = process.argv.includes('--submit');
const cleanup = process.argv.includes('--cleanup');
const GUEST_PREFIX = 'verify-slice1-';

for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}

const BN = { '০': 0, '১': 1, '২': 2, '৩': 3, '৪': 4, '৫': 5, '৬': 6, '৭': 7, '৮': 8, '৯': 9 };
const bnToInt = (s) => [...s].filter((c) => c in BN).map((c) => BN[c]).join('') || null;

// [slug, expected script will read from API; listed for submit-matrix]
const SUBMIT_TRACKS = ['bb-ad', 'combined-officer-general', 'bcs-prelim', 'ntrca-prelim', 'primary-written', 'govt-generic'];
const ALL_TRACKS = ['bb-ad', 'combined-senior-officer', 'combined-officer-general', 'combined-officer-cash', 'bcs-prelim', 'ntrca-prelim', 'primary-written', 'govt-generic'];
const CATEGORIES = ['bank', 'bcs', 'ntrca', 'primary', 'govt'];

let failures = 0;
const ok = (cond, label, detail = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${detail ? '  ' + detail : ''}`); if (!cond) failures++; };

console.log(`BASE ${base} submit=${doSubmit}`);
const prepRes = await fetch(`${base}/prepare`);
const prepHtml = (await prepRes.text()).replace(/<!-- -->/g, '');
ok(prepRes.status === 200, 'GET /prepare', `status=${prepRes.status}`);
for (const cat of CATEGORIES) {
  const cardStart = prepHtml.indexOf(`href="/prepare/${cat}"`);
  const card = cardStart >= 0 ? prepHtml.slice(cardStart, cardStart + 4000) : '';
  const m = card.match(/ফুল মক সেট<\/dt><dd[^>]*>([০-৯]+)টি<\/dd>/);
  const n = m ? bnToInt(m[1]) : null;
  ok(n !== null && Number(n) > 0, `/prepare mock count ${cat}`, m ? `count=${n}` : 'not found');
}

// Open all 24 sets via API
const setMeta = new Map();
for (const track of ALL_TRACKS) {
  for (let i = 1; i <= 3; i++) {
    const slug = `mock-${track}-${i}`;
    const res = await fetch(`${base}/api/tests/${slug}`);
    const json = await res.json().catch(() => null);
    const qs = json?.questions || [];
    setMeta.set(slug, { json, qs });
    const practiceCount = qs.filter((q) => q.isPractice).length;
    const optLens = [...new Set(qs.map((q) => q.options?.length))].join(',');
    ok(res.ok && json?.success && qs.length > 0, `GET /api/tests/${slug}`, `status=${res.status} q=${qs.length} dur=${json?.set?.durationMinutes} neg=${json?.set?.negativeMark} practice=${practiceCount} optLens=${optLens}`);
    if (practiceCount) failures++, console.log(`  FAIL practice questions leaked into PY mock ${slug}: ${practiceCount}`);
  }
}

// Determinism spot-check: same slug fetched twice = same ids in same order
for (const slug of [`mock-bb-ad-1`, `mock-bcs-prelim-1`, `mock-primary-written-1`]) {
  const again = await (await fetch(`${base}/api/tests/${slug}`)).json();
  const a = (setMeta.get(slug)?.qs || []).map((q) => q.sourceId).join(',');
  const b = (again?.questions || []).map((q) => q.sourceId).join(',');
  ok(a === b && a.length > 0, `stable order ${slug}`, `${(again?.questions || []).length}q identical=${a === b}`);
}

// Page shells for one mock per category
for (const [track, cat] of [['bb-ad', 'bank'], ['bcs-prelim', 'bcs'], ['ntrca-prelim', 'ntrca'], ['primary-written', 'primary'], ['govt-generic', 'govt']]) {
  const r = await fetch(`${base}/prepare/${cat}/mock`);
  ok(r.status === 200, `GET /prepare/${cat}/mock (track ${track})`, `status=${r.status}`);
  const t = await fetch(`${base}/tests/mock-${track}-1`);
  ok(t.status === 200, `GET /tests/mock-${track}-1`, `status=${t.status}`);
}

if (cleanup) {
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
  await client.connect();
  const names = (await client.db().listCollections().toArray()).map((c) => c.name).filter((n) => /testattempt/i.test(n));
  for (const n of names) {
    const r = await client.db().collection(n).deleteMany({ guestId: { $regex: `^${GUEST_PREFIX}` } });
    console.log(`cleanup ${n}: deleted=${r.deletedCount}`);
  }
  await client.close();
}

if (doSubmit) {
  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
  await client.connect();
  const QB = client.db().collection('questionbankitems');
  for (const track of SUBMIT_TRACKS) {
    const slug = `mock-${track}-1`;
    const { json, qs } = setMeta.get(slug);
    const total = qs.length;
    const ids = qs.map((q) => q.sourceId);
    const docs = await QB.find({ sourceId: { $in: ids } }, { projection: { sourceId: 1, answerIndex: 1, correctAnswer: 1, options: 1 } }).toArray();
    const byId = new Map(docs.map((d) => [d.sourceId, d]));
    const nCorrect = Math.floor(total * 0.6);
    const nWrong = Math.floor(total * 0.3);
    const answers = ids.map((id, i) => {
      const d = byId.get(id);
      const correctIdx = Number.isInteger(d.answerIndex) && d.answerIndex >= 0 ? d.answerIndex : d.options.indexOf(d.correctAnswer);
      if (i < nCorrect) return { sourceId: id, selectedIndex: correctIdx };
      if (i < nCorrect + nWrong) return { sourceId: id, selectedIndex: (correctIdx + 1) % d.options.length };
      return { sourceId: id, selectedIndex: -1 };
    });
    const expectedBlank = total - nCorrect - nWrong;
    const neg = json.set.negativeMark;
    const expectedNet = Math.round((nCorrect - nWrong * neg) * 100) / 100;
    const timeSeconds = json.set.durationMinutes * 60 + 754;
    const res = await fetch(`${base}/api/tests/submit`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ setSlug: slug, answers, timeSeconds, guestId: `${GUEST_PREFIX}${track}` }),
    });
    const out = await res.json().catch(() => null);
    const r = out?.result;
    const passRes = res.ok && out?.success && r && r.correct === nCorrect && r.wrong === nWrong && r.blank === expectedBlank &&
      r.netScore === expectedNet && r.negativeMark === neg && r.overtimeSeconds === 754;
    ok(passRes, `submit ${slug}`, r ? `correct=${r.correct} wrong=${r.wrong} blank=${r.blank} net=${r.netScore} (expect ${expectedNet} = ${nCorrect} - ${nWrong}x${neg}) neg=${r.negativeMark} overtime=${r.overtimeSeconds}s time=${r.timeSeconds}s total=${r.total}` : `status=${res.status} ${JSON.stringify(out)?.slice(0, 200)}`);
  }
  await client.close();
}

console.log(failures ? `\nFAILURES: ${failures}` : '\nALL CHECKS PASSED');
process.exit(failures ? 1 : 0);
