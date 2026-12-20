/**
 * Telegram alert test with a local fake Telegram API.
 * Never calls api.telegram.org and never uses a real token.
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import { notifyNewRegistration, sendTelegramMessage } from '../lib/telegram.ts';

const saved = {
  token: process.env.TELEGRAM_BOT_TOKEN,
  chat: process.env.TELEGRAM_CHAT_ID,
  base: process.env.TELEGRAM_API_BASE,
};

delete process.env.TELEGRAM_BOT_TOKEN;
delete process.env.TELEGRAM_CHAT_ID;
const unconfigured = await notifyNewRegistration({ email: 'a@example.com', source: 'test' });
assert.equal(unconfigured.ok, false);
assert.equal(unconfigured.skipped, true, 'must skip cleanly when not configured');

const requests = [];
let failNext = false;
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    requests.push({ url: req.url, body: JSON.parse(body || '{}') });
    res.setHeader('Content-Type', 'application/json');
    if (failNext) {
      res.statusCode = 401;
      res.end(JSON.stringify({ ok: false, description: `Unauthorized bot${process.env.TELEGRAM_BOT_TOKEN}` }));
    } else {
      res.end(JSON.stringify({ ok: true, result: { message_id: 1 } }));
    }
  });
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

process.env.TELEGRAM_API_BASE = `http://127.0.0.1:${port}`;
process.env.TELEGRAM_BOT_TOKEN = 'test-token-not-real';
process.env.TELEGRAM_CHAT_ID = '12345';

const result = await notifyNewRegistration({ email: 'student@example.com', name: '<Test>', source: 'e2e' });
assert.equal(result.ok, true);
assert.equal(requests.length, 1);
assert.equal(requests[0].body.chat_id, '12345');
assert.ok(requests[0].body.text.includes('student@example.com'));
assert.ok(requests[0].body.text.includes('&lt;Test&gt;'), 'name must be HTML-escaped');
assert.ok(!requests[0].body.text.includes('test-token-not-real'));

failNext = true;
const failed = await sendTelegramMessage('boom');
assert.equal(failed.ok, false);
assert.ok(!String(failed.error).includes('test-token-not-real'), 'token must be redacted from errors');
assert.ok(String(failed.error).includes('[redacted]'));

await new Promise((resolve) => server.close(resolve));

process.env.TELEGRAM_BOT_TOKEN = saved.token;
process.env.TELEGRAM_CHAT_ID = saved.chat;
process.env.TELEGRAM_API_BASE = saved.base;
if (saved.token === undefined) delete process.env.TELEGRAM_BOT_TOKEN;
if (saved.chat === undefined) delete process.env.TELEGRAM_CHAT_ID;
if (saved.base === undefined) delete process.env.TELEGRAM_API_BASE;

console.log('PASS telegram alerts:', {
  unconfigured: 'skipped',
  configured: result.ok,
  chatIdForwarded: requests[0].body.chat_id,
  htmlEscaped: true,
  errorRedacted: true,
});
