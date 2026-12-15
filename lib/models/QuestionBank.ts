import mongoose, { Schema, Document, Model } from 'mongoose';

export type QuestionSubject =
  | 'english'
  | 'bangla'
  | 'bangladesh'
  | 'international'
  | 'math'
  | 'science_it'
  | 'general'
  | 'banking';

/** Raw bank category. `psc-noncadre` is shown as `psc` in display only. */
export type QuestionCategory = 'bcs' | 'primary' | 'ntrca' | 'psc-noncadre' | 'bank';

/** Joy's PY rule: only cross-checked items may show an exam + year tag. */
export type VerifiedLevel = 'cross-checked' | 'single-source' | 'unverified';

export interface IQuestionBankItem extends Document {
  // --- Imported bank identity ---
  sourceId: string; // stable JSONL id, e.g. bcs-36-2016-q018 (unique)
  category: QuestionCategory | null;
  exam: string; // "36th BCS Preliminary"
  year: number | null;
  verified: VerifiedLevel;
  answerIndex: number; // -1 = cancelled / no valid answer
  sourceName: string;
  sourceUrl: string;
  isPublished: boolean; // false for single-source, unverified, cancelled
  cancelled: boolean; // answerIndex === -1
  stale: boolean; // no longer present in the latest import

  // --- Repeats ---
  repeatGroupId: string | null;
  repeatKind: 'exact' | 'variant' | null;

  // --- Taxonomy (canonical from the bank's topic map) ---
  subjectCanonical: string;
  subjectLabelBn: string;
  subjectRaw: string;
  topicCanonical: string;
  topicLabelBn: string;
  topicRaw: string;
  /** Taxonomy tag confidence from the bank topic map: high | medium | low. */
  confidence?: string;
  /** When a human verified a low-confidence tag in the editorial queue. */
  confidenceReviewedAt?: Date | null;
  confidenceReviewedBy?: string;

  // --- Practice questions (Phase 5 editorial queue) ---
  /** True for newly authored practice questions; they never carry an exam tag. */
  isPractice: boolean;
  /** Bangla explanation (backfilled over time); falls back to `explanation`. */
  explanationBn: string;
  /** Editorial review gate for practice questions. PY items are 'published'. */
  reviewStatus: 'draft' | 'reviewed' | 'published';

  // --- Today / date events (PR-2 links sourceIds here) ---
  dateEventIds: string[];

  // --- Existing content fields (kept for compatibility) ---
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  subject: QuestionSubject;
  topic: string;
  examTags: string[];
  repeatCount: number;
  repeatLevel: 'super_high' | 'frequent' | 'standard';
  difficulty: 'easy' | 'medium' | 'hard';
  solvedCount: number;
  correctCount: number;
  mnemonic?: string;
  createdAt: Date;
  updatedAt: Date;
}

const QuestionBankItemSchema = new Schema<IQuestionBankItem>(
  {
    sourceId: { type: String },
    category: {
      type: String,
      enum: ['bcs', 'primary', 'ntrca', 'psc-noncadre', 'bank', null],
      default: null,
    },
    exam: { type: String, default: '' },
    year: { type: Number, default: null },
    verified: {
      type: String,
      enum: ['cross-checked', 'single-source', 'unverified'],
      default: 'unverified',
    },
    answerIndex: { type: Number, default: -1 },
    sourceName: { type: String, default: '' },
    sourceUrl: { type: String, default: '' },
    isPublished: { type: Boolean, default: false },
    cancelled: { type: Boolean, default: false },
    stale: { type: Boolean, default: false },

    repeatGroupId: { type: String, default: null },
    repeatKind: { type: String, enum: ['exact', 'variant', null], default: null },

    subjectCanonical: { type: String, default: '' },
    subjectLabelBn: { type: String, default: '' },
    subjectRaw: { type: String, default: '' },
    topicCanonical: { type: String, default: '' },
    topicLabelBn: { type: String, default: '' },
    topicRaw: { type: String, default: '' },
    confidence: { type: String, default: '', index: true },
    confidenceReviewedAt: { type: Date, default: null },
    confidenceReviewedBy: { type: String, default: '' },

    isPractice: { type: Boolean, default: false, index: true },
    explanationBn: { type: String, default: '' },
    reviewStatus: {
      type: String,
      enum: ['draft', 'reviewed', 'published'],
      default: 'published',
      index: true,
    },

    dateEventIds: [{ type: String }],

    question: { type: String, required: true, index: true },
    options: [{ type: String, required: true }],
    correctAnswer: { type: String, default: '' },
    explanation: { type: String, default: '' },
    subject: {
      type: String,
      enum: [
        'english',
        'bangla',
        'bangladesh',
        'international',
        'math',
        'science_it',
        'general',
        'banking',
      ],
      required: true,
      index: true,
    },
    topic: { type: String, required: true, index: true },
    examTags: [{ type: String, index: true }],
    repeatCount: { type: Number, default: 1, index: true },
    repeatLevel: {
      type: String,
      enum: ['super_high', 'frequent', 'standard'],
      default: 'standard',
      index: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
      index: true,
    },
    solvedCount: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    mnemonic: { type: String, default: '' },
  },
  { timestamps: true }
);

// Legacy indexes
QuestionBankItemSchema.index({ subject: 1, repeatCount: -1 });
QuestionBankItemSchema.index({ topic: 1, repeatCount: -1 });

// Imported-bank indexes (§4.0)
QuestionBankItemSchema.index({ sourceId: 1 }, { unique: true, sparse: true });
QuestionBankItemSchema.index({ isPublished: 1, category: 1, subject: 1, topic: 1 });
QuestionBankItemSchema.index({ isPublished: 1, exam: 1, year: 1 });
QuestionBankItemSchema.index({ repeatGroupId: 1 });
QuestionBankItemSchema.index({ isPublished: 1, verified: 1 });
QuestionBankItemSchema.index({ question: 'text', topic: 'text', exam: 'text' });

// Exact indexes required by the bank handover instructions
QuestionBankItemSchema.index({ category: 1, subject: 1, topic: 1 });
QuestionBankItemSchema.index({ exam: 1, year: 1 });
QuestionBankItemSchema.index({ verified: 1 });

const QuestionBankItem: Model<IQuestionBankItem> =
  mongoose.models.QuestionBankItem ||
  mongoose.model<IQuestionBankItem>('QuestionBankItem', QuestionBankItemSchema);

export default QuestionBankItem;
