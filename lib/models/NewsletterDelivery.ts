import mongoose, { Schema, Document, Model } from 'mongoose';

export interface INewsletterDelivery extends Document {
  campaignId: mongoose.Types.ObjectId;
  email: string;
  status: 'sent' | 'failed' | 'skipped';
  provider: string;
  error: string;
  sentAt: Date;
}

const NewsletterDeliverySchema = new Schema<INewsletterDelivery>(
  {
    campaignId: { type: Schema.Types.ObjectId, ref: 'NewsletterCampaign', required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    status: { type: String, enum: ['sent', 'failed', 'skipped'], required: true, index: true },
    provider: { type: String, default: '' },
    error: { type: String, default: '' },
    sentAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

NewsletterDeliverySchema.index({ campaignId: 1, email: 1 }, { unique: true });

const NewsletterDelivery: Model<INewsletterDelivery> =
  mongoose.models.NewsletterDelivery ||
  mongoose.model<INewsletterDelivery>('NewsletterDelivery', NewsletterDeliverySchema);

export default NewsletterDelivery;
