import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { unstable_cache } from 'next/cache';
import { connectDb } from '../../../lib/db';
import QuestionBankItem from '../../../lib/models/QuestionBank';
import { publishableFilter } from '../../../lib/prepare/queries';
import { buildPaperSlug, formatPaperTitleBn } from '../../../lib/prepare/paper-slug';
import { prepareSlugForBankCategory } from '../../../lib/prepare/taxonomy';
import { toBnDigits } from '../../../lib/bn-digits';
import JsonLd from '../../../components/seo/JsonLd';
import { buildBreadcrumbSchema, buildFaqSchema, buildItemListSchema } from '../../../lib/seo/schema';
import Footer from '../../../components/Footer';
import PaperPracticeSection from '../../../components/papers/PaperPracticeSection';

export const revalidate = 3600;

const loadPaperBySlug = unstable_cache(
  async (slug: string) => {
    await connectDb();
    const groups = await QuestionBankItem.aggregate([
      {
        $match: publishableFilter({
          isPractice: { $ne: true },
          exam: { $exists: true, $ne: '' },
        }),
      },
      {
        $group: {
          _id: { exam: '$exam', year: '$year', category: '$category' },
        },
      },
    ]);

    const matchedExams: Array<{ exam: string; year: number | null; category: string | null }> = [];
    for (const g of groups as any[]) {
      const exam = String(g._id?.exam || '').trim();
      const year = typeof g._id?.year === 'number' ? g._id.year : null;
      if (!exam) continue;
      if (buildPaperSlug(exam, year) === slug) {
        matchedExams.push({ exam, year, category: g._id?.category || null });
      }
    }
    if (matchedExams.length === 0) return null;

    const first = matchedExams[0];
    const questions = await QuestionBankItem.find(
      publishableFilter({
        isPractice: { $ne: true },
        exam: first.exam,
        ...(first.year ? { year: first.year } : {}),
      })
    )
      .select('sourceId question options correctAnswer explanation explanationBn subjectCanonical topicCanonical exam year category')
      .limit(200)
      .lean();

    return {
      slug,
      exam: first.exam,
      year: first.year,
      category: first.category,
      questions: questions as any[],
    };
  },
  ['paper-detail-v1'],
  { revalidate: 3600 }
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const paper = await loadPaperBySlug(decoded).catch(() => null);
  if (!paper) return { title: 'বিগত বছরের প্রশ্নপত্র' };

  const title = formatPaperTitleBn(paper.exam, paper.year);
  return {
    title: `${title} — প্রশ্নপত্র, উত্তর ও ব্যাখ্যা`,
    description: `${title}-এর যাচাই করা ${toBnDigits(paper.questions.length)}টি বিগত বছরের প্রশ্ন, সঠিক উত্তর ও ব্যাখ্যা।`,
    alternates: {
    canonical: `https://growwithowl.com/papers/${encodeURIComponent(decoded)}`,
    languages: { 'bn-BD': `https://growwithowl.com/papers/${encodeURIComponent(decoded)}`, bn: `https://growwithowl.com/papers/${encodeURIComponent(decoded)}` },
  },
  };
}

