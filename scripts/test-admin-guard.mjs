/**
 * Unauthenticated admin guard test.
 * Usage: BASE_URL=http://localhost:3101 node scripts/test-admin-guard.mjs
 * Requires a running server. No DB access needed: the guard must reject first.
 */
import assert from 'node:assert/strict';

const base = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');

async function check(path, allowedStatuses, label) {
  const res = await fetch(`${base}${path}`, { redirect: 'manual' });
  assert.ok(
    allowedStatuses.includes(res.status),
    `${label}: expected ${allowedStatuses.join('/')} but got ${res.status}`
  );
  return res;
}

const page = await check('/admin', [307, 308, 302, 303], 'unauth /admin redirect');
const location = page.headers.get('location') || '';
assert.ok(location.includes('/login'), `unauth /admin must redirect to /login, got ${location}`);

const api = await check('/api/admin/stats', [401, 403], 'unauth admin API');
const body = await api.json().catch(() => ({}));
assert.ok(!body?.stats, 'unauth admin API must not leak stats');

const editorial = await check('/api/admin/prepare?mode=topics', [401, 403], 'unauth editorial API');

console.log('PASS admin guard:', {
  adminPage: `${page.status} -> ${location}`,
  statsApi: api.status,
  editorialApi: editorial.status,
});
