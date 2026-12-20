import mongoose, { Schema, Document, Model } from 'mongoose';

export type EmailStatus = 'sent' | 'queued' | 'failed' | 'skipped';

export interface IEmailLog extends Document {
  to: string;
  subject: string;
  template: string;
  status: EmailStatus;
  provider: string;
  providerMessageId: string;
  error: string;
  relatedType: string;
  relatedId: string;
  createdAt: Date;
}

const EmailLogSchema = new Schema<IEmailLog>(
  {
    to: { type: String, required: true, lowercase: true, trim: true, index: true },
    subject: { type: String, default: '' },
    template: { type: String, default: '' },
    status: { type: String, enum: ['sent', 'queued', 'failed', 'skipped'], required: true, index: true },
    provider: { type: String, default: '' },
    providerMessageId: { type: String, default: '' },
    error: { type: String, default: '' },
    relatedType: { type: String, default: '', index: true },
    relatedId: { type: String, default: '', index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'email_log' }
);

EmailLogSchema.index({ createdAt: -1 });

const EmailLog: Model<IEmailLog> =
  mongoose.models.EmailLog || mongoose.model<IEmailLog>('EmailLog', EmailLogSchema);

export default EmailLog;
