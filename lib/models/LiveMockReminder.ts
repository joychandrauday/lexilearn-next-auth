import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ILiveMockReminder extends Document {
  mockId: mongoose.Types.ObjectId;
  userEmail: string;
  channel: 'in_app' | 'email' | 'telegram' | 'all';
  sentAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const LiveMockReminderSchema = new Schema<ILiveMockReminder>(
  {
    mockId: { type: Schema.Types.ObjectId, ref: 'LiveMock', required: true, index: true },
    userEmail: { type: String, required: true, lowercase: true, trim: true },
    channel: {
      type: String,
      enum: ['in_app', 'email', 'telegram', 'all'],
      default: 'all',
    },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

LiveMockReminderSchema.index({ mockId: 1, userEmail: 1 }, { unique: true });

const LiveMockReminder: Model<ILiveMockReminder> =
  mongoose.models.LiveMockReminder ||
  mongoose.model<ILiveMockReminder>('LiveMockReminder', LiveMockReminderSchema);

export default LiveMockReminder;
