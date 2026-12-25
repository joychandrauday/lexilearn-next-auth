import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ILiveMockAnswer {
  sourceId: string;
  selectedIndex: number; // -1 = blank
}

export interface ILiveMockAttempt extends Document {
  mockId: mongoose.Types.ObjectId;
  userEmail?: string | null;
  deviceToken: string;
  questionOrder: string[];
  joinedAt: Date;
  startedAt?: Date | null;
  submittedAt?: Date | null;
  status: 'joined' | 'in_progress' | 'submitted';
  answers: ILiveMockAnswer[];
  correct: number;
  wrong: number;
  blank: number;
  netScore: number;
  timeSeconds: number;
  isLateJoin: boolean;
  /** Private rank is default; merit list shows displayName only when meritOptIn is true. */
  meritOptIn: boolean;
  displayName: string;
  createdAt: Date;
  updatedAt: Date;
}

const LiveMockAttemptSchema = new Schema<ILiveMockAttempt>(
  {
    mockId: { type: Schema.Types.ObjectId, ref: 'LiveMock', required: true, index: true },
    userEmail: { type: String, default: null, lowercase: true, trim: true },
    deviceToken: { type: String, required: true, trim: true },
    questionOrder: { type: [String], default: [] },
    joinedAt: { type: Date, default: Date.now },
    startedAt: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['joined', 'in_progress', 'submitted'],
      default: 'joined',
      index: true,
    },
    answers: [
      {
        sourceId: { type: String, required: true },
        selectedIndex: { type: Number, required: true, default: -1 },
        _id: false,
      },
    ],
    correct: { type: Number, default: 0 },
    wrong: { type: Number, default: 0 },
    blank: { type: Number, default: 0 },
    netScore: { type: Number, default: 0 },
    timeSeconds: { type: Number, default: 0 },
    isLateJoin: { type: Boolean, default: false },
    meritOptIn: { type: Boolean, default: false },
    displayName: { type: String, default: '', trim: true, maxlength: 40 },
  },
  { timestamps: true }
);

LiveMockAttemptSchema.index(
  { mockId: 1, userEmail: 1 },
  {
    unique: true,
    partialFilterExpression: { userEmail: { $type: 'string', $gt: '' } },
  }
);
LiveMockAttemptSchema.index(
  { mockId: 1, deviceToken: 1 },
  {
    unique: true,
    partialFilterExpression: { deviceToken: { $type: 'string', $gt: '' } },
  }
);
LiveMockAttemptSchema.index({ mockId: 1, status: 1, netScore: -1, timeSeconds: 1, submittedAt: 1 });

const LiveMockAttempt: Model<ILiveMockAttempt> =
  mongoose.models.LiveMockAttempt ||
  mongoose.model<ILiveMockAttempt>('LiveMockAttempt', LiveMockAttemptSchema);

export default LiveMockAttempt;
