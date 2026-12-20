import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IFeedbackComment extends Document {
  feedbackId: mongoose.Types.ObjectId;
  authorEmail: string;
  authorName: string;
  authorRole: 'user' | 'admin';
  body: string;
  /** Admin-only note, never returned to the requester. */
  isInternal: boolean;
  createdAt: Date;
}

const FeedbackCommentSchema = new Schema<IFeedbackComment>(
  {
    feedbackId: { type: Schema.Types.ObjectId, ref: 'FeedbackRequest', required: true, index: true },
    authorEmail: { type: String, required: true, lowercase: true, trim: true },
    authorName: { type: String, default: '' },
    authorRole: { type: String, enum: ['user', 'admin'], required: true },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    isInternal: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

FeedbackCommentSchema.index({ feedbackId: 1, createdAt: 1 });

const FeedbackComment: Model<IFeedbackComment> =
  mongoose.models.FeedbackComment ||
  mongoose.model<IFeedbackComment>('FeedbackComment', FeedbackCommentSchema);

export default FeedbackComment;
