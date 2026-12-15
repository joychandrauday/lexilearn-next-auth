import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IMistakeVault extends Document {
  userEmail: string;
  itemType: 'word' | 'baghdhara' | 'mcq';
  wordOrTitle: string;
  correctMeaning: string;
  userFailedAnswer?: string;
  exam?: string;
  /** Link back to QuestionBankItem.sourceId when the mistake came from the bank. */
  questionSourceId?: string;
  subject?: string;
  topic?: string;
  /** SM-2 schedule (see lib/sm2.ts). Missing on legacy rows = due now. */
  sm2?: {
    ease: number;
    interval: number;
    repetitions: number;
    dueDate: Date;
  };
  failureCount: number;
  lastFailedAt: Date;
  isResolved: boolean;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const mistakeVaultSchema = new Schema<IMistakeVault>(
  {
    userEmail: { type: String, required: true, index: true },
    itemType: {
      type: String,
      enum: ['word', 'baghdhara', 'mcq'],
      default: 'word',
    },
    wordOrTitle: { type: String, required: true, trim: true },
    correctMeaning: { type: String, required: true, trim: true },
    userFailedAnswer: { type: String, default: '' },
    exam: { type: String, default: 'bcs' },
    questionSourceId: { type: String, default: '', index: true },
    subject: { type: String, default: '' },
    topic: { type: String, default: '' },
    sm2: {
      ease: { type: Number, default: 2.5 },
      interval: { type: Number, default: 0 },
      repetitions: { type: Number, default: 0 },
      dueDate: { type: Date, default: null },
    },
    failureCount: { type: Number, default: 1 },
    lastFailedAt: { type: Date, default: Date.now },
    isResolved: { type: Boolean, default: false, index: true },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

mistakeVaultSchema.index({ userEmail: 1, isResolved: 1, lastFailedAt: -1 });
mistakeVaultSchema.index({ userEmail: 1, isResolved: 1, 'sm2.dueDate': 1 });

const MistakeVault: Model<IMistakeVault> =
  mongoose.models.MistakeVault ||
  mongoose.model<IMistakeVault>('MistakeVault', mistakeVaultSchema);

export default MistakeVault;
