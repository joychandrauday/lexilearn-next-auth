import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ITrackEvent extends Document {
  name: string;
  path: string;
  referrer: string;
  sessionId: string;
  userEmail: string;
  meta?: Record<string, unknown>;
  createdAt: Date;
}

const TrackEventSchema = new Schema<ITrackEvent>(
  {
    name: { type: String, required: true, index: true },
    path: { type: String, default: '' },
    referrer: { type: String, default: '' },
    sessionId: { type: String, default: '', index: true },
    userEmail: { type: String, default: '', lowercase: true, index: true },
    meta: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

TrackEventSchema.index({ createdAt: -1 });
TrackEventSchema.index({ name: 1, createdAt: -1 });

const TrackEvent: Model<ITrackEvent> =
  mongoose.models.TrackEvent || mongoose.model<ITrackEvent>('TrackEvent', TrackEventSchema);

export default TrackEvent;
