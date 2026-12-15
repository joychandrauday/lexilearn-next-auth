import mongoose, { Schema, Document, Model } from 'mongoose';

/**
 * One shared "আজকের ১০" set per Dhaka calendar date.
 * Materialised on first request so every visitor gets the same 10 questions.
 */
export interface IDailyChallenge extends Document {
  /** YYYY-MM-DD in Asia/Dhaka. */
  date: string;
  /** QuestionBankItem sourceIds, display order. */
  questionIds: string[];
  theme: string;
  generatedAt: Date;
}

const DailyChallengeSchema = new Schema<IDailyChallenge>(
  {
    date: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    questionIds: [{ type: String }],
    theme: { type: String, default: 'BCS + ব্যাংক মিশ্র সেট' },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const DailyChallenge: Model<IDailyChallenge> =
  mongoose.models.DailyChallenge ||
  mongoose.model<IDailyChallenge>('DailyChallenge', DailyChallengeSchema);

export default DailyChallenge;
