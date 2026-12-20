import mongoose, { Schema, Document, Model } from 'mongoose';

export const CAMPAIGN_STATUSES = ['draft', 'scheduled', 'sending', 'sent', 'cancelled'] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export interface INewsletterCampaign extends Document {
  title: string;
  subject: string;
  preheader: string;
  htmlBody: string;
  textBody: string;
  /** 'all' or a subscriber segment (exam slug). */
  segment: string;
  status: CampaignStatus;
  scheduledAt: Date | null;
  sentAt: Date | null;
  testSentAt: Date | null;
  createdBy: string;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const NewsletterCampaignSchema = new Schema<INewsletterCampaign>(
  {
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    preheader: { type: String, default: '' },
    htmlBody: { type: String, default: '' },
    textBody: { type: String, default: '' },
    segment: { type: String, default: 'all', index: true },
    status: { type: String, enum: CAMPAIGN_STATUSES, default: 'draft', index: true },
    scheduledAt: { type: Date, default: null, index: true },
    sentAt: { type: Date, default: null },
    testSentAt: { type: Date, default: null },
    createdBy: { type: String, default: '' },
    recipientCount: { type: Number, default: 0 },
    sentCount: { type: Number, default: 0 },
    failedCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const NewsletterCampaign: Model<INewsletterCampaign> =
  mongoose.models.NewsletterCampaign ||
  mongoose.model<INewsletterCampaign>('NewsletterCampaign', NewsletterCampaignSchema);

export default NewsletterCampaign;
