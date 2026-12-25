import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IUserVocabCard extends Document {
  userEmail: string;
  wordId: string;
  word: string;
  sm2: {
    ease: number;
    interval: number;
    repetitions: number;
    dueDate: Date;
  };
  knownCount: number;
  unknownCount: number;
  lastReviewedDate: string; // YYYY-MM-DD (Asia/Dhaka)
  createdAt: Date;
  updatedAt: Date;
}

const UserVocabCardSchema = new Schema<IUserVocabCard>(
  {
    userEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    wordId: { type: String, required: true, trim: true },
    word: { type: String, required: true, trim: true, lowercase: true },
    sm2: {
      ease: { type: Number, default: 2.5 },
      interval: { type: Number, default: 0 },
      repetitions: { type: Number, default: 0 },
      dueDate: { type: Date, default: Date.now },
    },
    knownCount: { type: Number, default: 0 },
    unknownCount: { type: Number, default: 0 },
    lastReviewedDate: { type: String, default: '' },
  },
  { timestamps: true }
);

UserVocabCardSchema.index({ userEmail: 1, wordId: 1 }, { unique: true });
UserVocabCardSchema.index({ userEmail: 1, 'sm2.dueDate': 1 });

const UserVocabCard: Model<IUserVocabCard> =
  mongoose.models.UserVocabCard ||
  mongoose.model<IUserVocabCard>('UserVocabCard', UserVocabCardSchema);

export default UserVocabCard;
