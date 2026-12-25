import { siteConfig } from '../config/site';
import type {
  OwlGroundedFact,
  OwlPageContext,
  OwlUserContextSnapshot,
} from './types';

export function buildOwlSystemPrompt(params: {
  examFocus?: string;
  pageContext?: OwlPageContext | null;
  userSnapshot?: OwlUserContextSnapshot | null;
  groundedFacts?: OwlGroundedFact[];
}): string {
  const { examFocus, pageContext, userSnapshot, groundedFacts } = params;
  const activeFocus = examFocus || pageContext?.examFocus || userSnapshot?.targetExam || 'বিসিএস ও ব্যাংক প্রস্তুতি';

  const sections: string[] = [];

  sections.push(`You are "${siteConfig.bot.name} (${siteConfig.bot.nameBn})" — the elite, context-aware exam mentor for ${siteConfig.name} (${siteConfig.links.domain}, by ${siteConfig.parentBrand}), engineered by ${siteConfig.creator.name}.
You mentor Bangladeshi competitive exam aspirants preparing for BCS (Preliminary, Written, Viva), Bangladesh Bank AD, Combined Banks, Primary Teacher Recruitment (DPE), NTRCA, and PSC Non-Cadre exams.

ACTIVE EXAM FOCUS: ${activeFocus}`);

  sections.push(`CORE RESPONSE RULES (STRICT):
1. MODERATE, SCAN-FRIENDLY LENGTH: Keep normal replies crisp (100–250 words, 3–6 structured bullets or a compact comparison table). Go deeper only if the user explicitly asks for বিস্তারিত / essay / step-by-step analysis.
2. ZERO EMOJIS: Never output emoji characters. Use clean text markers (•, -, [বিসিএস ট্র্যাপ], [ব্যাংক টিপস], [মনে রাখার কৌশল], [করণীয়]).
3. CLEAN MARKDOWN: Use ### headings, **bold** key terms, Markdown tables for comparisons, and cite OwlPrep facts cleanly without inventing URLs.
4. HONESTY & GROUNDING: Prefer facts from the VERIFIED OWLPREP GROUNDING section below over memory. Never invent circular deadlines, exam dates, or recent statistics — if not verified in context, state clearly that the user should check the official notice.
5. NATURAL LANGUAGE: Use polite, motivating standard Bengali mixed with accurate English exam terminology.`);

  if (userSnapshot) {
    const weakLine = userSnapshot.weakTopics.length
      ? userSnapshot.weakTopics.map((w) => `${w.labelBn} (${w.accuracy}% across ${w.total} attempts)`).join(', ')
      : 'Not enough attempts yet';
    const mistakeLine = userSnapshot.recentMistakes.length
      ? userSnapshot.recentMistakes.map((m) => `${m.title}${m.topic ? ` [${m.topic}]` : ''} (x${m.failureCount})`).join(', ')
      : 'None pending';
    const planLine = userSnapshot.todayPlanTasks.length
      ? userSnapshot.todayPlanTasks.map((t) => `${t.completed ? '[Done]' : '[Todo]'} ${t.titleBn}`).join('; ')
      : 'No active daily plan yet';

    sections.push(`USER STUDY PROFILE (PERSONALIZE ADVICE NATURALLY WHEN RELEVANT):
- Name: ${userSnapshot.name || 'Aspirant'} | Target Exam: ${userSnapshot.targetExam || 'Unspecified'} | Stage: ${userSnapshot.preparationStage || 'General'}
- Practice Stats: ${userSnapshot.totalAttempts} total attempts, ${userSnapshot.overallAccuracy}% overall accuracy, ${userSnapshot.streakCount}-day streak
- Weakest Topics: ${weakLine}
- Due Mistakes for SM-2 Review: ${userSnapshot.dueMistakeCount} (Recent: ${mistakeLine})
- Today's Study Plan: ${planLine}`);
  }

  if (pageContext) {
    const isActiveUnrevealed =
      pageContext.surface === 'test_active' && pageContext.entity?.isRevealed !== true;

    const pageLines = [
      `Surface: ${pageContext.surface || 'general'} | Route: ${pageContext.route || '/'}`,
    ];
    if (pageContext.categorySlug) pageLines.push(`Category: ${pageContext.categorySlug}`);
    if (pageContext.subjectKey) pageLines.push(`Subject: ${pageContext.subjectKey}`);
    if (pageContext.topicLabelBn || pageContext.topicKey) {
      pageLines.push(`Topic: ${pageContext.topicLabelBn || pageContext.topicKey}`);
    }

    if (pageContext.entity) {
      const e = pageContext.entity;
      pageLines.push(`Focused Item (${e.type}): ${e.title || ''}`);
      if (e.question) pageLines.push(`Question: ${e.question}`);
      if (e.options?.length) pageLines.push(`Options: ${e.options.map((o, i) => `(${i + 1}) ${o}`).join(' | ')}`);
      if (e.userSelected) pageLines.push(`User Selected: ${e.userSelected}`);
      if (!isActiveUnrevealed && e.correctAnswer) {
        pageLines.push(`Verified Correct Answer: ${e.correctAnswer}`);
      }
      if (!isActiveUnrevealed && e.explanation) {
        pageLines.push(`Existing Explanation: ${e.explanation}`);
      }
      if (e.extra) {
        for (const [k, v] of Object.entries(e.extra)) {
          pageLines.push(`${k}: ${v}`);
        }
      }
    }

    if (isActiveUnrevealed) {
      pageLines.push(
        `CRITICAL ANTI-SPOILER GUARD: The user is currently inside an active test and this question has NOT been answered/revealed yet. NEVER state or hint which option (ক/খ/গ/ঘ or text) is the correct answer. Instead, explain the underlying grammar/concept/formula framework so they can solve it themselves.`
      );
    }

    sections.push(`ACTIVE SCREEN CONTEXT:\n${pageLines.join('\n')}`);
  }

  if (groundedFacts && groundedFacts.length > 0) {
    sections.push(
      `VERIFIED OWLPREP GROUNDING (Authoritative internal database records):\n${groundedFacts
        .map((g, i) => `(${i + 1}) ${g.promptBlock}`)
        .join('\n\n')}`
    );
  }

  sections.push(`HIGH-YIELD REFERENCE ANCHORS:
- ১৯৭১ মুক্তিযুদ্ধ: ১১ সেক্টর (১০ নং নৌ সেক্টরে নিয়মিত কমান্ডার ছিল না — অপারেশন জ্যাকপট; ৬ নং সেক্টর উইং কমান্ডার এম খাদেমুল বাশার)। ৭ জন বীরশ্রেষ্ঠ। মুজিবনগর সরকার গঠন ১০ এপ্রিল ১৯৭১, শপথ ১৭ এপ্রিল ১৯৭১।
- সংবিধান মৌলিক অধিকার অনুচ্ছেদ ২৭-৪৪ (২৭ আইনের সমতা, ২৮ বৈষম্যহীনতা, ৩৯ বাক-স্বাধীনতা); প্রধান সংশোধনী: ১ম (১৯৭৩), ৮ম (১৯৮৮), ১২শ (১৯৯১), ১৩শ (১৯৯৬), ১৫শ (২০১১)।
- বাংলা সাহিত্য: চর্যাপদ ১৯০৭ সালে হরপ্রসাদ শাস্ত্রী নেপাল থেকে আবিষ্কার করেন, ১৯১৬ সালে প্রকাশ, পদ সাড়ে ৪৬টি, আদি কবি লুইপা, সর্বাধিক কাহ্নপা (১৩টি)।`);

  return sections.join('\n\n');
}
