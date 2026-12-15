/**
 * CategoryTopic frequency computation (pure, shared by the seed script's
 * logic and live fallbacks).
 *
 * Honest numbers only: every count derives from publishable bank questions
 * (cross-checked, non-cancelled, non-stale). Formula:
 *   frequencyScore = avgPerPaper*2 + coverage*10
 *                    + min(repeatGroups, 20)*0.25 + recencyShare*2
 * where coverage = papersContaining/totalPapers and recencyShare is the
 * share of the topic's questions from the latest 5 years of the category.
 * Priority is assigned by percentile rank within category+subject:
 * top 25% "সবচেয়ে বেশি আসে", next 40% "নিয়মিত আসে", rest "মাঝে মাঝে আসে".
 */

export interface FrequencyInputRow {
  categorySlug: string;
  subjectKey: string;
  topicKey: string;
  exam: string;
  year: number | null;
  repeatGroupId: string | null;
}

export interface CategoryTopicComputed {
  categorySlug: string;
  subjectKey: string;
  topicKey: string;
  questionCount: number;
  papersContaining: number;
  totalPapers: number;
  avgPerPaper: number;
  repeatCount: number;
  frequencyScore: number;
  priority: 'high' | 'regular' | 'occasional';
}

function paperKey(r: FrequencyInputRow): string {
  return `${r.exam}|${r.year ?? '?'}`;
}

export function computeCategoryTopics(rows: FrequencyInputRow[]): CategoryTopicComputed[] {
  const byCategory = new Map<string, FrequencyInputRow[]>();
  for (const r of rows) {
    if (!byCategory.has(r.categorySlug)) byCategory.set(r.categorySlug, []);
    byCategory.get(r.categorySlug)!.push(r);
  }

  const out: CategoryTopicComputed[] = [];

  for (const [categorySlug, catRows] of byCategory) {
    const totalPapers = new Set(catRows.map(paperKey)).size || 1;
    const maxYear = Math.max(0, ...catRows.map((r) => r.year || 0));

    // Repeat groups with at least 2 publishable occurrences in this category.
    const groupSizes = new Map<string, number>();
    for (const r of catRows) {
      if (r.repeatGroupId) groupSizes.set(r.repeatGroupId, (groupSizes.get(r.repeatGroupId) || 0) + 1);
    }
    const repeatedGroups = new Set(
      [...groupSizes.entries()].filter(([, n]) => n >= 2).map(([g]) => g)
    );

    const byTopic = new Map<string, FrequencyInputRow[]>();
    for (const r of catRows) {
      const id = `${r.subjectKey}\n${r.topicKey}`;
      if (!byTopic.has(id)) byTopic.set(id, []);
      byTopic.get(id)!.push(r);
    }

    const computed: CategoryTopicComputed[] = [];
    for (const topicRows of byTopic.values()) {
      const first = topicRows[0];
      const papersContaining = new Set(topicRows.map(paperKey)).size;
      const coverage = papersContaining / totalPapers;
      const avgPerPaper = topicRows.length / totalPapers;
      const repeatCount = new Set(
        topicRows.map((r) => r.repeatGroupId).filter((g): g is string => !!g && repeatedGroups.has(g))
      ).size;
      const recent = topicRows.filter((r) => (r.year || 0) >= maxYear - 4).length;
      const recencyShare = topicRows.length ? recent / topicRows.length : 0;
      const frequencyScore =
        Math.round((avgPerPaper * 2 + coverage * 10 + Math.min(repeatCount, 20) * 0.25 + recencyShare * 2) * 100) / 100;
      computed.push({
        categorySlug,
        subjectKey: first.subjectKey,
        topicKey: first.topicKey,
        questionCount: topicRows.length,
        papersContaining,
        totalPapers,
        avgPerPaper: Math.round(avgPerPaper * 100) / 100,
        repeatCount,
        frequencyScore,
        priority: 'occasional',
      });
    }

    // Priority by percentile within subject.
    const bySubject = new Map<string, CategoryTopicComputed[]>();
    for (const c of computed) {
      if (!bySubject.has(c.subjectKey)) bySubject.set(c.subjectKey, []);
      bySubject.get(c.subjectKey)!.push(c);
    }
    for (const list of bySubject.values()) {
      const sorted = [...list].sort((a, b) => b.frequencyScore - a.frequencyScore);
      sorted.forEach((c, i) => {
        const pct = sorted.length <= 1 ? 1 : i / sorted.length;
        c.priority = pct < 0.25 ? 'high' : pct < 0.65 ? 'regular' : 'occasional';
      });
    }

    out.push(...computed);
  }

  return out.sort(
    (a, b) =>
      a.categorySlug.localeCompare(b.categorySlug) ||
      b.frequencyScore - a.frequencyScore ||
      b.questionCount - a.questionCount
  );
}
