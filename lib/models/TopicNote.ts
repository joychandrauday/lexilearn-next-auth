import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ITopicNoteResource {
  labelBn: string;
  url: string;
}

export interface ITopicNote extends Document {
  topicKey: string;
  /** null = shared note, written once and reused across categories. */
  categorySlug?: string | null;
  noteBn: string;
  tricks: string[];
  traps: string[];
  linkedResources: ITopicNoteResource[];
  status: 'draft' | 'published';
  updatedAt: Date;
}

const TopicNoteSchema = new Schema<ITopicNote>(
  {
    topicKey: { type: String, required: true, index: true },
    categorySlug: { type: String, default: null, index: true },
    noteBn: { type: String, default: '' },
    tricks: [{ type: String }],
    traps: [{ type: String }],
    linkedResources: [
      {
        labelBn: { type: String, required: true },
        url: { type: String, required: true },
        _id: false,
      },
    ],
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
      index: true,
    },
  },
  { timestamps: true }
);

TopicNoteSchema.index({ topicKey: 1, categorySlug: 1, status: 1 });

const TopicNote: Model<ITopicNote> =
  mongoose.models.TopicNote || mongoose.model<ITopicNote>('TopicNote', TopicNoteSchema);

export default TopicNote;
