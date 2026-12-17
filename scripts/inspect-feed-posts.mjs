import mongoose from 'mongoose';
import fs from 'fs';

// Read-only: prints the shape of the first three feed posts as the API ranks
// them, so empty rendered blocks can be traced to a field.
const envPath = '/tmp/opencode/prod.env';
let mongoUri = process.env.MONGODB_URI;
for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
  if (line.startsWith('MONGODB_URI=')) {
    mongoUri = line.substring(line.indexOf('=') + 1).trim().replace(/^['"]|['"]$/g, '');
    break;
  }
}

await mongoose.connect(mongoUri);
const posts = mongoose.connection.collection('feedposts');

const docs = await posts
  .find({ status: { $in: ['approved'] } })
  .sort({ isPinned: -1, createdAt: -1 })
  .limit(3)
  .toArray();

for (const d of docs) {
  console.log('---');
  console.log(
    JSON.stringify(
      {
        title: d.title,
        type: d.type,
        content: d.content,
        vocabData: d.vocabData,
        mcqData: d.mcqData
          ? {
              question: d.mcqData.question,
              options: d.mcqData.options,
              correctAnswer: d.mcqData.correctAnswer,
              explanation: d.mcqData.explanation,
              userVotes: d.mcqData.userVotes,
            }
          : undefined,
        progressData: d.progressData,
        author: d.author,
        likes: d.likes,
        bookmarks: d.bookmarks,
      },
      null,
      2
    )
  );
}

await mongoose.disconnect();
