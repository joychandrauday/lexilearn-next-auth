#!/usr/bin/env node
/**
 * Publish imported Analytical practice questions AFTER human approval.
 *
 * Joy's approval basis (2026-12-16): each answer key was independently
 * re-derived and checked against its file explanation before publishing;
 * any mismatch would have been left as draft (flagged). This script
 * re-checks the publish gate mechanically (explanation required) and only
 * flips reviewStatus draft -> published for practice-analytical-joy-* items.
 * Usage: node scripts/publish-analytical-practice.mjs [--dry-run]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dryRun = process.argv.includes('--dry-run');
for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const QB = client.db().collection('questionbankitems');
const docs = await QB.find({ sourceId: /^practice-analytical-joy-/, isPractice: true }).sort({ sourceId: 1 }).toArray();
console.log(`practice-analytical-joy docs: ${docs.length} mode=${dryRun ? 'dry-run' : 'write'}`);
let published = 0, skipped = 0;
for (const d of docs) {
  const gate = [];
  if (!String(d.explanationBn || d.explanation || '').trim()) gate.push('missing explanation');
  if (!d.topicCanonical) gate.push('missing topic');
  if (!(d.options?.length === 4) || !Number.isInteger(d.answerIndex)) gate.push('invalid options/answer');
  if (gate.length) { console.log(`  FLAG ${d.sourceId}: ${gate.join('; ')} — NOT publishing`); skipped++; continue; }
  if (d.reviewStatus === 'published') { console.log(`  already published ${d.sourceId}`); continue; }
  if (!dryRun) await QB.updateOne({ _id: d._id }, { $set: { reviewStatus: 'published', updatedAt: new Date() } });
  console.log(`  ${dryRun ? 'WOULD PUBLISH' : 'PUBLISHED'} ${d.sourceId} topic=${d.topicCanonical}`);
  published++;
}
console.log(`Done: published=${published} flagged/skipped=${skipped}`);
await client.close();
process.exit(skipped ? 1 : 0);
