import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IUserProfile extends Document {
  email: string;
  name: string;
  image?: string;
  passwordHash?: string;
  role?: string;
  targetExam?: string;
  preparationStage?: 'প্রিলিমিনারি' | 'রিটেন' | 'ভাইভা' | 'বিগিনার';
  district?: string;
  institution?: string;
  phone?: string;
  address?: string;
  dailyGoal?: number;
  bio?: string;
  streakCount?: number;
  lastActiveAt?: Date;
  legacySynced?: boolean;
  contributionPoints?: number;
  contributionsCount?: number;
  examTagsCount?: number;
  badges?: string[];
  capsuleStreak?: number;
  lastCapsuleDate?: string;
  completedCapsules?: string[];
  daily10Streak?: number;
  lastDaily10Date?: string;
  daily10Draft?: any;
  totalFocusMinutes?: number;
  duelWins?: number;
  duelLosses?: number;
  duelDraws?: number;
  duelRating?: number;
  /** First-touch acquisition (Facebook funnel etc.), set once. */
  firstTouchSource?: string;
  firstTouchMedium?: string;
  firstTouchCampaign?: string;
  firstTouchAt?: Date;
  welcomeEmailSentAt?: Date | null;
  emailPreferences?: {
    marketing?: boolean;
    productUpdates?: boolean;
    studyReminders?: boolean;
  };
  unsubscribedAt?: Date | null;
  emailBounced?: boolean;
  onboardingCompletedAt?: Date | null;
  diagnosticResult?: {
    examId: string;
    score: number;
    total: number;
    weakTopics: Array<{ topicKey: string; labelBn: string; accuracy: number }>;
    completedAt: Date;
  } | null;
  reminderPreferences?: {
    enabled: boolean;
    timeDhaka: string;
    channels: {
      email: boolean;
      telegram: boolean;
      inApp: boolean;
    };
    telegramChatId?: string;
    telegramLinkToken?: string;
    lastStreakReminderDate?: string;
    lastWeeklyDigestDate?: string;
    lastWinbackDay3At?: Date | null;
    lastWinbackDay7At?: Date | null;
  };
  streakFreezeWeek?: string;
  streakFreezeUsedAt?: Date | null;
  followedCircularIds?: string[];
  circularAlertsOptIn?: boolean;
  circularAlertChannels?: {
    email?: boolean;
    inApp?: boolean;
    telegram?: boolean;
  };
  leaderboardOptIn?: boolean;
  cohortOptIn?: boolean;
  cohortTrack?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const userProfileSchema = new Schema<IUserProfile>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    name: {
      type: String,
      trim: true,
      default: '',
    },
    image: {
      type: String,
      default: '',
    },
    passwordHash: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      default: 'STUDENT',
      enum: ['STUDENT', 'ADMIN'],
    },
    streakCount: {
      type: Number,
      default: 0,
    },
    lastActiveAt: {
      type: Date,
      default: null,
    },
    legacySynced: {
      type: Boolean,
      default: false,
    },
    targetExam: {
      type: String,
      default: 'বিসিএস প্রিলিমিনারি (BCS)',
    },
    preparationStage: {
      type: String,
      enum: ['প্রিলিমিনারি', 'রিটেন', 'ভাইভা', 'বিগিনার'],
      default: 'প্রিলিমিনারি',
    },
    district: {
      type: String,
      default: '',
    },
    institution: {
      type: String,
      default: '',
    },
    phone: {
      type: String,
      default: '',
    },
    address: {
      type: String,
      default: '',
    },
    dailyGoal: {
      type: Number,
      default: 20,
    },
    bio: {
      type: String,
      default: 'লক্ষ্য: বিসিএস ও প্রথম শ্রেণির সরকারি চাকরি',
    },
    contributionPoints: {
      type: Number,
      default: 0,
      index: true,
    },
    contributionsCount: {
      type: Number,
      default: 0,
      index: true,
    },
    examTagsCount: {
      type: Number,
      default: 0,
    },
    badges: {
      type: [String],
      default: ['কমিউনিটি মেম্বার'],
    },
    capsuleStreak: {
      type: Number,
      default: 0,
    },
    lastCapsuleDate: {
      type: String,
      default: '',
    },
    completedCapsules: {
      type: [String],
      default: [],
    },
    daily10Streak: {
      type: Number,
      default: 0,
    },
    lastDaily10Date: {
      type: String,
      default: '',
    },
    daily10Draft: {
      type: Schema.Types.Mixed,
      default: null,
    },
    totalFocusMinutes: {
      type: Number,
      default: 0,
    },
    duelWins: {
      type: Number,
      default: 0,
    },
    duelLosses: {
      type: Number,
      default: 0,
    },
    duelDraws: {
      type: Number,
      default: 0,
    },
    duelRating: {
      type: Number,
      default: 1200,
    },
    firstTouchSource: { type: String, default: '' },
    firstTouchMedium: { type: String, default: '' },
    firstTouchCampaign: { type: String, default: '' },
    firstTouchAt: { type: Date, default: null },
    welcomeEmailSentAt: { type: Date, default: null },
    emailPreferences: {
      marketing: { type: Boolean, default: true },
      productUpdates: { type: Boolean, default: true },
      studyReminders: { type: Boolean, default: true },
    },
    unsubscribedAt: { type: Date, default: null },
    emailBounced: { type: Boolean, default: false },
    onboardingCompletedAt: { type: Date, default: null },
    diagnosticResult: { type: Schema.Types.Mixed, default: null },
    reminderPreferences: {
      enabled: { type: Boolean, default: false },
      timeDhaka: { type: String, default: '20:00' },
      channels: {
        email: { type: Boolean, default: false },
        telegram: { type: Boolean, default: false },
        inApp: { type: Boolean, default: false },
      },
      telegramChatId: { type: String, default: '' },
      telegramLinkToken: { type: String, default: '' },
      lastStreakReminderDate: { type: String, default: '' },
      lastWeeklyDigestDate: { type: String, default: '' },
      lastWinbackDay3At: { type: Date, default: null },
      lastWinbackDay7At: { type: Date, default: null },
    },
    streakFreezeWeek: { type: String, default: '' },
    streakFreezeUsedAt: { type: Date, default: null },
    followedCircularIds: { type: [String], default: [] },
    circularAlertsOptIn: { type: Boolean, default: true },
    circularAlertChannels: {
      email: { type: Boolean, default: false },
      inApp: { type: Boolean, default: true },
      telegram: { type: Boolean, default: false },
    },
    leaderboardOptIn: { type: Boolean, default: false },
    cohortOptIn: { type: Boolean, default: false, index: true },
    cohortTrack: { type: String, default: '', index: true },
  },
  { timestamps: true }
);

const UserProfile: Model<IUserProfile> =
  mongoose.models.UserProfile || mongoose.model<IUserProfile>('UserProfile', userProfileSchema);

export { UserProfile as User };
export default UserProfile;
