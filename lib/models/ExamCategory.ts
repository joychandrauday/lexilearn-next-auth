import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IExamCategory extends Document {
  slug: string; // bank | bcs | ntrca | primary | govt
  labelBn: string;
  labelEn: string;
  order: number;
}

const ExamCategorySchema = new Schema<IExamCategory>(
  {
    slug: { type: String, required: true, unique: true, index: true, trim: true },
    labelBn: { type: String, required: true, trim: true },
    labelEn: { type: String, default: '' },
    order: { type: Number, default: 99 },
  },
  { timestamps: true }
);

const ExamCategory: Model<IExamCategory> =
  mongoose.models.ExamCategory ||
  mongoose.model<IExamCategory>('ExamCategory', ExamCategorySchema);

export default ExamCategory;
