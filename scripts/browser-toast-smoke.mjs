#!/usr/bin/env node
/**
 * Sonner DeferredToaster queue check: fire an error toast as early as
 * possible after page load (before the idle-mounted Toaster appears) and
 * confirm it still renders once the Toaster mounts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = (process.env.BASE || 'http://localhost:3100').replace(/\/$/, '');
const EVIDENCE = process.env.SLICE2_EVIDENCE || path.join(process.env.TEMP || ROOT, 'owlprep-slice2-evidence', 'browser-nav');
const EDGE = process.env.EDGE_PATH || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
fs.mkdirSync(EVIDENCE, { recursive: true });

const puppeteer = (await import('puppeteer-core')).default;
const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
const t0 = Date.now();
await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForSelector('input[type="email"]', { timeout: 60000 });
await page.type('input[type="email"]', 'wrong@example.com');
await page.type('input[type="password"]', 'wrong-password-123');
await page.click('button[type="submit"]');
console.log(`  submitted wrong credentials at +${Date.now() - t0}ms (Toaster mounts on idle ~2.5s)`);
let toastText = '';
try {
  await page.waitForFunction(
    () => document.body.innerText.includes('ভুল ইমেইল বা পাসওয়ার্ড'),
    { timeout: 10000 }
  );
  toastText = await page.evaluate(() => {
    const el = [...document.querySelectorAll('[data-sonner-toast], li')].find((x) => (x.textContent || '').includes('ভুল'));
    return el ? el.textContent.trim().slice(0, 120) : document.body.innerText.includes('ভুল ইমেইল বা পাসওয়ার্ড') ? '(in body)' : '';
  });
} catch {}
await page.screenshot({ path: path.join(EVIDENCE, '07-early-toast.png') });
const pass = toastText.length > 0;
console.log(`${pass ? 'PASS' : 'FAIL'}  early toast queued and rendered after deferred mount  ${toastText}`);
await browser.close();
process.exit(pass ? 0 : 1);
