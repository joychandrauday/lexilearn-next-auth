import mongoose, { Schema, Document, Model } from 'mongoose';

export type AttemptSource =
  | 'today'
  | 'daily10'
  | 'diagnostic'
  | 'quiz'
  | 'mock'
  | 'live'
  | 'mistake-review'
  | 'pack'
  | 'question-bank'
  | 'capsule'
  | 'battle'
  | 'prepare-test';

/**
 * One row per answered question, from every surface.
 * This is the single source for weakness diagnosis and per-topic accuracy.
 */
export interface IAttempt extends Document {
  userEmail: string;
  source: AttemptSource;
  questionSourceId?: string;
  subject?: string;
  topic?: string;
  isCorrect: boolean;
  answeredAt: Date;
}

const AttemptSchema = new Schema<IAttempt>(
  {
    userEmail: { type: String, required: true, index: true, lowercase: true, trim: true },
    source: {
      type: String,
      enum: [
        'today',
        'daily10',
        'diagnostic',
        'quiz',
        'mock',
        'live',
        'mistake-review',
        'pack',
        'question-bank',
        'capsule',
        'battle',
        'prepare-test',
      ],
      required: true,
    },
    questionSourceId: { type: String, default: '', index: true },
    subject: { type: String, default: '' },
    topic: { type: String, default: '' },
    isCorrect: { type: Boolean, required: true },
    answeredAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

AttemptSchema.index({ userEmail: 1, answeredAt: -1 });
AttemptSchema.index({ userEmail: 1, topic: 1 });
AttemptSchema.index({ userEmail: 1, source: 1, answeredAt: -1 });

const Attempt: Model<IAttempt> =
  mongoose.models.Attempt || mongoose.model<IAttempt>('Attempt', AttemptSchema);

export default Attempt;
