import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IChallengeAnswer {
  sourceId: string;
  selectedIndex: number;
  isCorrect: boolean;
}

/** A user's single attempt at a date's Daily 10 (one per user per day). */
export interface IChallengeAttempt extends Document {
  userEmail: string;
  date: string;
  answers: IChallengeAnswer[];
  score: number;
  total: number;
  timeSeconds: number;
  /** Opt-in display name for the leaderboard; empty = masked email. */
  displayName?: string;
  completedAt: Date;
}

const ChallengeAnswerSchema = new Schema<IChallengeAnswer>(
  {
    sourceId: { type: String, required: true },
    selectedIndex: { type: Number, required: true },
    isCorrect: { type: Boolean, required: true },
  },
  { _id: false }
);

const ChallengeAttemptSchema = new Schema<IChallengeAttempt>(
  {
    userEmail: { type: String, required: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    answers: [ChallengeAnswerSchema],
    score: { type: Number, default: 0 },
    total: { type: Number, default: 10 },
    timeSeconds: { type: Number, default: 0 },
    displayName: { type: String, default: '' },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

ChallengeAttemptSchema.index({ userEmail: 1, date: 1 }, { unique: true });
ChallengeAttemptSchema.index({ date: 1, score: -1, timeSeconds: 1 });

const ChallengeAttempt: Model<IChallengeAttempt> =
  mongoose.models.ChallengeAttempt ||
  mongoose.model<IChallengeAttempt>('ChallengeAttempt', ChallengeAttemptSchema);

export default ChallengeAttempt;
