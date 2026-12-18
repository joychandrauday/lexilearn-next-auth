import mongoose, { Schema, Document, Model } from 'mongoose';

/**
 * One admin-managed payload per (date, type). Used by the site to publish
 * the day's content blocks (today, capsule, pack, circular, post-log, daily10)
 * without a deploy. Bangla text is stored exactly as sent.
 */
export const DAILY_DATA_TYPES = [
  'today',
  'capsule',
  'pack',
  'circular',
  'post-log',
  'daily10',
] as const;

export type DailyDataType = (typeof DAILY_DATA_TYPES)[number];

export interface IDailyData extends Document {
  /** YYYY-MM-DD (Asia/Dhaka calendar date). */
  date: string;
  type: DailyDataType;
  payload: unknown;
  status: 'active' | 'deleted';
  createdAt: Date;
  updatedAt: Date;
}

const DailyDataSchema = new Schema<IDailyData>(
  {
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    type: { type: String, required: true, enum: DAILY_DATA_TYPES },
    payload: { type: Schema.Types.Mixed, required: true },
    status: { type: String, enum: ['active', 'deleted'], default: 'active', index: true },
  },
  {
    timestamps: true,
    // §7 names the collection explicitly: dailyData.
    collection: 'dailyData',
    // Keep empty objects/arrays inside payload exactly as stored.
    minimize: false,
  }
);

// Idempotent upserts key off this pair.
DailyDataSchema.index({ date: 1, type: 1 }, { unique: true });
// Latest-first lookups for one content type.
DailyDataSchema.index({ type: 1, date: -1 });

export const DailyData: Model<IDailyData> =
  mongoose.models.DailyData ||
  mongoose.model<IDailyData>('DailyData', DailyDataSchema);

export default DailyData;
