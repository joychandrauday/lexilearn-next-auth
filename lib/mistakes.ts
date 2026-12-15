import MistakeVault from './models/MistakeVault';
import { nextSm2 } from './mistake-sm2';

export interface AddMistakeInput {
  email?: string | null;
  question: string;
  correctMeaning: string;
  userFailedAnswer?: string;
  exam?: string;
  itemType?: 'word' | 'baghdhara' | 'mcq';
  questionSourceId?: string;
  subject?: string;
  topic?: string;
}

/**
 * Upsert a mistake and (re)schedule it with SM-2 ("again" = due tomorrow).
 * Used by every surface that auto-captures wrong answers.
 */
export async function addMistakeToVault(input: AddMistakeInput) {
  const email = (input.email || '').toLowerCase().trim();
  if (!email || !input.question) return null;

  const existing = await MistakeVault.findOne({
    userEmail: email,
    wordOrTitle: input.question,
  });

  if (existing) {
    existing.failureCount += 1;
    existing.lastFailedAt = new Date();
    existing.isResolved = false;
    if (input.userFailedAnswer) existing.userFailedAnswer = input.userFailedAnswer;
    if (!existing.questionSourceId && input.questionSourceId)
      existing.questionSourceId = input.questionSourceId;
    if (!existing.subject && input.subject) existing.subject = input.subject;
    if (!existing.topic && input.topic) existing.topic = input.topic;
    (existing as any).sm2 = nextSm2((existing as any).sm2, 'again');
    await existing.save();
    return existing;
  }

  return MistakeVault.create({
    userEmail: email,
    itemType: input.itemType || 'mcq',
    wordOrTitle: input.question,
    correctMeaning: input.correctMeaning,
    userFailedAnswer: input.userFailedAnswer || '',
    exam: input.exam || 'bcs',
    questionSourceId: input.questionSourceId || '',
    subject: input.subject || '',
    topic: input.topic || '',
    sm2: nextSm2(undefined, 'again'),
    failureCount: 1,
    isResolved: false,
  });
}
