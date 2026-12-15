#!/usr/bin/env node
/**
 * Slice-2 item 7 — logged-in browser test (Edge via puppeteer-core).
 * Prereq: npm i --no-save --package-lock=false puppeteer-core
 * Server: production build on BASE with AUTH_TRUST_HOST=true (localhost).
 *
 * Flow: guest mid-test refresh-resume -> guest submit -> credentials login
 * -> guest-merge on login -> logged-in submit with wrong answers ->
 * MistakeVault receives them -> (best effort) share_click analytics capture.
 * Creates a disposable DB user; deletes all artifacts at the end (--keep to skip).
 * Screenshots -> $SLICE2_EVIDENCE or %TEMP%/owlprep-slice2-evidence/browser/
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = (process.env.BASE || 'http://localhost:3100').replace(/\/$/, '');
const EVIDENCE = process.env.SLICE2_EVIDENCE || path.join(process.env.TEMP || ROOT, 'owlprep-slice2-evidence', 'browser');
const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const TEST_EMAIL = 'slice2test-owlprep@example.com';
const TEST_PASSWORD = 'Slice2Test!2026';
const keep = process.argv.includes('--keep');
fs.mkdirSync(EVIDENCE, { recursive: true });

for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}

let failures = 0;
const ok = (cond, label, detail = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${detail ? '  ' + detail : ''}`); if (!cond) failures++; };
const shot = async (page, name) => { const p = path.join(EVIDENCE, name); await page.screenshot({ path: p }); console.log(`  screenshot ${p}`); return p; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const puppeteer = (await import('puppeteer-core')).default;
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();

// disposable credentials user (same scrypt format as lib/password.ts)
const salt = crypto.randomBytes(16).toString('hex');
const passwordHash = `${salt}:${crypto.scryptSync(TEST_PASSWORD, salt, 64).toString('hex')}`;
await db.collection('userprofiles').updateOne(
  { email: TEST_EMAIL },
  { $set: { name: 'Slice2 Test', passwordHash, role: 'STUDENT', lastActiveAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
  { upsert: true }
);
console.log(`test user ready: ${TEST_EMAIL} BASE=${BASE}`);

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--window-size=1280,900'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
const analyticsHits = [];
page.on('request', (req) => {
  const url = req.url();
  const data = req.postData() || '';
  if (url.includes('insights') || data.includes('share_click')) analyticsHits.push({ url: url.slice(0, 160), data: data.slice(0, 300) });
});
page.on('pageerror', (e) => console.log('  [pageerror]', String(e).slice(0, 200)));

async function clickByText(text, nth = 0) {
  const clicked = await page.evaluate((t, n) => {
    const els = [...document.querySelectorAll('button, a')].filter((b) => (b.textContent || '').includes(t));
    if (els[n]) { els[n].scrollIntoView(); els[n].click(); return true; }
    return false;
  }, text, nth);
  if (!clicked) throw new Error(`button not found: ${text}`);
  await sleep(600);
}
async function clickFirstOption() {
  const clicked = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button')].filter((b) => b.className.includes('text-left') && b.className.includes('px-3.5'));
    if (btns[0]) { btns[0].click(); return true; }
    return false;
  });
  if (!clicked) throw new Error('option button not found');
  await sleep(400);
}
const bodyText = () => page.evaluate(() => document.body.innerText);

// ---------- 1. Guest: start, answer 3, refresh-resume ----------
await page.goto(`${BASE}/tests/mock-bb-ad-1`, { waitUntil: 'networkidle2', timeout: 120000 });
await page.waitForFunction(() => document.body.innerText.includes('টেস্ট শুরু করো'), { timeout: 60000 });
await clickByText('টেস্ট শুরু করো');
await page.waitForFunction(() => document.body.innerText.includes('প্রশ্ন ১ /'), { timeout: 30000 });
for (let i = 0; i < 3; i++) { await clickFirstOption(); if (i < 2) await clickByText('পরের'); }
await shot(page, '01-guest-midtest.png');
const savedBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('owlprep-test-mock-bb-ad-1') || 'null'));
ok(savedBefore && Object.keys(savedBefore.answers || {}).length === 3, 'localStorage mid-test answers saved', `answers=${savedBefore ? Object.keys(savedBefore.answers || {}).length : 'none'} current=${savedBefore?.current}`);

await page.reload({ waitUntil: 'networkidle2', timeout: 120000 });
await page.waitForFunction(() => {
  const t = document.body.innerText;
  return t.includes('প্রশ্ন ৩ /') && t.includes('উত্তর দিয়েছ ৩টা');
}, { timeout: 60000 }).catch(() => {});
const afterReload = await bodyText();
ok(afterReload.includes('প্রশ্ন ৩ /') && afterReload.includes('উত্তর দিয়েছ ৩টা'), 'refresh-resume: back on Q3 with 3 answered', '');
await shot(page, '02-after-refresh-resume.png');

// ---------- 2. Guest submit ----------
await clickByText('জমা দাও');
await page.waitForFunction(() => document.body.innerText.includes('হ্যাঁ, জমা দাও'), { timeout: 30000 });
await clickByText('হ্যাঁ, জমা দাও');
await page.waitForFunction(() => document.body.innerText.includes('নেট স্কোর'), { timeout: 60000 });
await shot(page, '03-guest-result.png');
const guestId = await page.evaluate(() => localStorage.getItem('owlprep-guest-id'));
ok(!!guestId, 'guestId issued + stored', guestId || '');
const guestAttempt = await db.collection('testattempts').findOne({ guestId });
ok(!!guestAttempt && guestAttempt.userEmail === null, 'guest attempt stored server-side', guestAttempt ? `set=${guestAttempt.setSlug} correct=${guestAttempt.correct} wrong=${guestAttempt.wrong} blank=${guestAttempt.blank} net=${guestAttempt.netScore}` : 'not found');

// ---------- 3. Login (credentials) + guest merge ----------
const loginRes = await page.evaluate(async ({ email, password, callbackUrl }) => {
  const csrf = await (await fetch('/api/auth/csrf')).json();
  const body = new URLSearchParams({ csrfToken: csrf.csrfToken, email, password, callbackUrl, json: 'true' });
  const res = await fetch('/api/auth/callback/credentials', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  return { status: res.status, url: (await res.json().catch(() => ({}))).url || '' };
}, { email: TEST_EMAIL, password: TEST_PASSWORD, callbackUrl: `${BASE}/tests/mock-bb-ad-1` });
console.log(`  credentials callback: ${JSON.stringify(loginRes)}`);
await page.goto(`${BASE}/tests/mock-bb-ad-1`, { waitUntil: 'networkidle2', timeout: 120000 });
await page.waitForFunction(() => document.body.innerText.includes('টেস্ট শুরু করো'), { timeout: 60000 }).catch(() => {});
await sleep(3000); // merge effect fires on session mount
const mergedFor = await page.evaluate(() => localStorage.getItem('owlprep-guest-merged-for'));
const mergedAttempt = guestId ? await db.collection('testattempts').findOne({ userEmail: TEST_EMAIL, setSlug: 'mock-bb-ad-1' }) : null;
ok(mergedFor === guestId && !!mergedAttempt, 'guest-merge on login', `mergedFor=${mergedFor === guestId} attemptUser=${mergedAttempt?.userEmail || 'none'}`);
await shot(page, '04-after-login.png');
await page.goto(`${BASE}/prepare/bank/mock`, { waitUntil: 'networkidle2', timeout: 120000 });
await sleep(1500);
const mockPageText = await bodyText();
ok(mockPageText.includes('mock-bb-ad-1'), 'mock page recent results show merged attempt');
await shot(page, '04b-mock-recent-results.png');

// ---------- 4. Logged-in submit with wrong answers -> MistakeVault ----------
await page.goto(`${BASE}/tests/mock-ntrca-prelim-1`, { waitUntil: 'networkidle2', timeout: 120000 });
await page.waitForFunction(() => document.body.innerText.includes('টেস্ট শুরু করো'), { timeout: 60000 });
await clickByText('টেস্ট শুরু করো');
await page.waitForFunction(() => document.body.innerText.includes('প্রশ্ন ১ /'), { timeout: 30000 });
for (let i = 0; i < 10; i++) { await clickFirstOption(); if (i < 9) await clickByText('পরের'); }
await clickByText('জমা দাও');
await page.waitForFunction(() => document.body.innerText.includes('হ্যাঁ, জমা দাও'), { timeout: 30000 });
await clickByText('হ্যাঁ, জমা দাও');
await page.waitForFunction(() => document.body.innerText.includes('নেট স্কোর'), { timeout: 60000 });
await shot(page, '05-loggedin-result.png');
await sleep(1000);
const loggedAttempt = await db.collection('testattempts').findOne({ userEmail: TEST_EMAIL, setSlug: 'mock-ntrca-prelim-1' }, { sort: { completedAt: -1 } });
const vaultCount = await db.collection('mistakevaults').countDocuments({ userEmail: TEST_EMAIL, itemType: 'mcq' });
console.log(`  logged attempt: correct=${loggedAttempt?.correct} wrong=${loggedAttempt?.wrong} blank=${loggedAttempt?.blank} net=${loggedAttempt?.netScore}; vaultMcq=${vaultCount}`);
ok(!!loggedAttempt && loggedAttempt.wrong > 0, 'logged-in attempt recorded with wrong answers', `wrong=${loggedAttempt?.wrong}`);
ok(vaultCount === loggedAttempt?.wrong, 'MistakeVault received every wrong answer', `vault=${vaultCount} wrong=${loggedAttempt?.wrong}`);

// ---------- 5. share_click (best effort on localhost) ----------
try {
  await clickByText('স্কোর কার্ড শেয়ার করো');
  await page.waitForFunction(() => document.body.innerText.includes('PNG ডাউনলোড করো'), { timeout: 30000 });
  await shot(page, '06-share-modal.png');
  await clickByText('PNG ডাউনলোড করো');
  await sleep(2000);
  const hit = analyticsHits.find((h) => h.data.includes('share_click'));
  if (hit) ok(true, 'share_click analytics request captured', hit.data.slice(0, 160));
  else console.log(`WARN  share_click request not captured on localhost (analytics script 404 off-Vercel); captured=${analyticsHits.length} hits: ${JSON.stringify(analyticsHits).slice(0, 300)}`);
} catch (e) {
  console.log(`WARN  share flow incomplete on localhost: ${String(e).slice(0, 200)}`);
}

await browser.close();

// ---------- cleanup ----------
if (!keep) {
  for (const [coll, filter] of [
    ['testattempts', { userEmail: TEST_EMAIL }],
    ['mistakevaults', { userEmail: TEST_EMAIL }],
    ['attempts', { userEmail: TEST_EMAIL }],
  ]) {
    const r = await db.collection(coll).deleteMany(filter).catch(() => ({ deletedCount: -1 }));
    console.log(`cleanup ${coll}: deleted=${r.deletedCount}`);
  }
  if (guestId) {
    const r = await db.collection('testattempts').deleteMany({ guestId }).catch(() => ({ deletedCount: -1 }));
    console.log(`cleanup testattempts(guestId): deleted=${r.deletedCount}`);
  }
  await db.collection('userprofiles').deleteOne({ email: TEST_EMAIL });
  const left = await db.collection('testattempts').countDocuments({ userEmail: TEST_EMAIL });
  const leftVault = await db.collection('mistakevaults').countDocuments({ userEmail: TEST_EMAIL });
  const leftUser = await db.collection('userprofiles').countDocuments({ email: TEST_EMAIL });
  ok(left === 0 && leftVault === 0 && leftUser === 0, 'cleanup complete', `attempts=${left} vault=${leftVault} user=${leftUser}`);
} else {
  console.log('cleanup SKIPPED (--keep)');
}

await client.close();
console.log(failures ? `\nFAILURES: ${failures}` : '\nALL BROWSER CHECKS PASSED');
process.exit(failures ? 1 : 0);
