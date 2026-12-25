import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IRubricItem {
  id: string;
  labelBn: string;
  maxScore: number;
}

export interface IWeeklyWrittenPrompt extends Document {
  weekKey: string; // Saturday YYYY-MM-DD (Asia/Dhaka)
  title: string;
  promptBn: string;
  examTrack: string;
  durationMinutes: number;
  wordTarget: number;
  modelAnswer: string;
  rubricItems: IRubricItem[];
  status: 'draft' | 'published';
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export const DEFAULT_WEEKLY_RUBRIC: IRubricItem[] = [
  { id: 'intro', labelBn: 'স্পষ্ট ভূমিকা ও মূল বিষয় উপস্থাপন', maxScore: 4 },
  { id: 'data', labelBn: 'প্রাসঙ্গিক তথ্য, উপাত্ত বা উদাহরণ ব্যবহার', maxScore: 6 },
  { id: 'analysis', labelBn: 'যুক্তিনির্ভর বিশ্লেষণ ও ধারাবাহিকতা', maxScore: 6 },
  { id: 'solution', labelBn: 'বাস্তবসম্মত সুপারিশ ও উপসংহার', maxScore: 4 },
  { id: 'language', labelBn: 'শুদ্ধ বানান, বাক্যগঠন ও শব্দচয়ন', maxScore: 5 },
];

const RubricItemSchema = new Schema<IRubricItem>(
  {
    id: { type: String, required: true },
    labelBn: { type: String, required: true },
    maxScore: { type: Number, required: true, min: 1, max: 20 },
  },
  { _id: false }
);

const WeeklyWrittenPromptSchema = new Schema<IWeeklyWrittenPrompt>(
  {
    weekKey: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    title: { type: String, required: true, trim: true },
    promptBn: { type: String, required: true, trim: true },
    examTrack: { type: String, default: 'bb-ad', trim: true },
    durationMinutes: { type: Number, default: 30, min: 5, max: 120 },
    wordTarget: { type: Number, default: 200, min: 50, max: 2000 },
    modelAnswer: { type: String, required: true },
    rubricItems: { type: [RubricItemSchema], default: DEFAULT_WEEKLY_RUBRIC },
    status: { type: String, enum: ['draft', 'published'], default: 'draft', index: true },
    createdBy: { type: String, default: '' },
  },
  { timestamps: true }
);

const WeeklyWrittenPrompt: Model<IWeeklyWrittenPrompt> =
  mongoose.models.WeeklyWrittenPrompt ||
  mongoose.model<IWeeklyWrittenPrompt>('WeeklyWrittenPrompt', WeeklyWrittenPromptSchema);

export default WeeklyWrittenPrompt;
