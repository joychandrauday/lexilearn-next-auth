import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IEditorialQuizQuestion {
  id: string;
  question: string;
  options: string[]; // 4 options
  correctIndex: number; // 0..3
  explanation: string;
  sourceStat?: string;
}

export interface IEditorialQuiz extends Document {
  date: string; // YYYY-MM-DD (Asia/Dhaka)
  title: string;
  sourceTitle: string;
  sourceName: string;
  sourceUrl: string;
  unlockAt: Date;
  questions: IEditorialQuizQuestion[]; // exact length 5
  status: 'draft' | 'published';
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const EditorialQuizQuestionSchema = new Schema<IEditorialQuizQuestion>(
  {
    id: { type: String, required: true },
    question: { type: String, required: true, trim: true },
    options: { type: [String], required: true },
    correctIndex: { type: Number, required: true, min: 0, max: 3 },
    explanation: { type: String, required: true, trim: true },
    sourceStat: { type: String, default: '' },
  },
  { _id: false }
);

const EditorialQuizSchema = new Schema<IEditorialQuiz>(
  {
    date: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    title: { type: String, required: true, trim: true },
    sourceTitle: { type: String, default: '', trim: true },
    sourceName: { type: String, default: '', trim: true },
    sourceUrl: { type: String, default: '', trim: true },
    unlockAt: { type: Date, required: true, index: true },
    questions: { type: [EditorialQuizQuestionSchema], required: true },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    createdBy: { type: String, default: '' },
  },
  { timestamps: true }
);

const EditorialQuiz: Model<IEditorialQuiz> =
  mongoose.models.EditorialQuiz ||
  mongoose.model<IEditorialQuiz>('EditorialQuiz', EditorialQuizSchema);

export default EditorialQuiz;
