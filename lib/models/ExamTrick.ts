import mongoose, { Schema, Document, Model } from 'mongoose';

export type ExamTrickSubject = 'math' | 'english' | 'bangla' | 'gk' | 'banking';
export type ExamTrickStatus = 'draft' | 'published' | 'archived';

export interface IExamTrickTag {
  exam: string;
  year?: string;
  source?: string;
}

export interface IExamTrickExample {
  question: string;
  solution: string;
}

export interface IExamTrick extends Document {
  id: string;
  titleBn: string;
  titleEn: string;
  subject: ExamTrickSubject;
  examTags: IExamTrickTag[];
  practice: boolean;
  latex: string;
  plain: string;
  whenToUse: string;
  example: IExamTrickExample;
  trap: string;
  hookQuestion?: string;
  options?: string[];
  correctIndex?: number;
  whyLine?: string;
  trapLine?: string;
  repeatVerified?: boolean;
  redirectUrl: string;
  status: ExamTrickStatus;
  publishDate: string; // YYYY-MM-DD (Asia/Dhaka)
  source: string;
  normalizedKey: string;
  createdAt: Date;
  updatedAt: Date;
}

const ExamTrickTagSchema = new Schema<IExamTrickTag>(
  {
    exam: { type: String, required: true, trim: true },
    year: { type: String, trim: true },
    source: { type: String, trim: true },
  },
  { _id: false }
);

const ExamTrickExampleSchema = new Schema<IExamTrickExample>(
  {
    question: { type: String, required: true, trim: true },
    solution: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const ExamTrickSchema = new Schema<IExamTrick>(
  {
    id: { type: String, required: true, unique: true, trim: true, index: true },
    titleBn: { type: String, required: true, trim: true },
    titleEn: { type: String, required: true, trim: true },
    subject: {
      type: String,
      enum: ['math', 'english', 'bangla', 'gk', 'banking'],
      required: true,
      index: true,
    },
    examTags: { type: [ExamTrickTagSchema], default: [] },
    practice: { type: Boolean, default: true },
    latex: { type: String, required: true, trim: true },
    plain: { type: String, required: true, trim: true },
    whenToUse: { type: String, required: true, trim: true },
    example: { type: ExamTrickExampleSchema, required: true },
    trap: { type: String, required: true, trim: true },
    hookQuestion: { type: String, trim: true },
    options: { type: [String], default: undefined },
    correctIndex: { type: Number, min: 0, max: 3 },
    whyLine: { type: String, trim: true },
    trapLine: { type: String, trim: true },
    repeatVerified: { type: Boolean, default: false },
    redirectUrl: { type: String, default: '/prepare', trim: true },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'published',
      index: true,
    },
    publishDate: { type: String, required: true, index: true },
    source: { type: String, default: 'OwlPrep Editorial', trim: true },
    normalizedKey: { type: String, required: true, unique: true, index: true },
  },
  { timestamps: true }
);

ExamTrickSchema.index({ status: 1, publishDate: 1, subject: 1 });

const ExamTrick: Model<IExamTrick> =
  mongoose.models.ExamTrick || mongoose.model<IExamTrick>('ExamTrick', ExamTrickSchema);

export default ExamTrick;
