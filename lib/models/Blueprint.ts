import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IBlueprintSubject {
  subjectKey: string;
  labelBn: string;
  marks: number;
  questionCount: number;
  /** Canonical subject keys this blueprint section draws questions from
   *  (e.g. Primary "গণিত ও দৈনন্দিন বিজ্ঞান" = math + general-science). */
  topicSubjectKeys?: string[];
}

export interface IBlueprint extends Document {
  /** 'written' blueprints carry marks per paper; questionCount/totalQuestions are 0. */
  kind?: 'mcq' | 'written';
  trackSlug: string;
  categorySlug: string;
  version: number;
  effectiveFrom?: Date | null;
  totalMarks: number;
  totalQuestions: number;
  durationMinutes: number;
  negativeMark: number;
  passMark?: number | null;
  subjects: IBlueprintSubject[];
  sourceName: string;
  sourceUrl: string;
  sourceNoteBn?: string;
  /** When a human last verified this pattern against the source ("শেষ যাচাই"). */
  lastCheckedAt: Date;
  isCurrent: boolean;
}

const BlueprintSubjectSchema = new Schema<IBlueprintSubject>(
  {
    subjectKey: { type: String, required: true },
    labelBn: { type: String, required: true },
    marks: { type: Number, required: true },
    questionCount: { type: Number, required: true },
    topicSubjectKeys: [{ type: String }],
  },
  { _id: false }
);

const BlueprintSchema = new Schema<IBlueprint>(
  {
    kind: { type: String, enum: ['mcq', 'written'], default: 'mcq' },
    trackSlug: { type: String, required: true, index: true, trim: true },
    categorySlug: { type: String, required: true, index: true },
    version: { type: Number, required: true },
    effectiveFrom: { type: Date, default: null },
    totalMarks: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    durationMinutes: { type: Number, required: true },
    negativeMark: { type: Number, required: true, default: 0 },
    passMark: { type: Number, default: null },
    subjects: { type: [BlueprintSubjectSchema], default: [] },
    sourceName: { type: String, required: true },
    sourceUrl: { type: String, required: true },
    sourceNoteBn: { type: String, default: '' },
    lastCheckedAt: { type: Date, required: true },
    isCurrent: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

BlueprintSchema.index({ trackSlug: 1, version: -1 }, { unique: true });
BlueprintSchema.index({ trackSlug: 1, isCurrent: 1 });

/**
 * Authenticity rule: no source = not published. A blueprint cannot be marked
 * current without a source link and a last-checked date, and its subject
 * marks/questions must sum to the declared totals.
 */
BlueprintSchema.pre('validate', function (next) {
  if (this.isCurrent && (!this.sourceUrl || !this.lastCheckedAt)) {
    return next(new Error('Blueprint: isCurrent requires sourceUrl + lastCheckedAt'));
  }
  const marks = (this.subjects || []).reduce((s, x) => s + Number(x.marks || 0), 0);
  const questions = (this.subjects || []).reduce((s, x) => s + Number(x.questionCount || 0), 0);
  if (marks !== this.totalMarks) {
    return next(new Error(`Blueprint: subject marks (${marks}) != totalMarks (${this.totalMarks})`));
  }
  if (questions !== this.totalQuestions) {
    return next(new Error(`Blueprint: subject questions (${questions}) != totalQuestions (${this.totalQuestions})`));
  }
  return next();
});

const Blueprint: Model<IBlueprint> =
  mongoose.models.Blueprint || mongoose.model<IBlueprint>('Blueprint', BlueprintSchema);

export default Blueprint;
