import { connectDb } from '../db';
import QuestionBankItem from '../models/QuestionBank';
import { getPrepareTopic, prepareSlugForBankCategory } from '../prepare/taxonomy';
import { getTopicLabelBn } from '../question-bank-taxonomy';
import { generateMentorCompletion } from './provider';
import { cleanJsonString } from '../ai';
import type { OwlPageContext, OwlQuizCard, OwlUserContextSnapshot } from './types';

function pickTopicTarget(
  pageContext?: OwlPageContext | null,
  userSnapshot?: OwlUserContextSnapshot | null,
  lastUserMsg?: string
): { topicKey?: string; topicLabelBn: string; subjectKey?: string; categorySlug?: string } {
  if (pageContext?.topicKey) {
    const t = getPrepareTopic(pageContext.topicKey);
    return {
      topicKey: pageContext.topicKey,
      topicLabelBn: pageContext.topicLabelBn || t?.labelBn || getTopicLabelBn(t?.canonical) || pageContext.topicKey,
      subjectKey: pageContext.subjectKey || t?.subjectKey,
      categorySlug: pageContext.categorySlug,
    };
  }

  if (userSnapshot?.weakTopics?.length) {
    const weakest = userSnapshot.weakTopics[0];
    const t = getPrepareTopic(weakest.topicKey);
    return {
      topicKey: weakest.topicKey || undefined,
      topicLabelBn: weakest.labelBn || t?.labelBn || 'বিসিএস ও ব্যাংক প্রস্তুতি',
      subjectKey: t?.subjectKey,
    };
  }

  return {
    topicLabelBn: lastUserMsg?.slice(0, 80) || 'বিসিএস ও ব্যাংক প্রিলিমিনারি',
  };
}

/**
 * Generate a 1-tap interactive mini-quiz card grounded in QuestionBank first,
 * falling back to an AI-authored BCS/Bank MCQ if no matching DB question is found.
 */
