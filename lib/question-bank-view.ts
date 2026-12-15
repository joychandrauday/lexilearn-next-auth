import { getSubjectLabelBn, getTopicLabelBn } from './question-bank-taxonomy';

/** Attach Bangla display labels (never show raw English topics to users). */
export function withQuestionLabels<T extends Record<string, any>>(q: T) {
  return {
    ...q,
    topicLabelBn: getTopicLabelBn(q.topicCanonical || q.topic),
    subjectLabelBn: getSubjectLabelBn(q.subjectCanonical),
  };
}

/** Practice mode must never leak the answer to the client. */
export function toPracticeQuestion<T extends Record<string, any>>(q: T) {
  const { correctAnswer, answerIndex, explanation, mnemonic, ...safe } = q as any;
  return safe;
}
