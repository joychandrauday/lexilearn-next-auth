import mongoose, { Schema, Document, Model } from 'mongoose';

export type CircularCategory = 'bcs' | 'bank' | 'primary' | 'ntrca' | 'other';
export type CircularStatus = 'open' | 'closed' | 'result' | 'exam' | 'admit';

/**
 * Recruitment circular / deadline tracker.
 *
 * Trust rules (Joy's authenticity rule):
 *  - sourceUrl and lastCheckedAt are required - a date without a source is
 *    never published.
 *  - deadlines are never invented; past deadlines are moved to `closed`.
 */
export interface ICircular extends Document {
  titleBn: string;
  organisation: string;
  org?: string;
  noticeNo?: string;
  post?: string;
  vacancies?: number | null;
  applyStart?: Date | null;
  applyEnd?: Date | null;
  category: CircularCategory;
  posts?: string;
  deadline?: Date | null;
  examDate?: Date | null;
  sourceUrl: string;
  sourceName: string;
  /** When a human last verified the dates against the source. */
  lastCheckedAt: Date;
  status: CircularStatus;
  noteBn?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const CircularSchema = new Schema<ICircular>(
  {
    titleBn: { type: String, required: true, trim: true },
    organisation: { type: String, required: true, trim: true },
    org: { type: String, trim: true, index: true },
    noticeNo: { type: String, trim: true, index: true },
    post: { type: String, trim: true, default: '' },
    vacancies: { type: Number, default: null },
    applyStart: { type: Date, default: null },
    applyEnd: { type: Date, default: null },
    category: {
      type: String,
      enum: ['bcs', 'bank', 'primary', 'ntrca', 'other'],
      default: 'other',
      index: true,
    },
    posts: { type: String, default: '' },
    deadline: { type: Date, default: null, index: true },
    examDate: { type: Date, default: null, index: true },
    sourceUrl: { type: String, required: true, trim: true },
    sourceName: { type: String, required: true, trim: true },
    lastCheckedAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ['open', 'closed', 'result', 'exam', 'admit'],
      default: 'open',
      index: true,
    },
    noteBn: { type: String, default: '' },
  },
  { timestamps: true }
);

CircularSchema.index({ status: 1, deadline: 1 });
CircularSchema.index({ status: 1, examDate: 1 });
CircularSchema.index({ org: 1, noticeNo: 1 }, { unique: true, sparse: true });

const Circular: Model<ICircular> =
  mongoose.models.Circular || mongoose.model<ICircular>('Circular', CircularSchema);

export default Circular;
