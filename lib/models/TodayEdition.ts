import mongoose, { Schema, Document, Model, Types } from 'mongoose';

/**
 * Materialised edition of "আজকের দিন" for one Dhaka calendar date.
 * Cached so the question set is stable for everyone all day even if the
 * bank changes mid-day. Admin can delete a doc to force regeneration.
 */
export interface ITodayEdition extends Document {
  /** YYYY-MM-DD in Asia/Dhaka. */
  date: string;
  eventIds: Types.ObjectId[];
  /** QuestionBankItem sourceIds, display order (date-linked + topic-linked). */
  questionIds: string[];
  /** sourceIds added from the repeat-GK fallback (honestly labelled). */
  topUpIds: string[];
  generatedAt: Date;
}

const TodayEditionSchema = new Schema<ITodayEdition>(
  {
    date: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    eventIds: [{ type: Schema.Types.ObjectId, ref: 'DateEvent' }],
    questionIds: [{ type: String }],
    topUpIds: [{ type: String }],
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const TodayEdition: Model<ITodayEdition> =
  mongoose.models.TodayEdition ||
  mongoose.model<ITodayEdition>('TodayEdition', TodayEditionSchema);

export default TodayEdition;
