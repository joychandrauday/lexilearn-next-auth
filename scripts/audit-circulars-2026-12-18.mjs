import mongoose from 'mongoose';
import fs from 'fs';

// Read-only audit of the Bangladesh Bank circular records.
const envPath = '/tmp/opencode/prod.env';
let mongoUri = process.env.MONGODB_URI;
for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
  if (line.startsWith('MONGODB_URI=')) {
    mongoUri = line.substring(line.indexOf('=') + 1).trim().replace(/^['"]|['"]$/g, '');
    break;
  }
}

await mongoose.connect(mongoUri);
const circulars = mongoose.connection.collection('circulars');

const docs = await circulars
  .find({
    $or: [
      { organisation: { $regex: 'বাংলাদেশ ব্যাংক' } },
      { titleBn: { $regex: '৯০/২০২৬|৯৭/২০২৬' } },
    ],
  })
  .toArray();

console.log(`Database: ${mongoose.connection.db.databaseName}`);
console.log(`Matching BB records: ${docs.length}`);
for (const d of docs) {
  console.log('---');
  console.log(
    JSON.stringify(
      {
        _id: String(d._id),
        titleBn: d.titleBn,
        organisation: d.organisation,
        category: d.category,
        posts: d.posts,
        deadline: d.deadline,
        examDate: d.examDate,
        sourceUrl: d.sourceUrl,
        sourceName: d.sourceName,
        lastCheckedAt: d.lastCheckedAt,
        status: d.status,
        noteBn: d.noteBn,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      },
      null,
      2
    )
  );
}

const total = await circulars.countDocuments();
console.log('---');
console.log(`Total circulars in collection: ${total}`);
await mongoose.disconnect();
