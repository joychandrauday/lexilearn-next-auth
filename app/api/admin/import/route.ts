import { NextRequest, NextResponse } from 'next/server';
import { parseExamQuestionsWithAI } from '../../../../lib/ai';
import { connectDb } from '../../../../lib/db';
import Word from '../../../../lib/models/Word';
import { requireAdminSession } from '../../../../lib/admin/session';

interface ParsedQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  exam?: string;
  topic?: string;
}

/** Save parsed questions as vocabulary entries (same rules as before). */
async function saveParsedQuestions(parsedQuestions: ParsedQuestion[], exam: string, userEmail: string) {
  await connectDb();
  let savedCount = 0;
  for (const q of parsedQuestions) {
    // Smart word extraction from question (e.g., 'Competent', "Benevolent", synonym of X)
    let candidateWord = '';
    const quoteMatch = q.question.match(/['"“]([a-zA-Z\s\-]{2,30})['"”]/);
    if (quoteMatch) {
      candidateWord = quoteMatch[1].trim().toLowerCase();
    } else {
      const patternMatch = q.question.match(/(?:synonym|antonym|meaning|definition|spelling)\s+of\s+([a-zA-Z\-]+)/i);
      if (patternMatch) {
        candidateWord = patternMatch[1].trim().toLowerCase();
      }
    }

    if (candidateWord && candidateWord.length > 2) {
      const examTag = exam.toUpperCase();
      const existing = await Word.findOne({ word: candidateWord });
      if (existing) {
        const currentTags = existing.examTags || [];
        const newTags = currentTags.includes(examTag) ? currentTags : [...currentTags, examTag];
        await Word.findByIdAndUpdate(existing._id, {
          $set: { examTags: newTags },
          $inc: { frequencyCount: 1, savedCount: 1, verificationScore: 2 },
        });
        savedCount += 1;
      } else {
        await Word.create({
          userEmail,
          word: candidateWord,
          meaning: q.correctAnswer,
          bangla: q.explanation || q.correctAnswer,
          exam: exam.toLowerCase(),
          examTags: [examTag],
          intensity: 'medium',
          savedBy: [userEmail],
          savedCount: 1,
          frequencyCount: 1,
          verificationScore: 85,
          verificationStatus: 'verified',
        });
        savedCount += 1;
      }
    }
  }
  return savedCount;
}

export async function POST(req: NextRequest) {
  const denied = await requireAdminSession();
  if (denied) return denied;

  try {
    const body = await req.json();
    const { rawText, questions, exam = 'bcs', saveDirectly = false, userEmail = 'admin@lexilearn.com' } = body;

    if (!rawText?.trim() && !Array.isArray(questions)) {
      return NextResponse.json({ error: 'কাঁচা টেক্সট (rawText) প্রদান করুন' }, { status: 400 });
    }

    // Saving an already-parsed batch must not call the AI a second time.
    let parsedQuestions: ParsedQuestion[] = Array.isArray(questions) ? questions : [];
    if (!parsedQuestions.length) {
      parsedQuestions = await parseExamQuestionsWithAI(String(rawText), exam);
    }

    if (parsedQuestions.length === 0) {
      return NextResponse.json({
        success: false,
        message: 'AI প্রশ্নগুলো পার্স করতে পারেনি। অনুগ্রহ করে টেক্সটের ফরম্যাট চেক করুন বা API কী যাচাই করুন।',
        questions: [],
      });
    }

    const savedCount = saveDirectly
      ? await saveParsedQuestions(parsedQuestions, exam, userEmail)
      : 0;

    return NextResponse.json({
      success: true,
      count: parsedQuestions.length,
      savedCount,
      questions: parsedQuestions,
    });
  } catch (error: any) {
    console.error('POST /api/admin/import error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
