import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IEditorialQuizAttempt extends Document {
  date: string;
  userEmail?: string | null;
  deviceToken: string;
  answers: number[]; // length 5 (-1 for unanswered)
  submittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const EditorialQuizAttemptSchema = new Schema<IEditorialQuizAttempt>(
  {
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    userEmail: { type: String, default: null, lowercase: true, trim: true },
    deviceToken: { type: String, required: true, trim: true },
    answers: { type: [Number], required: true },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

EditorialQuizAttemptSchema.index(
  { date: 1, userEmail: 1 },
  {
    unique: true,
    partialFilterExpression: { userEmail: { $type: 'string', $gt: '' } },
  }
);
EditorialQuizAttemptSchema.index(
  { date: 1, deviceToken: 1 },
  {
    unique: true,
    partialFilterExpression: { deviceToken: { $type: 'string', $gt: '' } },
  }
);

const EditorialQuizAttempt: Model<IEditorialQuizAttempt> =
  mongoose.models.EditorialQuizAttempt ||
  mongoose.model<IEditorialQuizAttempt>('EditorialQuizAttempt', EditorialQuizAttemptSchema);

export default EditorialQuizAttempt;
