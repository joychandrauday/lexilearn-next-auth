import mongoose, { Schema, Document, Model } from 'mongoose';

export type TestLevel = 'topic' | 'subject' | 'mock';

export interface ITestSet extends Document {
  slug: string;
  level: TestLevel;
  categorySlug: string;
  trackSlug?: string | null;
  subjectKey?: string | null;
  topicKey?: string | null;
  blueprintVersion?: number | null;
  /** QuestionBankItem.sourceId values, in set order. Deterministic per slug. */
  questionIds: string[];
  durationMinutes: number;
  negativeMark: number;
  seed: string;
  setNumber: number;
  titleBn: string;
}

const TestSetSchema = new Schema<ITestSet>(
  {
    slug: { type: String, required: true, unique: true, index: true },
    level: { type: String, enum: ['topic', 'subject', 'mock'], required: true, index: true },
    categorySlug: { type: String, required: true, index: true },
    trackSlug: { type: String, default: null },
    subjectKey: { type: String, default: null },
    topicKey: { type: String, default: null },
    blueprintVersion: { type: Number, default: null },
    questionIds: [{ type: String }],
    durationMinutes: { type: Number, required: true },
    negativeMark: { type: Number, default: 0 },
    seed: { type: String, required: true },
    setNumber: { type: Number, default: 1 },
    titleBn: { type: String, default: '' },
  },
  { timestamps: true }
);

TestSetSchema.index({ categorySlug: 1, level: 1, trackSlug: 1 });

const TestSet: Model<ITestSet> =
  mongoose.models.TestSet || mongoose.model<ITestSet>('TestSet', TestSetSchema);

export default TestSet;
