import mongoose, { Schema, Document, Model } from 'mongoose';

export type PackSeries = 'repeat' | 'vocab' | 'baghdara' | 'date' | 'numeric';

/**
 * A shareable pack landing page (Facebook 60/40 funnel §4.4).
 * The group version shows the first `groupVersionCount` items; the site has
 * all of them plus answers.
 */
export interface IPack extends Document {
  slug: string;
  titleBn: string;
  titleEn?: string;
  series: PackSeries;
  number: number;
  descriptionBn?: string;
  /** QuestionBankItem sourceIds, display order. */
  sourceIds: string[];
  groupVersionCount: number;
  ogHeadline: string;
  publishedAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const PackSchema = new Schema<IPack>(
  {
    slug: { type: String, required: true, unique: true, trim: true, index: true },
    titleBn: { type: String, required: true, trim: true },
    titleEn: { type: String, default: '' },
    series: {
      type: String,
      enum: ['repeat', 'vocab', 'baghdara', 'date', 'numeric'],
      default: 'repeat',
      index: true,
    },
    number: { type: Number, default: 1 },
    descriptionBn: { type: String, default: '' },
    sourceIds: [{ type: String }],
    groupVersionCount: { type: Number, default: 0 },
    ogHeadline: { type: String, default: '' },
    publishedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

PackSchema.index({ series: 1, number: 1 });

const Pack: Model<IPack> = mongoose.models.Pack || mongoose.model<IPack>('Pack', PackSchema);

export default Pack;
