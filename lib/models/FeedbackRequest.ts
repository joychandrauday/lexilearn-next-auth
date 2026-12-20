import mongoose, { Schema, Document, Model } from 'mongoose';

export const FEEDBACK_TYPES = ['feature', 'resource', 'bug', 'other'] as const;
export const FEEDBACK_STATUSES = ['new', 'reviewing', 'planned', 'in-progress', 'done', 'rejected'] as const;
export const FEEDBACK_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;

export type FeedbackType = (typeof FEEDBACK_TYPES)[number];
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
export type FeedbackPriority = (typeof FEEDBACK_PRIORITIES)[number];

export interface IFeedbackRequest extends Document {
  requesterEmail: string;
  requesterName: string;
  type: FeedbackType;
  title: string;
  description: string;
  exam: string;
  track: string;
  status: FeedbackStatus;
  priority: FeedbackPriority;
  adminReply: string;
  releaseUrl: string;
  releaseNote: string;
  duplicateOf?: mongoose.Types.ObjectId | null;
  lastNotifiedStatus: string;
  statusHistory: Array<{ status: string; note: string; by: string; at: Date }>;
  createdAt: Date;
  updatedAt: Date;
}

const FeedbackRequestSchema = new Schema<IFeedbackRequest>(
  {
    requesterEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    requesterName: { type: String, default: '', trim: true },
    type: { type: String, enum: FEEDBACK_TYPES, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    exam: { type: String, default: '', trim: true },
    track: { type: String, default: '', trim: true },
    status: { type: String, enum: FEEDBACK_STATUSES, default: 'new', index: true },
    priority: { type: String, enum: FEEDBACK_PRIORITIES, default: 'normal', index: true },
    adminReply: { type: String, default: '' },
    releaseUrl: { type: String, default: '' },
    releaseNote: { type: String, default: '' },
    duplicateOf: { type: Schema.Types.ObjectId, ref: 'FeedbackRequest', default: null },
    lastNotifiedStatus: { type: String, default: '' },
    statusHistory: [
      {
        status: { type: String, default: '' },
        note: { type: String, default: '' },
        by: { type: String, default: '' },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

FeedbackRequestSchema.index({ status: 1, createdAt: -1 });
FeedbackRequestSchema.index({ requesterEmail: 1, createdAt: -1 });
FeedbackRequestSchema.index({ type: 1, status: 1 });

const FeedbackRequest: Model<IFeedbackRequest> =
  mongoose.models.FeedbackRequest ||
  mongoose.model<IFeedbackRequest>('FeedbackRequest', FeedbackRequestSchema);

export default FeedbackRequest;
