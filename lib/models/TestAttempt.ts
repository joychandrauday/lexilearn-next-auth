import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ITestAttemptAnswer {
  sourceId: string;
  selectedIndex: number; // -1 = blank
}

export interface ITestAttemptSectionStat {
  subjectKey: string;
  labelBn: string;
  correct: number;
  wrong: number;
  blank: number;
  netScore: number;
}

export interface ITestAttempt extends Document {
  userEmail?: string | null;
  guestId?: string | null;
  /** Opt-in leaderboard display name (empty = not shown on leaderboards). */
  displayName?: string;
  setSlug: string;
  level?: string;
  answers: ITestAttemptAnswer[];
  correct: number;
  wrong: number;
  blank: number;
  netScore: number;
  /** -0.25 / -0.50 per wrong answer, recorded for transparency. */
  negativeMark: number;
  timeSeconds: number;
  overtimeSeconds: number;
  sectionStats: ITestAttemptSectionStat[];
  completedAt: Date;
}

const TestAttemptSchema = new Schema<ITestAttempt>(
  {
    userEmail: { type: String, default: null, index: true, lowercase: true, trim: true },
    guestId: { type: String, default: null, index: true },
    displayName: { type: String, default: '' },
    setSlug: { type: String, required: true, index: true },
    level: { type: String, default: '' },
    answers: [
      {
        sourceId: { type: String, required: true },
        selectedIndex: { type: Number, required: true, default: -1 },
        _id: false,
      },
    ],
    correct: { type: Number, default: 0 },
    wrong: { type: Number, default: 0 },
    blank: { type: Number, default: 0 },
    netScore: { type: Number, default: 0 },
    negativeMark: { type: Number, default: 0 },
    timeSeconds: { type: Number, default: 0 },
    overtimeSeconds: { type: Number, default: 0 },
    sectionStats: [
      {
        subjectKey: { type: String },
        labelBn: { type: String },
        correct: { type: Number, default: 0 },
        wrong: { type: Number, default: 0 },
        blank: { type: Number, default: 0 },
        netScore: { type: Number, default: 0 },
        _id: false,
      },
    ],
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

TestAttemptSchema.index({ userEmail: 1, completedAt: -1 });
TestAttemptSchema.index({ guestId: 1, completedAt: -1 });

const TestAttempt: Model<ITestAttempt> =
  mongoose.models.TestAttempt ||
  mongoose.model<ITestAttempt>('TestAttempt', TestAttemptSchema);

export default TestAttempt;
