import mongoose, { Schema, Document, Model } from 'mongoose';

export const INBOUND_STATUSES = ['new', 'read', 'archived', 'feedback', 'unsubscribed', 'bounced'] as const;
export type InboundStatus = (typeof INBOUND_STATUSES)[number];

export interface IInboundReply {
  body: string;
  by: string;
  at: Date;
  emailStatus: string;
  emailError?: string;
}

export interface IInboundEmail extends Document {
  messageId: string;
  uid: number;
  mailbox: string;
  fromEmail: string;
  fromName: string;
  to: string;
  subject: string;
  text: string;
  date: Date | null;
  hasAttachments: boolean;
  attachmentNames: string[];
  status: InboundStatus;
  feedbackId?: mongoose.Types.ObjectId | null;
  replies: IInboundReply[];
  processedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const InboundEmailSchema = new Schema<IInboundEmail>(
  {
    messageId: { type: String, required: true, unique: true, index: true },
    uid: { type: Number, default: 0, index: true },
    mailbox: { type: String, default: 'INBOX' },
    fromEmail: { type: String, default: '', lowercase: true, trim: true, index: true },
    fromName: { type: String, default: '' },
    to: { type: String, default: '' },
    subject: { type: String, default: '' },
    text: { type: String, default: '' },
    date: { type: Date, default: null, index: true },
    hasAttachments: { type: Boolean, default: false },
    attachmentNames: { type: [String], default: [] },
    status: { type: String, enum: INBOUND_STATUSES, default: 'new', index: true },
    feedbackId: { type: Schema.Types.ObjectId, ref: 'FeedbackRequest', default: null },
    replies: [
      {
        body: { type: String, default: '' },
        by: { type: String, default: '' },
        at: { type: Date, default: Date.now },
        emailStatus: { type: String, default: '' },
        emailError: { type: String, default: '' },
      },
    ],
    processedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'inbound_emails' }
);

InboundEmailSchema.index({ status: 1, date: -1 });

const InboundEmail: Model<IInboundEmail> =
  mongoose.models.InboundEmail || mongoose.model<IInboundEmail>('InboundEmail', InboundEmailSchema);

export default InboundEmail;
