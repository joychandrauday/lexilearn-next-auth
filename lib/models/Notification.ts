import mongoose, { Schema, Document, Model } from 'mongoose';

export interface INotification extends Document {
  recipientEmail: string;
  type: string;
  title: string;
  body: string;
  link: string;
  readAt: Date | null;
  meta?: Record<string, unknown>;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    recipientEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    type: { type: String, default: 'system', index: true },
    title: { type: String, required: true, trim: true },
    body: { type: String, default: '' },
    link: { type: String, default: '' },
    readAt: { type: Date, default: null, index: true },
    meta: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

NotificationSchema.index({ recipientEmail: 1, readAt: 1, createdAt: -1 });

const Notification: Model<INotification> =
  mongoose.models.Notification || mongoose.model<INotification>('Notification', NotificationSchema);

export default Notification;
