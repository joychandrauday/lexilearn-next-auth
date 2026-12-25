import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IChallengeOpponent {
  userEmail?: string | null;
  guestKey?: string | null;
  name: string;
  score: number;
  total: number;
  timeSeconds: number;
  streak: number;
  playedAt: Date;
}

export interface IStreakChallenge extends Document {
  token: string;
  date: string; // YYYY-MM-DD (Asia/Dhaka)
  creatorEmail?: string | null;
  creatorGuestKey?: string | null;
  creatorName: string;
  creatorScore: number;
  creatorTotal: number;
  creatorTimeSeconds: number;
  creatorStreak: number;
  acceptedBy: IChallengeOpponent[];
  createdAt: Date;
  updatedAt: Date;
}

const ChallengeOpponentSchema = new Schema<IChallengeOpponent>(
  {
    userEmail: { type: String, default: null, lowercase: true, trim: true },
    guestKey: { type: String, default: null },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    score: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 1 },
    timeSeconds: { type: Number, default: 0, min: 0 },
    streak: { type: Number, default: 0, min: 0 },
    playedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const StreakChallengeSchema = new Schema<IStreakChallenge>(
  {
    token: { type: String, required: true, unique: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    creatorEmail: { type: String, default: null, lowercase: true, trim: true, index: true },
    creatorGuestKey: { type: String, default: null },
    creatorName: { type: String, required: true, trim: true, maxlength: 40 },
    creatorScore: { type: Number, required: true, min: 0 },
    creatorTotal: { type: Number, required: true, min: 1 },
    creatorTimeSeconds: { type: Number, default: 0, min: 0 },
    creatorStreak: { type: Number, default: 0, min: 0 },
    acceptedBy: { type: [ChallengeOpponentSchema], default: [] },
  },
  { timestamps: true }
);

StreakChallengeSchema.index({ creatorEmail: 1, date: 1 });

const StreakChallenge: Model<IStreakChallenge> =
  mongoose.models.StreakChallenge ||
  mongoose.model<IStreakChallenge>('StreakChallenge', StreakChallengeSchema);

export default StreakChallenge;
