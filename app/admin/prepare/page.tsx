import Link from 'next/link';
import { auth } from '../../../lib/auth';
import {
  SEED_BLUEPRINTS,
  validateAllSeedBlueprints,
  formatLastCheckedBn,
  getCategory,
  getTrack,
} from '../../../lib/prepare/blueprints';
import {
  getBlueprintForTrack,
  getCategoryStats,
  getPublishableCount,
  getCategoryTopics,
} from '../../../lib/prepare/queries';
import { PREPARE_TOPICS } from '../../../lib/prepare/taxonomy';
import { connectDb } from '../../../lib/db';
import QuestionBankItem from '../../../lib/models/QuestionBank';
import { publishableFilter } from '../../../lib/prepare/queries';
import { toBnDigits } from '../../../lib/bn-digits';

export const dynamic = 'force-dynamic';

/**
 * Admin preview for Phase 0: blueprints + frequency table.
 * Login required (existing /admin has no proxy guard, so check server-side here).
 */
export default async function AdminPreparePage() {
  const session = await auth().catch(() => null);
  if (!session?.user?.email) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-3">
        <h1 className="text-lg font-black text-slate-900 m-0">এই পেজটি দেখতে লগইন করুন</h1>
        <p className="text-sm text-slate-600 m-0">ব্লুপ্রিন্ট ও ফ্রিকোয়েন্সি প্রিভিউ শুধু অ্যাডমিনের জন্য।</p>
        <Link href="/login?callbackUrl=/admin/prepare" className="inline-block text-sm font-bold text-[#0F766E] hover:underline">
          লগইন করুন
        </Link>
      </div>
    );
  }

  const validationErrors = validateAllSeedBlueprints();
  const totalPublishable = await getPublishableCount().catch(() => 0);

  const trackSlugs = [...new Set(SEED_BLUEPRINTS.map((b) => b.trackSlug))];
  const blueprintRows = await Promise.all(
    trackSlugs.map(async (trackSlug) => {
      const { blueprint, fromDb } = await getBlueprintForTrack(trackSlug).catch(() => ({ blueprint: null, fromDb: false }));
      return { trackSlug, blueprint, fromDb };
    })
  );

  const catSlugs = ['bank', 'bcs', 'ntrca', 'primary', 'govt'];
  const freqRows = await Promise.all(
    catSlugs.map(async (slug) => {
      const [stats, topics] = await Promise.all([
        getCategoryStats(slug).catch(() => ({ pyCount: 0, totalPapers: 0 })),
        getCategoryTopics(slug).catch(() => []),
      ]);
      const top = [...topics].sort((a, b) => b.frequencyScore - a.frequencyScore).slice(0, 5);
      return { slug, stats, topicsCount: topics.length, top };
    })
  );

  const lowConfidenceNote = 'লো-কনফিডেন্স ট্যাগ human-review ছাড়া ওই টপিকের নোট প্রকাশ হবে না — সম্পাদনা প্যানেলের "লো-কনফিডেন্স রিভিউ" ট্যাব থেকে যাচাই করো।';

  // Editorial coverage: confidence review + explanation backfill progress.
  let lowTotal = 0;
  let lowReviewed = 0;
  let missingExplanation = 0;
  try {
    await connectDb();
    [lowTotal, lowReviewed, missingExplanation] = await Promise.all([
      QuestionBankItem.countDocuments({ confidence: 'low' }),
      QuestionBankItem.countDocuments({ confidence: 'low', confidenceReviewedAt: { $type: 'date' } }),
      QuestionBankItem.countDocuments(
        publishableFilter({
          $or: [
            { explanationBn: { $in: [null, ''] }, explanation: { $in: [null, ''] } },
            { explanationBn: { $exists: false }, explanation: { $in: [null, ''] } },
          ],
        })
      ),
    ]);
  } catch {
    /* keep zeros; page still renders honestly */
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <header>
        <h1 className="m-0 text-2xl font-black text-slate-900">Prepare Phase 0 — Admin Preview</h1>
        <p className="m-0 mt-1 text-sm text-slate-600">
          প্রকাশযোগ্য প্রশ্ন (canonical count): <strong>{toBnDigits(totalPublishable)}টা</strong> · ট্যাক্সোনোমি:{' '}
          {toBnDigits(PREPARE_TOPICS.length)}টি টপিক · লগইন: {session.user.email}
        </p>
        <p className="m-0 mt-1 text-xs text-slate-400">{lowConfidenceNote}</p>
        <p className="m-0 mt-1 text-xs text-slate-500">
          লো-কনফিডেন্স যাচাই হয়েছে <strong>{toBnDigits(lowReviewed)} / {toBnDigits(lowTotal)}টা</strong> · ব্যাখ্যা বাকি আছে প্রকাশযোগ্য
          প্রশ্নের মধ্যে <strong>{toBnDigits(missingExplanation)}টা</strong> (সম্পাদনা প্যানেলের "ব্যাখ্যা পূরণ" ট্যাব থেকে পূরণ করো)।
        </p>
        <p className="m-0 mt-2">
          <Link href="/admin/prepare/editorial" className="text-sm font-bold text-[#0F766E] hover:underline">
            নোট ও প্রশ্ন সম্পাদনা খুলুন →
          </Link>
        </p>
      </header>

      <section className="bg-white border border-slate-200 rounded-2xl p-5">
        <h2 className="m-0 text-base font-black text-slate-900">ব্লুপ্রিন্ট যাচাই</h2>
        {validationErrors.length === 0 ? (
          <p className="m-0 mt-2 text-sm font-bold text-[#0F766E]">
            সব ব্লুপ্রিন্ট ঠিক আছে — বিষয়ের নম্বর/প্রশ্নের যোগফল মিলে গেছে, প্রতিটিতে সূত্র ও শেষ যাচাইয়ের তারিখ আছে।
          </p>
        ) : (
          <ul className="m-0 mt-2 pl-5 text-sm text-rose-700 font-bold space-y-1">
            {validationErrors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] text-slate-400 border-b border-slate-200">
                <th className="py-2 pr-3 font-bold">ট্র্যাক</th>
                <th className="py-2 pr-3 font-bold">সংস্করণ</th>
                <th className="py-2 pr-3 font-bold">মোট নম্বর/প্রশ্ন</th>
                <th className="py-2 pr-3 font-bold">সময় · নেগেটিভ</th>
                <th className="py-2 pr-3 font-bold">সূত্র</th>
                <th className="py-2 pr-3 font-bold">শেষ যাচাই</th>
                <th className="py-2 font-bold">উৎস</th>
              </tr>
            </thead>
            <tbody>
              {blueprintRows.map(({ trackSlug, blueprint, fromDb }) => (
                <tr key={trackSlug} className="border-b border-slate-100">
                  <td className="py-2 pr-3 font-bold text-slate-800">
                    {getTrack(trackSlug)?.labelBn || trackSlug}
                    <span className="block text-[11px] font-normal text-slate-400">
                      {getCategory(blueprint?.categorySlug || '')?.labelBn} · {trackSlug}
                    </span>
                  </td>
                  <td className="py-2 pr-3">{blueprint ? `v${toBnDigits(blueprint.version)}` : '—'}</td>
                  <td className="py-2 pr-3">
                    {blueprint ? `${toBnDigits(blueprint.totalMarks)} / ${toBnDigits(blueprint.totalQuestions)}` : 'নেই'}
                  </td>
                  <td className="py-2 pr-3">
                    {blueprint
                      ? `${toBnDigits(blueprint.durationMinutes)} মিনিট · −${toBnDigits(String(blueprint.negativeMark))}`
                      : '—'}
                  </td>
                  <td className="py-2 pr-3 max-w-[220px]">
                    {blueprint ? (
                      <a href={blueprint.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[#0F766E] font-bold hover:underline break-words">
                        {blueprint.sourceName}
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-2 pr-3">{blueprint ? formatLastCheckedBn(blueprint.lastCheckedAt) : '—'}</td>
                  <td className="py-2">{fromDb ? 'DB' : 'seed-data'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl p-5">
        <h2 className="m-0 text-base font-black text-slate-900">ফ্রিকোয়েন্সি রিকনসিলিয়েশন (CategoryTopic)</h2>
        <p className="m-0 mt-1 text-xs text-slate-400">
          DB-তে CategoryTopic না থাকলে লাইভ গণনা দেখানো হচ্ছে — <code>node scripts/compute-category-topics.mjs</code> চালালে টেবিল ভরবে।
        </p>
        <div className="mt-4 space-y-5">
          {freqRows.map(({ slug, stats, topicsCount, top }) => (
            <div key={slug}>
              <h3 className="m-0 text-sm font-black text-slate-900">
                {getCategory(slug)?.labelBn} — {toBnDigits(stats.pyCount)}টা প্রকাশযোগ্য প্রশ্ন · {toBnDigits(stats.totalPapers)}টা
                পেপার · {toBnDigits(topicsCount)}টি টপিক
              </h3>
              {top.length ? (
                <ul className="m-0 mt-1.5 pl-5 text-sm text-slate-700 space-y-0.5">
                  {top.map((t) => (
                    <li key={t.topicKey}>
                      <span className="font-bold">{t.topicKey}</span> — score {toBnDigits(t.frequencyScore)} · {toBnDigits(t.questionCount)}টা
                      প্রশ্ন · {toBnDigits(t.papersContaining)}টা পেপারে
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="m-0 mt-1 text-xs text-slate-400">কোনো টপিক গণনা হয়নি।</p>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
