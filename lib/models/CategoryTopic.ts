import mongoose, { Schema, Document, Model } from 'mongoose';

export type TopicPriority = 'high' | 'regular' | 'occasional';

export interface ICategoryTopic extends Document {
  categorySlug: string; // bank | bcs | ntrca | primary | govt
  topicKey: string;
  subjectKey: string;
  questionCount: number;
  papersContaining: number;
  totalPapers: number;
  avgPerPaper: number;
  repeatCount: number;
  frequencyScore: number;
  priority: TopicPriority;
  isCurated: boolean;
  computedAt: Date;
}

const CategoryTopicSchema = new Schema<ICategoryTopic>(
  {
    categorySlug: { type: String, required: true, index: true },
    topicKey: { type: String, required: true, index: true },
    subjectKey: { type: String, required: true, index: true },
    questionCount: { type: Number, default: 0 },
    papersContaining: { type: Number, default: 0 },
    totalPapers: { type: Number, default: 0 },
    avgPerPaper: { type: Number, default: 0 },
    repeatCount: { type: Number, default: 0 },
    frequencyScore: { type: Number, default: 0 },
    priority: {
      type: String,
      enum: ['high', 'regular', 'occasional'],
      default: 'occasional',
    },
    isCurated: { type: Boolean, default: false },
    computedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

CategoryTopicSchema.index(
  { categorySlug: 1, topicKey: 1 },
  { unique: true }
);
CategoryTopicSchema.index({ categorySlug: 1, frequencyScore: -1 });
CategoryTopicSchema.index({ categorySlug: 1, subjectKey: 1, frequencyScore: -1 });

const CategoryTopic: Model<ICategoryTopic> =
  mongoose.models.CategoryTopic ||
  mongoose.model<ICategoryTopic>('CategoryTopic', CategoryTopicSchema);

export default CategoryTopic;
