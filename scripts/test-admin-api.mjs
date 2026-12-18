#!/usr/bin/env node
/**
 * Contract test suite for OwlPrep Admin Data API (/api/admin/*).
 * Usage:
 *   BASE_URL=http://127.0.0.1:3000 OWL_PREP_ADMIN_KEY=... node scripts/test-admin-api.mjs
 *
 * Tests per endpoint:
 * - Unauthenticated -> 401
 * - Invalid payload -> 400 with field errors
 * - Dry-run (?dryRun=1) -> 200 without DB write
 * - Upsert idempotency + GET-after-POST verify (when WRITE_TEST=1 on dev/local)
 */

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const KEY = process.env.OWL_PREP_ADMIN_KEY;

if (!KEY) {
  console.error('OWL_PREP_ADMIN_KEY is required');
  process.exit(1);
}

let passed = 0;
let failed = 0;

async function req(path, { method = 'GET', key = KEY, body, headers = {} } = {}) {
  const h = { 'Content-Type': 'application/json', ...headers };
  if (key) h['x-owlprep-key'] = key;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, json };
}

function assert(cond, label, detail = '') {
  if (cond) {
    passed++;
    console.log(`  PASS: ${label}`);
  } else {
    failed++;
    console.error(`  FAIL: ${label}`, detail);
  }
}

async function run() {
  console.log(`Running Admin API contract tests against ${BASE}`);

  // 1. Auth checks (401) across endpoints
  for (const ep of [
    '/api/admin/health',
    '/api/admin/daily-data?date=2026-12-18&type=post-log',
    '/api/admin/circulars',
    '/api/admin/news',
    '/api/admin/feed',
    '/api/admin/daily-10',
    '/api/admin/question-bank',
    '/api/admin/notes',
    '/api/admin/exam-tricks',
    '/api/admin/leads',
    '/api/admin/openapi',
  ]) {
    const r = await req(ep, { key: null });
    assert(r.status === 401 && r.json?.ok === false, `401 unauth on GET ${ep}`, r);
  }

  // 2. Health & OpenAPI & Leads (with muse actor masking check)
  {
    const h = await req('/api/admin/health');
    assert(h.status === 200 && h.json?.ok === true && h.json?.data?.status === 'healthy', 'GET /api/admin/health 200', h);

    const o = await req('/api/admin/openapi');
    assert(o.status === 200 && o.json?.ok === true && o.json?.data?.openapi === '3.1.0', 'GET /api/admin/openapi 200');

    const l = await req('/api/admin/leads?limit=5', { headers: { 'x-owlprep-actor': 'muse' } });
    assert(l.status === 200 && l.json?.ok === true && l.json?.data?.masked === true, 'GET /api/admin/leads masked for muse');
  }

  // 3. Invalid payload -> 400 with field errors + unknown fields rejected
  {
    const r1 = await req('/api/admin/daily-data', {
      method: 'POST',
      body: { date: 'bad-date', type: 'post-log', payload: {}, extraField: 1 },
    });
    assert(r1.status === 400 && r1.json?.ok === false && r1.json?.error?.fields, '400 on invalid daily-data', r1);

    const r2 = await req('/api/admin/circulars', {
      method: 'POST',
      body: { org: 'BB', post: 'AD', noticeNo: '01', vacancies: 10, applyStart: '2026-12-01', applyEnd: '2026-12-30', lastCheckedAt: '2026-12-18' },
    });
    assert(r2.status === 400 && r2.json?.error?.fields?.sourceUrl, '400 on circular missing sourceUrl', r2);

    const r3 = await req('/api/admin/news', {
      method: 'POST',
      body: {
        title: 'Opinion test headline',
        source: 'প্রথম আলো',
        sourceUrl: 'https://www.prothomalo.com/opinion/column/test-123',
        publishedAt: '2026-12-18T05:00:00Z',
        isAiSummary: true,
        type: 'news',
        category: 'national',
        summary: 'Summary with scope and details.',
        highYieldFacts: ['Fact 1'],
      },
    });
    assert(r3.status === 400, '400 on opinion URL labelled as news', r3);

    const r4 = await req('/api/admin/feed', {
      method: 'POST',
      body: {
        title: 'Bad MCQ',
        type: 'exam_mcq',
        mcqData: { question: 'Q?', options: ['A', 'B'], correctAnswer: 'A', explanation: 'Why' },
        likes: 999,
      },
    });
    assert(r4.status === 400, '400 on feed MCQ <4 options and fabricated likes', r4);

    const r5 = await req('/api/admin/daily-10', {
      method: 'POST',
      body: { date: '2026-12-18', questions: [] },
    });
    assert(r5.status === 400, '400 on daily-10 with != 10 questions', r5);

    const r6 = await req('/api/admin/question-bank', {
      method: 'POST',
      body: {
        items: [{
          question: 'Test PY without source?',
          options: ['A', 'B', 'C', 'D'],
          correctAnswer: 'A',
          explanation: 'Exp',
          subject: 'general',
          topic: 'Test',
          isPractice: false,
        }],
      },
    });
    assert(r6.status === 400, '400 on PY question without exam/year/source', r6);

    const r7 = await req('/api/admin/exam-tricks', {
      method: 'POST',
      body: {
        stream: 'bank',
        category: 'Math',
        topic: 'Test',
        title: 'Bad Formula',
        formulas: [{ name: 'Bad', latex: '(a + b', explanation: 'Unbalanced' }],
      },
    });
    assert(r7.status === 400, '400 on unbalanced formula parentheses', r7);
  }

  // 4. Dry-run mode (?dryRun=1) -> 200 without writing
  {
    const d1 = await req('/api/admin/daily-data?dryRun=1', {
      method: 'POST',
      body: { date: '2026-12-18', type: 'post-log', payload: { dryRunCheck: true } },
    });
    assert(d1.status === 200 && d1.json?.data?.dryRun === true, 'Dry-run daily-data 200', d1);

    const d2 = await req('/api/admin/notes?dryRun=1', {
      method: 'POST',
      body: { topicKey: 'test-dry-run', noteBn: 'বাংলা নোট পরীক্ষা', status: 'draft' },
    });
    assert(d2.status === 200 && d2.json?.data?.dryRun === true, 'Dry-run notes 200', d2);
  }

  // 5. Optional live write + GET-after-POST + soft-delete test
  if (process.env.WRITE_TEST === '1') {
    const testDate = '2026-12-18';
    const postRes = await req('/api/admin/daily-data', {
      method: 'POST',
      headers: { 'idempotency-key': `contract-${Date.now()}` },
      body: { date: testDate, type: 'post-log', payload: { contractTest: true, ts: Date.now() } },
    });
    assert(postRes.status === 200 && postRes.json?.ok === true, 'POST daily-data post-log 200', postRes);

    const getRes = await req(`/api/admin/daily-data?date=${testDate}&type=post-log`);
    assert(getRes.status === 200 && getRes.json?.data?.payload?.contractTest === true, 'GET-after-POST daily-data verify', getRes);

    const delRes = await req(`/api/admin/daily-data?date=${testDate}&type=post-log`, { method: 'DELETE' });
    assert(delRes.status === 200 && delRes.json?.data?.status === 'deleted', 'Soft-delete daily-data verify', delRes);
  }

  console.log(`\nSummary: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
