import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ITopic extends Document {
  key: string; // unique topic key, e.g. vocabulary-idioms
  slug: string;
  canonical: string; // canonical bank topic name, e.g. "Vocabulary & Idioms"
  labelBn: string;
  labelEn: string;
  subjectKey: string;
  order: number;
}

const TopicSchema = new Schema<ITopic>(
  {
    key: { type: String, required: true, unique: true, index: true },
    slug: { type: String, required: true, unique: true, index: true },
    canonical: { type: String, required: true },
    labelBn: { type: String, required: true },
    labelEn: { type: String, default: '' },
    subjectKey: { type: String, required: true, index: true },
    order: { type: Number, default: 99 },
  },
  { timestamps: true }
);

TopicSchema.index({ subjectKey: 1, order: 1 });

const Topic: Model<ITopic> =
  mongoose.models.PrepareTopic || mongoose.model<ITopic>('PrepareTopic', TopicSchema);

export default Topic;
