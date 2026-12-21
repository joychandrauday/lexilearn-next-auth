import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IEmailDeliveryLog extends Document {
  campaignId: Types.ObjectId;
  recipientEmail: string;
  recipientName?: string;
  status: 'sent' | 'failed' | 'skipped';
  providerMessageId?: string;
  error?: string;
  sentAt: Date;
}

const EmailDeliveryLogSchema = new Schema<IEmailDeliveryLog>(
  {
    campaignId: {
      type: Schema.Types.ObjectId,
      ref: 'EmailCampaign',
      required: true,
      index: true,
    },
    recipientEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    recipientName: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['sent', 'failed', 'skipped'],
      required: true,
    },
    providerMessageId: {
      type: String,
      default: '',
    },
    error: {
      type: String,
      default: '',
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

const EmailDeliveryLog: Model<IEmailDeliveryLog> =
  mongoose.models.EmailDeliveryLog ||
  mongoose.model<IEmailDeliveryLog>('EmailDeliveryLog', EmailDeliveryLogSchema);

export default EmailDeliveryLog;
