#!/usr/bin/env node
/**
 * No-visual/behaviour-change smoke test for the Navbar/BottomNav refactor.
 * Desktop: hover each antd dropdown (প্রস্তুতি/অনুশীলন/রিসোর্স) and confirm
 * menu items appear. Mobile: header hamburger drawer + BottomNav drawer.
 * Logged-in: avatar dropdown menu appears. Screenshots to $SLICE2_EVIDENCE/browser-nav/.
 * Prereq: npm i --no-save --package-lock=false puppeteer-core; prod server on BASE.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = (process.env.BASE || 'http://localhost:3100').replace(/\/$/, '');
const EVIDENCE = process.env.SLICE2_EVIDENCE || path.join(process.env.TEMP || ROOT, 'owlprep-slice2-evidence', 'browser-nav');
const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const TEST_EMAIL = 'navsmoke-owlprep@example.com';
const TEST_PASSWORD = 'NavSmoke!2026';
fs.mkdirSync(EVIDENCE, { recursive: true });

for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}

let failures = 0;
const ok = (c, l, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${d ? '  ' + d : ''}`); if (!c) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const puppeteer = (await import('puppeteer-core')).default;
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();
const salt = crypto.randomBytes(16).toString('hex');
const passwordHash = `${salt}:${crypto.scryptSync(TEST_PASSWORD, salt, 64).toString('hex')}`;
await db.collection('userprofiles').updateOne(
  { email: TEST_EMAIL },
  { $set: { name: 'Nav Smoke', passwordHash, role: 'STUDENT', lastActiveAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
  { upsert: true }
);

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
const shot = async (name) => { await page.screenshot({ path: path.join(EVIDENCE, name) }); console.log(`  screenshot ${name}`); };

// ---------- Desktop dropdowns ----------
await page.setViewport({ width: 1280, height: 900 });
await page.goto(`${BASE}/prepare`, { waitUntil: 'networkidle2', timeout: 120000 });
await sleep(1500);

async function hoverButtonWithText(text) {
  const box = await page.evaluate((t) => {
    const el = [...document.querySelectorAll('header button')].find((b) => (b.textContent || '').includes(t));
    if (!el) return null;
    el.scrollIntoView();
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, text);
  if (!box) throw new Error(`trigger not found: ${text}`);
  await page.mouse.move(box.x, box.y);
  await sleep(1200);
}
const bodyHas = (t) => page.evaluate((x) => document.body.innerText.includes(x), t);

await hoverButtonWithText('প্রস্তুতি');
ok(await bodyHas('এক জায়গায় সব পরীক্ষার প্রস্তুতি'), 'prep dropdown opens with /prepare item');
await shot('01-desktop-prep-dropdown.png');
await hoverButtonWithText('অনুশীলন');
ok(await bodyHas('মডেল টেস্ট'), 'practice dropdown opens');
await hoverButtonWithText('রিসোর্স');
ok(await bodyHas('পোমোডোরো ফোকাস টাইমার'), 'resources dropdown opens');
await shot('02-desktop-resources-dropdown.png');

// ---------- Logged-in avatar menu ----------
const loginRes = await page.evaluate(async ({ email, password }) => {
  const csrf = await (await fetch('/api/auth/csrf')).json();
  const body = new URLSearchParams({ csrfToken: csrf.csrfToken, email, password, callbackUrl: location.origin + '/prepare', json: 'true' });
  const res = await fetch('/api/auth/callback/credentials', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  return res.status;
}, { email: TEST_EMAIL, password: TEST_PASSWORD });
console.log(`  credentials callback status=${loginRes}`);
await page.goto(`${BASE}/prepare`, { waitUntil: 'networkidle2', timeout: 120000 });
await sleep(2000);
const avatarBox = await page.evaluate(() => {
  const el = document.querySelector('header .cursor-pointer.rounded-full') || [...document.querySelectorAll('header div')].find((d) => d.className.includes('rounded-full') && d.className.includes('cursor-pointer'));
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});
ok(!!avatarBox, 'logged-in avatar trigger present');
if (avatarBox) {
  await page.mouse.move(avatarBox.x, avatarBox.y);
  await sleep(800);
  await page.mouse.click(avatarBox.x, avatarBox.y);
  await sleep(1200);
  ok(await bodyHas('আমার প্রোফাইল (My Profile)'), 'user menu opens with profile item');
  await shot('03-desktop-user-menu.png');
}

// ---------- Mobile drawers ----------
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await page.goto(`${BASE}/prepare`, { waitUntil: 'networkidle2', timeout: 120000 });
await sleep(1500);
// Header hamburger (md:hidden button in header row)
const hamClicked = await page.evaluate(() => {
  const b = [...document.querySelectorAll('header button')].find((x) => x.className.includes('md:hidden'));
  if (b) { b.click(); return true; }
  return false;
});
ok(hamClicked, 'mobile header hamburger found');
await sleep(1800);
ok(await bodyHas('বিষয়ভিত্তিক প্রস্তুতি'), 'header mobile drawer opens with sections');
await shot('04-mobile-header-drawer.png');
// close drawer via Escape / overlay click
await page.keyboard.press('Escape');
await sleep(800);
// BottomNav সকল মেনু
const bottomClicked = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes('সকল মেনু'));
  if (b) { b.click(); return true; }
  return false;
});
ok(bottomClicked, 'bottom nav menu button found');
await sleep(1800);
ok(await bodyHas('সকল বিষয়ের প্রস্তুতি মেনু'), 'bottom-nav drawer opens');
await shot('05-mobile-bottomnav-drawer.png');

await browser.close();
await db.collection('userprofiles').deleteOne({ email: TEST_EMAIL });
const leftUser = await db.collection('userprofiles').countDocuments({ email: TEST_EMAIL });
console.log(`cleanup user deleted, remaining=${leftUser}`);
await client.close();
console.log(failures ? `\nFAILURES: ${failures}` : '\nALL NAV SMOKE CHECKS PASSED');
process.exit(failures ? 1 : 0);
