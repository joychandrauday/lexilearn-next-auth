import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ISelfCheckEntry {
  rubricId: string;
  checked: boolean;
  score: number;
}

export interface IWeeklyWrittenSubmission extends Document {
  weekKey: string;
  promptId: mongoose.Types.ObjectId;
  promptTitle: string;
  userEmail: string;
  responseText: string;
  wordCount: number;
  timeSpentSeconds: number;
  timeExpired: boolean;
  selfCheck: ISelfCheckEntry[];
  selfTotalScore: number;
  submittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SelfCheckEntrySchema = new Schema<ISelfCheckEntry>(
  {
    rubricId: { type: String, required: true },
    checked: { type: Boolean, default: false },
    score: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const WeeklyWrittenSubmissionSchema = new Schema<IWeeklyWrittenSubmission>(
  {
    weekKey: { type: String, required: true, index: true },
    promptId: { type: Schema.Types.ObjectId, ref: 'WeeklyWrittenPrompt', required: true },
    promptTitle: { type: String, default: '' },
    userEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    responseText: { type: String, default: '' },
    wordCount: { type: Number, default: 0 },
    timeSpentSeconds: { type: Number, default: 0 },
    timeExpired: { type: Boolean, default: false },
    selfCheck: { type: [SelfCheckEntrySchema], default: [] },
    selfTotalScore: { type: Number, default: 0 },
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

WeeklyWrittenSubmissionSchema.index({ userEmail: 1, weekKey: 1 }, { unique: true });

const WeeklyWrittenSubmission: Model<IWeeklyWrittenSubmission> =
  mongoose.models.WeeklyWrittenSubmission ||
  mongoose.model<IWeeklyWrittenSubmission>(
    'WeeklyWrittenSubmission',
    WeeklyWrittenSubmissionSchema
  );

export default WeeklyWrittenSubmission;
