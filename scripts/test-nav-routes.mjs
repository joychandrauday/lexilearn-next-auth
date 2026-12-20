/**
 * Navbar route coverage test: every link in the shared nav config must resolve
 * to a real Next.js page/route, and no href may be duplicated across groups.
 * Usage: node scripts/test-nav-routes.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { MENU_GROUPS, DIRECT_LINKS, CTA_LINK, PROFILE_LINKS } from '../lib/nav/menu.ts';

function resolveRoute(href) {
  const parts = href.split('/').filter(Boolean);
  let dir = 'app';
  if (!fs.existsSync(dir)) return false;
  for (const part of parts) {
    const exact = path.join(dir, part);
    if (fs.existsSync(exact) && fs.statSync(exact).isDirectory()) {
      dir = exact;
      continue;
    }
    const dynamic = fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && /^\[.*\]$/.test(e.name))
      .map((e) => e.name)[0];
    if (!dynamic) return false;
    dir = path.join(dir, dynamic);
  }
  return fs.existsSync(path.join(dir, 'page.tsx')) || fs.existsSync(path.join(dir, 'route.ts'));
}

const links = [
  ...MENU_GROUPS.flatMap((g) => g.sections.flatMap((s) => s.links)),
  ...DIRECT_LINKS,
  CTA_LINK,
  ...PROFILE_LINKS,
];

const bad = links.filter((l) => !resolveRoute(l.href));
assert.deepEqual(bad.map((b) => b.href), [], `unresolvable nav links: ${bad.map((b) => b.href).join(', ')}`);

const seen = new Map();
for (const link of links) seen.set(link.href, (seen.get(link.href) || 0) + 1);
const duplicates = [...seen.entries()].filter(([, n]) => n > 1).map(([href]) => href);
assert.deepEqual(duplicates, [], `duplicate nav hrefs: ${duplicates.join(', ')}`);

console.log('PASS nav routes:', {
  links: links.length,
  groups: MENU_GROUPS.map((g) => `${g.label}(${g.sections.reduce((n, s) => n + s.links.length, 0)})`),
  primaryItems: MENU_GROUPS.length + DIRECT_LINKS.length,
  duplicates: duplicates.length,
});
