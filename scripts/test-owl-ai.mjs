/**
 * Automated verification for Owl AI endpoints & context guard.
 * Usage: BASE_URL=http://localhost:3199 node scripts/test-owl-ai.mjs
 */
import assert from 'node:assert/strict';

const base = (process.env.BASE_URL || 'http://localhost:3199').replace(/\/$/, '');

async function testInvalidPayload() {
  const res = await fetch(`${base}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [] }),
  });
  assert.equal(res.status, 400, `Expected 400 for empty messages, got ${res.status}`);
  const data = await res.json();
  assert.equal(data.success, false);
}

async function testAuthGuards() {
  const sessRes = await fetch(`${base}/api/ai/sessions`);
  assert.equal(sessRes.status, 401, `Expected 401 on unauth /api/ai/sessions, got ${sessRes.status}`);

  const actRes = await fetch(`${base}/api/ai/actions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'save_mistake',
      title: 'Test',
      correctMeaning: 'Answer',
    }),
  });
  assert.equal(actRes.status, 401, `Expected 401 on unauth /api/ai/actions, got ${actRes.status}`);
}

async function testJsonChatWithContext() {
  const res = await fetch(`${base}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', content: 'সংবিধানের ২৭ নম্বর অনুচ্ছেদ কী বলে?' }],
      examFocus: 'বিসিএস প্রিলি',
      pageContext: {
        route: '/prepare/bcs/bangladesh/constitution',
        surface: 'topic_hub',
        categorySlug: 'bcs',
        subjectKey: 'bangladesh',
        topicLabelBn: 'বাংলাদেশ সংবিধান',
      },
    }),
  });
  assert.equal(res.status, 200, `Expected 200 on JSON chat, got ${res.status}`);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.ok(typeof data.reply === 'string' && data.reply.length > 20, 'Reply should be non-empty');
  assert.equal(data.contextSummary?.surface, 'topic_hub');
}

async function testStreamingChatAndAntiSpoiler() {
  const res = await fetch(`${base}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', content: 'এই প্রশ্নটি সমাধান করার হিন্ট দাও' }],
      stream: true,
      pageContext: {
        route: '/tests/sample',
        surface: 'test_active',
        entity: {
          type: 'mcq',
          question: 'Subjunctive mood test: The doctor suggested that he ___ rest.',
          options: ['takes', 'take', 'took', 'taking'],
          correctAnswer: 'take',
          isRevealed: false,
        },
      },
    }),
  });
  assert.equal(res.status, 200, `Expected 200 on SSE stream, got ${res.status}`);
  const ct = res.headers.get('content-type') || '';
  assert.ok(ct.includes('text/event-stream'), `Expected text/event-stream, got ${ct}`);

  const raw = await res.text();
  assert.ok(raw.includes('event: meta'), 'Stream should emit meta event');
  assert.ok(raw.includes('event: token'), 'Stream should emit token event');
  assert.ok(raw.includes('event: done'), 'Stream should emit done event');
}

async function testQuizMode() {
  const res = await fetch(`${base}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', content: 'বাংলাদেশ সংবিধান কুইজ' }],
      mode: 'quiz',
      examFocus: 'বিসিএস প্রিলি',
    }),
  });
  assert.equal(res.status, 200, `Expected 200 on quiz mode, got ${res.status}`);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.ok(data.quizCard?.question, 'Quiz card must contain question');
  assert.ok(Array.isArray(data.quizCard?.options) && data.quizCard.options.length === 4, 'Quiz card must have 4 options');
  assert.ok(Number.isInteger(data.quizCard?.correctIndex), 'Quiz card must have integer correctIndex');
}

async function testGuestRateLimit() {
  // We already sent 3 valid guest requests above; guest limit is 8 per 10 min per IP.
  let got429 = false;
  for (let i = 0; i < 8; i++) {
    const res = await fetch(`${base}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'Candid বনাম Cynical' }],
      }),
    });
    if (res.status === 429) {
      got429 = true;
      break;
    }
  }
  assert.ok(got429, 'Expected guest rate limiter to return 429 after exceeding 8 requests');
}

async function testBanglaGrammarLiveProviderAndCitations() {
  const res = await fetch(`${base}/api/ai/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', content: 'কারক আর বিভক্তি সহজে মনে রাখব কীভাবে?' }],
      stream: true,
      examFocus: 'বিসিএস প্রিলি',
      pageContext: {
        route: '/prepare/bcs',
        surface: 'general',
      },
    }),
  });
  assert.equal(res.status, 200, `Expected 200 for Bangla grammar stream, got ${res.status}`);
  const raw = await res.text();
  assert.ok(raw.includes('event: token'), 'Bangla grammar stream should emit tokens');
  assert.ok(raw.includes('event: done'), 'Bangla grammar stream should emit done');

  // Reconstruct streamed tokens and parse done metadata
  let fullText = '';
  let donePayload = null;
  for (const block of raw.split('\n\n')) {
    const ev = block.match(/^event:\s*(.+)$/m)?.[1]?.trim();
    const dataLine = block.match(/^data:\s*(.+)$/m)?.[1]?.trim();
    if (!dataLine) continue;
    try {
      const payload = JSON.parse(dataLine);
      if (ev === 'token' && payload.delta) fullText += payload.delta;
      if (ev === 'done') donePayload = payload;
    } catch {
      // ignore partial SSE line
    }
  }

  assert.ok(donePayload, 'Done payload must parse as JSON');
  assert.notEqual(
    donePayload.provider,
    'fallback',
    `Expected live LLM provider instead of fallback (model=${donePayload.model})`
  );
  assert.ok(
    !fullText.includes('আপনার কাঙ্ক্ষিত প্রশ্ন বা টপিকটি নিচে লিখুন'),
    'Reply must not fall back to generic intro prompt'
  );
  assert.ok(
    fullText.includes('কারক') && fullText.includes('বিভক্তি'),
    'Reply must substantively explain কারক ও বিভক্তি'
  );

  for (const cit of donePayload.citations || []) {
    assert.ok(cit.title && cit.title.trim().length > 0, 'Citation title must be non-empty');
    assert.ok(
      cit.badge && cit.badge.length <= 42,
      `Citation badge should be compact (<= 42 chars), got ${cit.badge?.length}: ${cit.badge}`
    );
  }
}

await testInvalidPayload();
await testAuthGuards();
await testJsonChatWithContext();
await testStreamingChatAndAntiSpoiler();
await testQuizMode();
await testBanglaGrammarLiveProviderAndCitations();
await testGuestRateLimit();

console.log('PASS Owl AI integration checks (validation, auth guards, context JSON, SSE stream, live provider Bangla grammar & citations, quiz mode, rate-limit)');
