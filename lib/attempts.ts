import Attempt, { AttemptSource } from './models/Attempt';

export interface AttemptInput {
  email?: string | null;
  source: AttemptSource;
  questionSourceId?: string;
  subject?: string;
  topic?: string;
  isCorrect: boolean;
}

/** Record one answered question. No-op for guests. Never throws into the route. */
export async function recordAttempt(input: AttemptInput) {
  const email = (input.email || '').toLowerCase().trim();
  if (!email) return null;
  try {
    return await Attempt.create({
      userEmail: email,
      source: input.source,
      questionSourceId: input.questionSourceId || '',
      subject: input.subject || '',
      topic: input.topic || '',
      isCorrect: Boolean(input.isCorrect),
      answeredAt: new Date(),
    });
  } catch (err) {
    console.error('recordAttempt failed:', err);
    return null;
  }
}

/** Batch version (mock tests submit a whole paper at once). */
export async function recordAttempts(
  email: string | null | undefined,
  source: AttemptSource,
  items: Array<Omit<AttemptInput, 'email' | 'source'>>
) {
  const clean = (email || '').toLowerCase().trim();
  if (!clean || items.length === 0) return 0;
  try {
    const docs = items.map((i) => ({
      userEmail: clean,
      source,
      questionSourceId: i.questionSourceId || '',
      subject: i.subject || '',
      topic: i.topic || '',
      isCorrect: Boolean(i.isCorrect),
      answeredAt: new Date(),
    }));
    const res = await Attempt.insertMany(docs, { ordered: false });
    return res.length;
  } catch (err) {
    console.error('recordAttempts failed:', err);
    return 0;
  }
}
