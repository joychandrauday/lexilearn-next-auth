import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IPlanTask {
  id: string;
  type: 'weak_topic' | 'mistake_review' | 'daily_practice';
  titleBn: string;
  subtitleBn: string;
  topicKey?: string;
  subjectKey?: string;
  categorySlug?: string;
  noteHref?: string;
  practiceHref?: string;
  mistakeCount?: number;
  completed: boolean;
  completedAt?: Date | null;
}

export interface IWeakTopicSnapshot {
  topicCanonical: string;
  topicKey: string;
  subjectKey: string;
  categorySlug: string;
  labelBn: string;
  total: number;
  correct: number;
  wrong: number;
  accuracy: number;
  mistakeCount: number;
  noteHref: string;
  practiceHref: string;
}

export interface IDailyPlan extends Document {
  userEmail: string;
  date: string; // YYYY-MM-DD (Asia/Dhaka)
  tomorrowDate: string;
  tasks: IPlanTask[]; // max 3
  tomorrowTasks: IPlanTask[]; // max 3
  weakTopics: IWeakTopicSnapshot[];
  createdAt: Date;
  updatedAt: Date;
}

const PlanTaskSchema = new Schema<IPlanTask>(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: ['weak_topic', 'mistake_review', 'daily_practice'],
      required: true,
    },
    titleBn: { type: String, required: true },
    subtitleBn: { type: String, default: '' },
    topicKey: { type: String, default: '' },
    subjectKey: { type: String, default: '' },
    categorySlug: { type: String, default: '' },
    noteHref: { type: String, default: '' },
    practiceHref: { type: String, default: '' },
    mistakeCount: { type: Number, default: 0 },
    completed: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { _id: false }
);

const WeakTopicSnapshotSchema = new Schema<IWeakTopicSnapshot>(
  {
    topicCanonical: { type: String, required: true },
    topicKey: { type: String, required: true },
    subjectKey: { type: String, required: true },
    categorySlug: { type: String, required: true },
    labelBn: { type: String, required: true },
    total: { type: Number, default: 0 },
    correct: { type: Number, default: 0 },
    wrong: { type: Number, default: 0 },
    accuracy: { type: Number, default: 0 },
    mistakeCount: { type: Number, default: 0 },
    noteHref: { type: String, required: true },
    practiceHref: { type: String, required: true },
  },
  { _id: false }
);

const DailyPlanSchema = new Schema<IDailyPlan>(
  {
    userEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    tomorrowDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    tasks: { type: [PlanTaskSchema], default: [] },
    tomorrowTasks: { type: [PlanTaskSchema], default: [] },
    weakTopics: { type: [WeakTopicSnapshotSchema], default: [] },
  },
  { timestamps: true }
);

DailyPlanSchema.index({ userEmail: 1, date: 1 }, { unique: true });

const DailyPlan: Model<IDailyPlan> =
  mongoose.models.DailyPlan || mongoose.model<IDailyPlan>('DailyPlan', DailyPlanSchema);

export default DailyPlan;
