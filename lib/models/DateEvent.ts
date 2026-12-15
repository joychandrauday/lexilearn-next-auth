import mongoose, { Schema, Document, Model } from 'mongoose';

export type DateEventCategory =
  | 'national'
  | 'liberation'
  | 'constitution'
  | 'literature'
  | 'international'
  | 'banking'
  | 'science'
  | 'person';

export interface IDateEvent extends Document {
  /** Recurring yearly key "MM-DD", e.g. "12-16". */
  monthDay: string;
  titleBn: string;
  titleEn?: string;
  year?: number;
  category: DateEventCategory;
  summaryBn: string;
  examNoteBn?: string;
  /** Canonical question-bank topics this event relates to. */
  topicKeys: string[];
  /** Curated QuestionBankItem sourceIds, in display order. */
  questionIds: string[];
  sourceName: string;
  sourceUrl?: string;
  /** Only verified events are ever published. */
  verified: boolean;
  priority: number;
  createdAt?: Date;
  updatedAt?: Date;
}

const DateEventSchema = new Schema<IDateEvent>(
  {
    monthDay: { type: String, required: true, index: true, match: /^\d{2}-\d{2}$/ },
    titleBn: { type: String, required: true, trim: true },
    titleEn: { type: String, default: '' },
    year: { type: Number, default: null },
    category: {
      type: String,
      enum: [
        'national',
        'liberation',
        'constitution',
        'literature',
        'international',
        'banking',
        'science',
        'person',
      ],
      default: 'national',
      index: true,
    },
    summaryBn: { type: String, required: true },
    examNoteBn: { type: String, default: '' },
    topicKeys: [{ type: String }],
    questionIds: [{ type: String }],
    sourceName: { type: String, required: true },
    sourceUrl: { type: String, default: '' },
    verified: { type: Boolean, default: false, index: true },
    priority: { type: Number, default: 50 },
  },
  { timestamps: true }
);

DateEventSchema.index({ monthDay: 1, verified: 1, priority: -1 });
DateEventSchema.index({ monthDay: 1, titleBn: 1 }, { unique: true });

const DateEvent: Model<IDateEvent> =
  mongoose.models.DateEvent || mongoose.model<IDateEvent>('DateEvent', DateEventSchema);

export default DateEvent;