export default async function PaperDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const paper = await loadPaperBySlug(decoded).catch(() => null);
  if (!paper || paper.questions.length === 0) notFound();

  const title = formatPaperTitleBn(paper.exam, paper.year);
  const prepareSlug = prepareSlugForBankCategory(paper.category) || 'bcs';

  const breadcrumb = buildBreadcrumbSchema([
    { name: 'হোম', url: '/' },
    { name: 'বিগত বছরের প্রশ্নপত্র', url: '/papers' },
    { name: title, url: `/papers/${encodeURIComponent(decoded)}` },
  ]);
  const itemList = buildItemListSchema({
    name: title,
    url: `/papers/${encodeURIComponent(decoded)}`,
    items: paper.questions.slice(0, 30).map((q, idx) => ({
      name: `${toBnDigits(idx + 1)}. ${(q.question || '').slice(0, 90)}`,
      url: `/papers/${encodeURIComponent(decoded)}#q-${idx + 1}`,
    })),
  });
  const faqs = [
    {
      question: `${title} প্রশ্নপত্রের উত্তর কীভাবে যাচাই করা হয়েছে?`,
      answer: 'প্রতিটি প্রশ্ন দুইটি নির্ভরযোগ্য সূত্রের সাথে মিলিয়ে (cross-checked) প্রকাশ করা হয়েছে; বাতিল হওয়া প্রশ্ন বাদ দেওয়া হয়েছে।',
    },
    {
      question: `${title}-এর মতো আসল পরীক্ষার মক টেস্ট কোথায় দেব?`,
      answer: `OwlPrep-এর প্রস্তুতি সেকশনে গিয়ে সময় ও নেগেটিভ মার্কিংসহ ফুল মক টেস্ট দিতে পারবেন।`,
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1A2E2A]">
      <JsonLd data={[breadcrumb, itemList, buildFaqSchema(faqs)]} />
      <main className="max-w-4xl mx-auto px-4 py-8 sm:py-10 space-y-6">
        <nav aria-label="ব্রেডক্রাম্ব" className="text-xs font-bold text-[#1A2E2A]/60">
          <Link href="/" className="hover:text-[#0B5A54]">হোম</Link>
          <span className="mx-1.5">›</span>
          <Link href="/papers" className="hover:text-[#0B5A54]">প্রশ্নপত্র</Link>
          <span className="mx-1.5">›</span>
          <span>{title}</span>
        </nav>

        <header className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/60 p-5 sm:p-6 space-y-2">
          <h1 className="text-xl sm:text-2xl font-black text-[#1A2E2A] m-0">
            {title} — প্রশ্ন ও সমাধান
          </h1>
          <p className="text-xs sm:text-sm text-[#1A2E2A]/75 m-0">
            মোট {toBnDigits(paper.questions.length)}টি যাচাই করা প্রশ্ন। প্রতিটি প্রশ্নের উত্তর ও সংক্ষিপ্ত ব্যাখ্যা নিচে দেওয়া আছে।
          </p>
          <div className="pt-2 flex flex-wrap gap-2">
            <Link
              href={`/prepare/${prepareSlug}`}
              className="inline-flex items-center px-3.5 py-2 rounded-xl bg-[#0B5A54] text-white text-xs font-bold no-underline"
            >
              সিলেবাস ও টপিক দেখুন →
            </Link>
            <Link
              href={`/prepare/${prepareSlug}/mock`}
              className="inline-flex items-center px-3.5 py-2 rounded-xl bg-white border border-[#C5A880] text-[#1A2E2A] text-xs font-bold no-underline"
            >
              ফুল মক টেস্ট
            </Link>
          </div>
        </header>

        <PaperPracticeSection
          questions={paper.questions.map((q) => ({
            sourceId: String(q.sourceId || ''),
            question: String(q.question || ''),
            options: Array.isArray(q.options) ? q.options : [],
            correctAnswer: String(q.correctAnswer || ''),
            explanation: q.explanation,
            explanationBn: q.explanationBn,
            subjectCanonical: q.subjectCanonical,
            topicCanonical: q.topicCanonical,
          }))}
          examSlug={prepareSlug}
          title={title}
        />

        <section className="space-y-4">
          <h2 className="text-lg font-black text-[#1A2E2A] m-0">
            প্রশ্নাবলি ({toBnDigits(paper.questions.length)}টি)
          </h2>
          {paper.questions.map((q, idx) => (
            <article
              key={q.sourceId || idx}
              id={`q-${idx + 1}`}
              className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-2.5"
            >
              <h3 className="text-sm sm:text-base font-bold text-[#1A2E2A] m-0 leading-relaxed">
                {toBnDigits(idx + 1)}. {q.question}
              </h3>
              {Array.isArray(q.options) && q.options.length > 0 && (
                <ul className="list-none p-0 m-0 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs sm:text-sm">
                  {q.options.map((opt: string, oi: number) => {
                    const isAns = opt === q.correctAnswer;
                    return (
                      <li
                        key={oi}
                        className={`px-3 py-1.5 rounded-lg border ${
                          isAns
                            ? 'bg-emerald-50 border-emerald-300 font-bold text-emerald-900'
                            : 'bg-[#FAF8F3] border-stone-200 text-[#1A2E2A]/85'
                        }`}
                      >
                        {opt}
                      </li>
                    );
                  })}
                </ul>
              )}
              {(q.explanationBn || q.explanation) && (
                <p className="text-xs text-[#1A2E2A]/75 m-0 pt-1 leading-relaxed">
                  <strong>ব্যাখ্যা:</strong> {q.explanationBn || q.explanation}
                </p>
              )}
            </article>
          ))}
        </section>

        <section className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/50 p-5 space-y-3">
          <h2 className="text-base font-black text-[#1A2E2A] m-0">সাধারণ জিজ্ঞাসা</h2>
          {faqs.map((f) => (
            <div key={f.question}>
              <h3 className="text-sm font-bold text-[#0B5A54] m-0">{f.question}</h3>
              <p className="text-xs sm:text-sm text-[#1A2E2A]/80 m-0 mt-0.5">{f.answer}</p>
            </div>
          ))}
        </section>
      </main>
      <Footer />
    </div>
  );
}