export async function generateContextMiniQuiz(params: {
  examFocus?: string;
  pageContext?: OwlPageContext | null;
  userSnapshot?: OwlUserContextSnapshot | null;
  lastUserMessage?: string;
}): Promise<OwlQuizCard> {
  const { examFocus, pageContext, userSnapshot, lastUserMessage } = params;
  const target = pickTopicTarget(pageContext, userSnapshot, lastUserMessage);

  // 1. Try verified QuestionBankItem first when a topicKey is available
  try {
    await connectDb();
    const filter: any = {
      isPublished: true,
      cancelled: false,
      answerIndex: { $gte: 0, $lte: 3 },
      options: { $size: 4 },
    };

    if (target.topicKey) {
      const tMeta = getPrepareTopic(target.topicKey);
      if (tMeta?.canonical) {
        filter.topicCanonical = tMeta.canonical;
      }
    } else if (pageContext?.subjectKey) {
      filter.subject = pageContext.subjectKey;
    }

    if (Object.keys(filter).length > 4) {
      const candidates = await QuestionBankItem.aggregate([
        { $match: filter },
        { $sample: { size: 1 } },
      ]);
      const q = candidates?.[0];
      if (q && Array.isArray(q.options) && q.options.length >= 4) {
        const cat = prepareSlugForBankCategory(q.category);
        return {
          id: `quiz-${Date.now()}`,
          sourceId: q.sourceId || String(q._id),
          question: q.question,
          options: q.options.slice(0, 4),
          correctIndex: Number(q.answerIndex),
          explanationBn:
            q.explanationBn || q.explanation || `সঠিক উত্তর: ${q.options[q.answerIndex]}`,
          trapNote: q.mnemonic || undefined,
          topicKey: target.topicKey || null,
          topicLabelBn: q.topicLabelBn || target.topicLabelBn,
          examTag: q.isPractice
            ? 'অনুশীলনী প্রশ্ন'
            : q.exam
              ? `${q.exam}${q.year ? ` (${q.year})` : ''}`
              : cat?.toUpperCase() || null,
        };
      }
    }
  } catch (err) {
    console.warn('QuestionBank lookup failed for mini-quiz, using AI generator:', err);
  }

  // 2. AI-generated tricky exam-pattern MCQ
  const prompt = `Create 1 high-yield, exam-tricky 4-option MCQ for Bangladeshi competitive exams (${examFocus || 'BCS Preliminary / Bangladesh Bank AD'}).
Topic/Context: ${target.topicLabelBn}
${pageContext?.entity?.title ? `Item focus: ${pageContext.entity.title}` : ''}
${lastUserMessage ? `Recent query: ${lastUserMessage.slice(0, 200)}` : ''}

Output strictly valid JSON without emojis:
{
  "question": "Clear MCQ question stem in Bengali or English as appropriate",
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "correctIndex": 0,
  "explanationBn": "Concise 2-3 sentence Bengali explanation why the correct answer is right and others are traps",
  "trapNote": "1-line exam trap or mnemonic in Bengali"
}`;

  const res = await generateMentorCompletion({
    messages: [
      {
        role: 'system',
        content: 'You are an expert Bangladeshi BCS & Bank exam question setter. Return strictly valid JSON, zero emojis.',
      },
      { role: 'user', content: prompt },
    ],
    jsonMode: true,
    temperature: 0.4,
    maxTokens: 700,
    timeoutMs: 12000,
  });

  if (res?.text) {
    try {
      const parsed = JSON.parse(cleanJsonString(res.text));
      if (
        parsed?.question &&
        Array.isArray(parsed.options) &&
        parsed.options.length >= 4 &&
        Number.isInteger(parsed.correctIndex) &&
        parsed.correctIndex >= 0 &&
        parsed.correctIndex < 4
      ) {
        return {
          id: `quiz-${Date.now()}`,
          sourceId: null,
          question: String(parsed.question),
          options: parsed.options.slice(0, 4).map(String),
          correctIndex: parsed.correctIndex,
          explanationBn: String(parsed.explanationBn || ''),
          trapNote: parsed.trapNote ? String(parsed.trapNote) : undefined,
          topicKey: target.topicKey || null,
          topicLabelBn: target.topicLabelBn,
          examTag: `${examFocus || 'BCS'} প্র্যাকটিস কুইজ`,
        };
      }
    } catch {
      // fall through to curated fallback
    }
  }

  // 3. Deterministic offline fallback quiz
  return {
    id: `quiz-${Date.now()}`,
    sourceId: null,
    question: 'বাংলাদেশ সংবিধানের কোন অনুচ্ছেদে "আইনের দৃষ্টিতে সমতা" নিশ্চিত করা হয়েছে?',
    options: ['অনুচ্ছেদ ২৬', 'অনুচ্ছেদ ২৭', 'অনুচ্ছেদ ২৮', 'অনুচ্ছেদ ৩১'],
    correctIndex: 1,
    explanationBn:
      'সংবিধানের ২৭ নং অনুচ্ছেদে বলা হয়েছে, সকল নাগরিক আইনের দৃষ্টিতে সমান এবং আইনের সমান আশ্রয় লাভের অধিকারী। ২৮ নং অনুচ্ছেদ ধর্ম/বর্ণ/লিঙ্গভিত্তিক বৈষম্য নিষিদ্ধ করে।',
    trapNote: '২৭ ও ২৮ নম্বর অনুচ্ছেদ প্রায়ই বিসিএস পরীক্ষায় গুলিয়ে ফেলা হয় — ২৭ হলো আইনের সমতা, ২৮ হলো বৈষম্যহীনতা।',
    topicKey: target.topicKey || null,
    topicLabelBn: 'বাংলাদেশ সংবিধান',
    examTag: 'বিসিএস প্রিলি রিভিশন',
  };
}
