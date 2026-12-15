import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IExamTrack extends Document {
  categorySlug: string;
  slug: string; // e.g. bb-ad, combined-officer-general, bcs-prelim
  labelBn: string;
  /** Written-stage tracks are excluded from the preliminary track selector. */
  stage?: 'preliminary' | 'written';
}

const ExamTrackSchema = new Schema<IExamTrack>(
  {
    categorySlug: { type: String, required: true, index: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true, trim: true },
    labelBn: { type: String, required: true, trim: true },
    stage: { type: String, enum: ['preliminary', 'written'], default: 'preliminary' },
  },
  { timestamps: true }
);

ExamTrackSchema.index({ categorySlug: 1, slug: 1 });

const ExamTrack: Model<IExamTrack> =
  mongoose.models.ExamTrack || mongoose.model<IExamTrack>('ExamTrack', ExamTrackSchema);

export default ExamTrack;
