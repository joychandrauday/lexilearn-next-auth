import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import UserProgress from '@/lib/models/UserProgress';
import QuestionBankItem from '@/lib/models/QuestionBank';
import { getRequestUserEmail } from '@/lib/request-user';
import { CANONICAL_EXAMS, getCanonicalExam } from '@/lib/config/exams';
import { recordAttempts } from '@/lib/attempts';
import { addMistakeToVault } from '@/lib/mistakes';
import { getPrepareTopic, topicDisplayLabel } from '@/lib/prepare/taxonomy';

export const dynamic = 'force-dynamic';

const EXAM_CATEGORY_MAP: Record<string, string[]> = {
  bcs: ['bcs', 'BCS'],
  bank: ['bank', 'Bank'],
  primary: ['primary', 'Primary'],
  ntrca: ['ntrca', 'NTRCA'],
};

async function fetchDiagnosticQuestions(examId: string) {
  const cats = EXAM_CATEGORY_MAP[examId] || ['bcs'];
  let docs = await QuestionBankItem.find({
    isPublished: true,
    category: { $in: cats },
    options: { $exists: true, $not: { $size: 0 } },
  })
    .select('sourceId question options answerIndex correctAnswer explanation topic topicCanonical subjectCanonical category')
    .limit(40)
    .lean();

  if (docs.length < 10) {
    docs = await QuestionBankItem.find({
      isPublished: true,
      options: { $exists: true, $not: { $size: 0 } },
    })
      .select('sourceId question options answerIndex correctAnswer explanation topic topicCanonical subjectCanonical category')
      .limit(40)
      .lean();
  }

  // Deterministic spread across subjects/topics, capped at 10 questions
  const picked: any[] = [];
  const seenTopics = new Set<string>();
  for (const d of docs as any[]) {
    if (picked.length >= 10) break;
    const t = String(d.topicCanonical || d.topic || d.subjectCanonical || '');
    if (!seenTopics.has(t) || picked.length >= 5) {
      seenTopics.add(t);
      picked.push(d);
    }
  }
  for (const d of docs as any[]) {
    if (picked.length >= 10) break;
    if (!picked.some((p) => p.sourceId === d.sourceId)) picked.push(d);
  }

  return picked.slice(0, 10).map((q: any) => ({
    sourceId: q.sourceId,
    question: q.question,
    options: q.options || [],
    topic: q.topicCanonical || q.topic || q.subjectCanonical || 'general',
    subject: q.subjectCanonical || 'general',
  }));
}

export async function GET(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) {
    return NextResponse.json({ success: false, error: 'লগইন প্রয়োজন' }, { status: 401 });
  }

  await connectDb();
  const examId = req.nextUrl.searchParams.get('exam') || 'bcs';
  const [profile, questions] = await Promise.all([
    UserProfile.findOne({ email }).select('targetExam onboardingCompletedAt diagnosticResult reminderPreferences').lean(),
    fetchDiagnosticQuestions(examId),
  ]);

  let linkToken = (profile as any)?.reminderPreferences?.telegramLinkToken || '';
  if (!linkToken) {
    linkToken = crypto.randomBytes(12).toString('hex');
    await UserProfile.updateOne(
      { email },
      { $set: { 'reminderPreferences.telegramLinkToken': linkToken } }
    );
  }

  return NextResponse.json({
    success: true,
    onboardingCompletedAt: (profile as any)?.onboardingCompletedAt || null,
    targetExam: (profile as any)?.targetExam || getCanonicalExam('bcs').labelBn,
    diagnosticResult: (profile as any)?.diagnosticResult || null,
    reminderPreferences: (profile as any)?.reminderPreferences || {
      enabled: false,
      timeDhaka: '20:00',
      channels: { email: false, telegram: false, inApp: false },
    },
    telegramBotUsername: process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || '',
    telegramLinkToken: linkToken,
    exams: CANONICAL_EXAMS,
    questions,
  });
}

