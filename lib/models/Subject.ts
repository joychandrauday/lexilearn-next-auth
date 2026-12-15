import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ISubject extends Document {
  key: string; // bangla, english, math, ...
  slug: string;
  canonical: string; // canonical bank subject name, e.g. "Bangla"
  labelBn: string;
  labelEn: string;
  order: number;
}

const SubjectSchema = new Schema<ISubject>(
  {
    key: { type: String, required: true, unique: true, index: true },
    slug: { type: String, required: true, unique: true, index: true },
    canonical: { type: String, required: true },
    labelBn: { type: String, required: true },
    labelEn: { type: String, default: '' },
    order: { type: Number, default: 99 },
  },
  { timestamps: true }
);

const Subject: Model<ISubject> =
  mongoose.models.PrepareSubject || mongoose.model<ISubject>('PrepareSubject', SubjectSchema);

export default Subject;
