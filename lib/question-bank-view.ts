import { getSubjectLabelBn, getTopicLabelBn } from './question-bank-taxonomy';

/** Attach Bangla display labels (never show raw English topics to users). */
export function withQuestionLabels<T extends Record<string, any>>(q: T) {
  const out: any = { ...q };

  // Repeat count and the source list must come from the SAME data:
  // examTags only ever contain cross-checked occurrences, so for grouped
  // questions the displayed count is the number of listed sources.
  if (out.repeatGroupId) {
    const tagCount = Array.isArray(out.examTags) ? out.examTags.length : 0;
    if (tagCount > 0) {
      out.repeatCount = tagCount;
      out.repeatLevel = tagCount >= 5 ? 'super_high' : tagCount >= 3 ? 'frequent' : 'standard';
    }
  }

  out.topicLabelBn = getTopicLabelBn(out.topicCanonical || out.topic);
  out.subjectLabelBn = getSubjectLabelBn(out.subjectCanonical);
  return out;
}

/** Practice mode must never leak the answer to the client. */
export function toPracticeQuestion<T extends Record<string, any>>(q: T) {
  const { correctAnswer, answerIndex, explanation, mnemonic, ...safe } = q as any;
  return safe;
}
