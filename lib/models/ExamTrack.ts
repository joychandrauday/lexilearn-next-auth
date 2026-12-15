import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IExamTrack extends Document {
  categorySlug: string;
  slug: string; // e.g. bb-ad, combined-officer-general, bcs-prelim
  labelBn: string;
}

const ExamTrackSchema = new Schema<IExamTrack>(
  {
    categorySlug: { type: String, required: true, index: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true, trim: true },
    labelBn: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

ExamTrackSchema.index({ categorySlug: 1, slug: 1 });

const ExamTrack: Model<IExamTrack> =
  mongoose.models.ExamTrack || mongoose.model<IExamTrack>('ExamTrack', ExamTrackSchema);

export default ExamTrack;
