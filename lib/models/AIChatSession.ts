import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IAIChatStoredMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  citations?: Array<{
    type: string;
    title: string;
    href: string;
    badge: string;
  }>;
  quizCard?: {
    id: string;
    sourceId?: string | null;
    question: string;
    options: string[];
    correctIndex: number;
    explanationBn: string;
    trapNote?: string;
    topicKey?: string | null;
    topicLabelBn?: string;
    examTag?: string | null;
  } | null;
  savedToNotebook?: boolean;
  savedToMistake?: boolean;
}

export interface IAIChatSession extends Document {
  userEmail: string;
  title: string;
  examFocus: string;
  surface: string;
  messages: IAIChatStoredMessage[];
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CitationSchema = new Schema(
  {
    type: { type: String, required: true },
    title: { type: String, required: true },
    href: { type: String, required: true },
    badge: { type: String, required: true },
  },
  { _id: false }
);

const QuizCardSchema = new Schema(
  {
    id: { type: String, required: true },
    sourceId: { type: String, default: null },
    question: { type: String, required: true },
    options: [{ type: String }],
    correctIndex: { type: Number, required: true },
    explanationBn: { type: String, default: '' },
    trapNote: { type: String, default: undefined },
    topicKey: { type: String, default: null },
    topicLabelBn: { type: String, default: undefined },
    examTag: { type: String, default: null },
  },
  { _id: false }
);

const StoredMessageSchema = new Schema<IAIChatStoredMessage>(
  {
    id: { type: String, required: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    timestamp: { type: String, default: '' },
    citations: { type: [CitationSchema], default: undefined },
    quizCard: { type: QuizCardSchema, default: null },
    savedToNotebook: { type: Boolean, default: false },
    savedToMistake: { type: Boolean, default: false },
  },
  { _id: false }
);

const AIChatSessionSchema = new Schema<IAIChatSession>(
  {
    userEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    title: { type: String, default: 'নতুন আলোচনা', trim: true },
    examFocus: { type: String, default: 'বিসিএস প্রিলি' },
    surface: { type: String, default: 'general' },
    messages: { type: [StoredMessageSchema], default: [] },
    lastMessageAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

AIChatSessionSchema.index({ userEmail: 1, lastMessageAt: -1 });

const AIChatSession: Model<IAIChatSession> =
  mongoose.models.AIChatSession ||
  mongoose.model<IAIChatSession>('AIChatSession', AIChatSessionSchema);

export default AIChatSession;
