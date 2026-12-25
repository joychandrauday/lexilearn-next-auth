import { z } from 'zod';

export type OwlSurface =
  | 'topic_hub'
  | 'test_review'
  | 'test_active'
  | 'mistake_review'
  | 'daily_capsule'
  | 'news_archive'
  | 'notebook'
  | 'circulars'
  | 'planner'
  | 'focus_writing'
  | 'feed'
  | 'home_demo'
  | 'general';

export const owlEntitySchema = z.object({
  type: z.enum(['mcq', 'word', 'mistake', 'news', 'circular', 'note', 'essay', 'topic']),
  id: z.string().max(120).optional(),
  title: z.string().max(400).optional(),
  question: z.string().max(1200).optional(),
  options: z.array(z.string().max(300)).max(6).optional(),
  userSelected: z.string().max(300).optional(),
  correctAnswer: z.string().max(300).optional(),
  explanation: z.string().max(1500).optional(),
  isRevealed: z.boolean().optional(),
  extra: z.record(z.string(), z.string().max(500)).optional(),
});

export const owlPageContextSchema = z.object({
  route: z.string().max(240).optional(),
  surface: z
    .enum([
      'topic_hub',
      'test_review',
      'test_active',
      'mistake_review',
      'daily_capsule',
      'news_archive',
      'notebook',
      'circulars',
      'planner',
      'focus_writing',
      'feed',
      'home_demo',
      'general',
    ])
    .optional(),
  examFocus: z.string().max(80).optional(),
  categorySlug: z.string().max(60).optional(),
  subjectKey: z.string().max(80).optional(),
  topicKey: z.string().max(120).optional(),
  topicLabelBn: z.string().max(160).optional(),
  entity: owlEntitySchema.optional(),
});

export type OwlEntityContext = z.infer<typeof owlEntitySchema>;
export type OwlPageContext = z.infer<typeof owlPageContextSchema>;

export interface OwlCitation {
  type: 'topic_note' | 'question_bank' | 'circular' | 'economic_stat' | 'planner' | 'mistakes';
  title: string;
  href: string;
  badge: string;
  snippet?: string;
}

export interface OwlQuizCard {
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
}

export interface OwlUserContextSnapshot {
  email: string;
  name?: string;
  targetExam?: string;
  preparationStage?: string;
  streakCount: number;
  overallAccuracy: number;
  totalAttempts: number;
  dueMistakeCount: number;
  weakTopics: Array<{
    topicKey: string;
    labelBn: string;
    accuracy: number;
    total: number;
  }>;
  recentMistakes: Array<{
    title: string;
    topic?: string;
    failureCount: number;
  }>;
  todayPlanTasks: Array<{
    titleBn: string;
    completed: boolean;
    type: string;
  }>;
}

export interface OwlGroundedFact {
  citation: OwlCitation;
  promptBlock: string;
}

export const owlChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string().min(1).max(4000),
});

export const owlChatRequestSchema = z.object({
  messages: z.array(owlChatMessageSchema).min(1).max(30),
  examFocus: z.string().max(80).optional(),
  pageContext: owlPageContextSchema.optional(),
  sessionId: z.string().max(120).optional(),
  includeUserContext: z.boolean().optional(),
  mode: z.enum(['chat', 'quiz']).optional(),
  stream: z.boolean().optional(),
  // Legacy optional client hint (never trusted over session for auth/personalization)
  userEmail: z.string().max(200).optional(),
});

export type OwlChatMessageInput = z.infer<typeof owlChatMessageSchema>;
export type OwlChatRequestInput = z.infer<typeof owlChatRequestSchema>;