export async function POST(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) {
    return NextResponse.json({ success: false, error: 'লগইন প্রয়োজন' }, { status: 401 });
  }

  await connectDb();
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || '');

  if (action === 'select_exam') {
    const exam = getCanonicalExam(String(body.examId || 'bcs'));
    const progressExam =
      exam.id === 'bb-ad' || exam.id === 'combined-bank'
        ? 'bank'
        : exam.id === 'bcs' || exam.id === 'primary' || exam.id === 'ntrca'
          ? exam.id
          : 'general';
    await Promise.all([
      UserProfile.updateOne({ email }, { $set: { targetExam: exam.labelBn } }),
      UserProgress.updateOne(
        { userEmail: email },
        { $set: { targetExam: progressExam } },
        { upsert: true }
      ),
    ]);
    const questions = await fetchDiagnosticQuestions(exam.id);
    return NextResponse.json({ success: true, exam, questions });
  }

  if (action === 'submit_diagnostic') {
    const examId = String(body.examId || 'bcs');
    const submitted: Array<{ sourceId: string; selectedIndex: number }> = Array.isArray(body.answers)
      ? body.answers
      : [];
    const sourceIds = submitted.map((a) => a.sourceId).filter(Boolean);
    const docs = await QuestionBankItem.find({ sourceId: { $in: sourceIds }, isPublished: true }).lean();
    const byId = new Map((docs as any[]).map((d) => [d.sourceId, d]));

    const topicStats = new Map<string, { total: number; correct: number }>();
    const attemptRows: Array<{
      questionSourceId: string;
      subject?: string;
      topic?: string;
      isCorrect: boolean;
    }> = [];

    let score = 0;
    for (const ans of submitted) {
      const q: any = byId.get(ans.sourceId);
      if (!q) continue;
      const isCorrect = Number.isInteger(ans.selectedIndex) && ans.selectedIndex === q.answerIndex;
      if (isCorrect) score += 1;

      const topicKey = String(q.topicCanonical || q.topic || q.subjectCanonical || 'general');
      const cur = topicStats.get(topicKey) || { total: 0, correct: 0 };
      cur.total += 1;
      if (isCorrect) cur.correct += 1;
      topicStats.set(topicKey, cur);

      attemptRows.push({
        questionSourceId: q.sourceId,
        subject: q.subjectCanonical,
        topic: topicKey,
        isCorrect,
      });

      if (!isCorrect) {
        await addMistakeToVault({
          email,
          question: q.question,
          correctMeaning: q.correctAnswer,
          userFailedAnswer: q.options?.[ans.selectedIndex] || '',
          exam: examId,
          itemType: 'mcq',
          questionSourceId: q.sourceId,
          subject: q.subjectCanonical,
          topic: topicKey,
        });
      }
    }

    if (attemptRows.length > 0) {
      await recordAttempts(email, 'diagnostic', attemptRows);
    }

    const weakTopics = Array.from(topicStats.entries())
      .map(([topicKey, s]) => ({
        topicKey,
        labelBn: topicDisplayLabel(getPrepareTopic(topicKey), topicKey),
        accuracy: Math.round((s.correct / Math.max(1, s.total)) * 100),
      }))
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 3);

    const diagnosticResult = {
      examId,
      score,
      total: attemptRows.length,
      weakTopics,
      completedAt: new Date(),
    };

    await UserProfile.updateOne({ email }, { $set: { diagnosticResult } });
    return NextResponse.json({ success: true, diagnosticResult });
  }

  if (action === 'save_reminders') {
    const enabled = Boolean(body.enabled);
    const timeDhaka = typeof body.timeDhaka === 'string' && /^\d{2}:\d{2}$/.test(body.timeDhaka) ? body.timeDhaka : '20:00';
    const channels = {
      email: enabled && Boolean(body.channels?.email),
      telegram: enabled && Boolean(body.channels?.telegram),
      inApp: enabled && Boolean(body.channels?.inApp),
    };

    await UserProfile.updateOne(
      { email },
      {
        $set: {
          onboardingCompletedAt: new Date(),
          'reminderPreferences.enabled': enabled,
          'reminderPreferences.timeDhaka': timeDhaka,
          'reminderPreferences.channels': channels,
          'emailPreferences.studyReminders': channels.email,
        },
      }
    );

    return NextResponse.json({ success: true, onboardingCompletedAt: new Date().toISOString() });
  }

  return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
}
