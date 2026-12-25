import mongoose, { Schema, Document, Model } from 'mongoose';

export type LiveMockStatus = 'draft' | 'published' | 'cancelled';

export interface ILiveMock extends Document {
  slug: string;
  title: string;
  examTrack: string;
  /** YYYY-MM-DD (Asia/Dhaka) */
  scheduledDate: string;
  /** HH:mm (Asia/Dhaka, 24-hour) */
  scheduledTime: string;
  startsAt: Date;
  endsAt: Date;
  durationMinutes: number;
  negativeMark: number;
  /** Exactly 20 verified QuestionBankItem.sourceId values. */
  questionIds: string[];
  status: LiveMockStatus;
  announcementTextBn: string;
  reminderSentAt?: Date | null;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const LiveMockSchema = new Schema<ILiveMock>(
  {
    slug: { type: String, required: true, unique: true, trim: true, index: true },
    title: { type: String, required: true, trim: true },
    examTrack: { type: String, required: true, trim: true, index: true },
    scheduledDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true },
    scheduledTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    startsAt: { type: Date, required: true, index: true },
    endsAt: { type: Date, required: true, index: true },
    durationMinutes: { type: Number, required: true, default: 20, min: 5, max: 180 },
    negativeMark: { type: Number, required: true, default: 0.25, min: 0, max: 1 },
    questionIds: { type: [String], required: true },
    status: {
      type: String,
      enum: ['draft', 'published', 'cancelled'],
      default: 'draft',
      index: true,
    },
    announcementTextBn: { type: String, default: '' },
    reminderSentAt: { type: Date, default: null },
    createdBy: { type: String, default: '' },
  },
  { timestamps: true }
);

LiveMockSchema.index({ status: 1, startsAt: 1 });

const LiveMock: Model<ILiveMock> =
  mongoose.models.LiveMock || mongoose.model<ILiveMock>('LiveMock', LiveMockSchema);

export default LiveMock;
