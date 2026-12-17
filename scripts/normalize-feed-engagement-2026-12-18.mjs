import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { assertProdAccess } from './lib/prod-guard.mjs';

// One-off normalization after the feed audit (18 Dec 2026).
// Every feed post had like/bookmark counters with an empty likedBy/
// bookmarkedBy list - i.e. all counts were fabricated by the old seeder.
// This rewrites each counter to the real number of recorded users and
// retires the LexiLearn bot email. Safe to re-run.

const envPath = process.env.PROD_ENV_FILE || '/tmp/opencode/prod.env';
let mongoUri = process.env.MONGODB_URI;

if (!mongoUri && fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    if (line.startsWith('MONGODB_URI=')) {
      mongoUri = line
        .substring(line.indexOf('=') + 1)
        .trim()
        .replace(/^['"]|['"]$/g, '');
      break;
    }
  }
}

if (!mongoUri) {
  console.error('MONGODB_URI not found.');
  process.exit(1);
}

async function main() {
  const access = assertProdAccess({
    scriptName: 'normalize-feed-engagement',
    mongoUri,
    collections: ['feedposts'],
  });
  console.log(access.isProd ? `Production access confirmed (backup: ${access.backup})` : `Dev database: ${access.db}`);

  await mongoose.connect(mongoUri);
  const posts = mongoose.connection.collection('feedposts');

  const docs = await posts.find({}).project({ likes: 1, likedBy: 1, bookmarks: 1, bookmarkedBy: 1 }).toArray();
  let changed = 0;

  for (const doc of docs) {
    const realLikes = Array.isArray(doc.likedBy) ? doc.likedBy.length : 0;
    const realBookmarks = Array.isArray(doc.bookmarkedBy) ? doc.bookmarkedBy.length : 0;
    if (doc.likes !== realLikes || doc.bookmarks !== realBookmarks) {
      await posts.updateOne(
        { _id: doc._id },
        { $set: { likes: realLikes, bookmarks: realBookmarks } }
      );
      changed++;
    }
  }

  const renamed = await posts.updateMany(
    { 'author.email': 'lexibot@lexilearn.com' },
    { $set: { 'author.email': 'mentor@growwithowl.com' } }
  );

  // Retire the LexiLearn domain on all remaining author emails.
  let domainFixed = 0;
  const legacyAuthors = await posts
    .find({ 'author.email': { $regex: '@lexilearn\\.com$' } })
    .project({ 'author.email': 1 })
    .toArray();
  for (const doc of legacyAuthors) {
    const nextEmail = String(doc.author.email).replace(/@lexilearn\.com$/i, '@growwithowl.com');
    await posts.updateOne({ _id: doc._id }, { $set: { 'author.email': nextEmail } });
    domainFixed++;
  }

  console.log(`Normalized engagement on ${changed} posts.`);
  console.log(`Renamed bot author email on ${renamed.modifiedCount} posts.`);
  console.log(`Migrated LexiLearn author domains on ${domainFixed} posts.`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
