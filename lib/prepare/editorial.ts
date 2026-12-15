/**
 * Editorial validation for the notes + practice-question pipeline (Phase 5).
 * Pure functions, shared by API routes and the verification script.
 *
 * Rules (Joy's authenticity rule):
 *  - A topic note can be published only with real note text.
 *  - A practice question needs a question, 4 options, a valid correct index,
 *    a Bangla explanation, a topic and a difficulty before it can go live.
 *  - Practice questions never carry an exam tag.
 */

export interface PracticeInput {
  question?: string;
  options?: string[];
  correctIndex?: number;
  explanationBn?: string;
  topicKey?: string;
  difficulty?: string;
}

const DIFFICULTIES = ['easy', 'medium', 'hard'];

export function validatePracticeInput(input: PracticeInput): string[] {
  const errors: string[] = [];
  if (!input.question?.trim()) errors.push('প্রশ্ন লেখো');
  const options = (input.options || []).map((o) => String(o || '').trim()).filter(Boolean);
  if (options.length !== 4) errors.push('ঠিক ৪টা অপশন দরকার');
  if (new Set(options).size !== options.length) errors.push('অপশনগুলো একে অপরের থেকে আলাদা হতে হবে');
  if (!Number.isInteger(input.correctIndex) || (input.correctIndex as number) < 0 || (input.correctIndex as number) > 3) {
    errors.push('সঠিক উত্তরের অপশন বাছাই করো');
  }
  if (!input.explanationBn?.trim()) errors.push('বাংলা ব্যাখ্যা বাধ্যতামূলক — ব্যাখ্যা ছাড়া প্রশ্ন প্রকাশ হবে না');
  if (!input.topicKey?.trim()) errors.push('টপিক বাছাই করো');
  if (input.difficulty && !DIFFICULTIES.includes(input.difficulty)) errors.push('কঠিনের মাত্রা ঠিক নয়');
  return errors;
}

export interface NoteInput {
  noteBn?: string;
  tricks?: string[];
  traps?: string[];
  status?: string;
}

/** Publishing requires actual note text; drafts may be empty works-in-progress. */
export function validateNoteForStatus(
  input: NoteInput,
  status: string,
  opts?: { lowConfidenceCount?: number; lowConfidenceReviewed?: boolean }
): string[] {
  const errors: string[] = [];
  if (status === 'published' && !input.noteBn?.trim()) {
    errors.push('নোটের লেখা ছাড়া প্রকাশ করা যাবে না — আগে নোট লিখো, তারপর প্রকাশ করো');
  }
  if (status === 'published' && (opts?.lowConfidenceCount ?? 0) > 0 && !opts?.lowConfidenceReviewed) {
    errors.push('এই টপিকে লো-কনফিডেন্স ট্যাগের প্রশ্ন আছে — আগে সেগুলো human-review করো, তারপর প্রকাশ করো');
  }
  if (!['draft', 'published'].includes(status)) errors.push('স্ট্যাটাস ঠিক নয়');
  return errors;
}

/** Publishing a practice question requires its explanation (checked again server-side). */
export function validatePracticeForPublish(item: { explanationBn?: string; explanation?: string }): string[] {
  const errors: string[] = [];
  if (!item.explanationBn?.trim() && !item.explanation?.trim()) {
    errors.push('ব্যাখ্যা ছাড়া এই প্রশ্ন প্রকাশ করা যাবে না');
  }
  return errors;
}

/** Pure predicate for editorial access (session required; allowlist when configured). */
export function canEditEmail(
  email: string | null | undefined,
  allowlistConfigured: boolean,
  isAllowed: boolean
): boolean {
  if (!email) return false;
  if (!allowlistConfigured) return true;
  return isAllowed;
}

/**
 * Topic-test mix (Phase 5): practice questions may make up at most 30% of a
 * topic test, and never more than the published practice pool for that topic.
 */
export function practiceCountForTopicTest(totalRequested: number, practiceAvailable: number): number {
  if (totalRequested <= 0 || practiceAvailable <= 0) return 0;
  return Math.min(practiceAvailable, Math.round(totalRequested * 0.3));
}
