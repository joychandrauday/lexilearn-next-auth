import mongoose, { Schema, Document, Model } from 'mongoose';

export type EmailCampaignType = 'direct' | 'transactional' | 'announcement' | 'newsletter';
export type EmailAudienceMode =
  | 'single'
  | 'registered_filtered'
  | 'registered_all'
  | 'leads_and_registered'
  | 'leads_only';

export interface IEmailCampaign extends Document {
  type: EmailCampaignType;
  subject: string;
  bodyHtml: string;
  replyTo?: string;
  audience: {
    mode: EmailAudienceMode;
    targetExam?: string;
    preparationStage?: string;
    district?: string;
    inactiveDays?: number;
    selectedEmails?: string[];
  };
  status: 'sending' | 'sent' | 'partial' | 'failed';
  stats: {
    totalTargeted: number;
    sentCount: number;
    failedCount: number;
    skippedCount: number;
  };
  createdBy: string;
  sentAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const EmailCampaignSchema = new Schema<IEmailCampaign>(
  {
    type: {
      type: String,
      enum: ['direct', 'transactional', 'announcement', 'newsletter'],
      required: true,
      default: 'announcement',
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    bodyHtml: {
      type: String,
      required: true,
    },
    replyTo: {
      type: String,
      trim: true,
      default: '',
    },
    audience: {
      mode: {
        type: String,
        enum: ['single', 'registered_filtered', 'registered_all', 'leads_and_registered', 'leads_only'],
        required: true,
      },
      targetExam: { type: String, default: '' },
      preparationStage: { type: String, default: '' },
      district: { type: String, default: '' },
      inactiveDays: { type: Number, default: 0 },
      selectedEmails: { type: [String], default: [] },
    },
    status: {
      type: String,
      enum: ['sending', 'sent', 'partial', 'failed'],
      default: 'sending',
    },
    stats: {
      totalTargeted: { type: Number, default: 0 },
      sentCount: { type: Number, default: 0 },
      failedCount: { type: Number, default: 0 },
      skippedCount: { type: Number, default: 0 },
    },
    createdBy: {
      type: String,
      required: true,
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

const EmailCampaign: Model<IEmailCampaign> =
  mongoose.models.EmailCampaign ||
  mongoose.model<IEmailCampaign>('EmailCampaign', EmailCampaignSchema);

export default EmailCampaign;
