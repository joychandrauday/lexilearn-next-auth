import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRightOutlined, FireOutlined, ReadOutlined, TrophyOutlined } from '@ant-design/icons';
import { connectDb } from '../../../lib/db';
import Pack from '../../../lib/models/Pack';
import QuestionBankItem from '../../../lib/models/QuestionBank';
import { toPracticeQuestion, withQuestionLabels } from '../../../lib/question-bank-view';
import { toBnDigits } from '../../../lib/bn-digits';
import PyQuestionCard from '../../../components/Today/PyQuestionCard';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  await connectDb();
  const pack = await Pack.findOne({ slug }).lean();
  if (!pack) return { title: 'প্যাক পাওয়া যায়নি' };

  const title = `${(pack as any).titleBn} | রিপিট রাডার`;
  const description =
    (pack as any).descriptionBn ||
    'বারবার আসা প্রশ্নের প্যাক — আসল পরীক্ষা ও সালের ট্যাগসহ।';
  return {
    title,
    description,
    alternates: { canonical: `https://growwithowl.com/packs/${slug}` },
    openGraph: {
      title,
      description,
      url: `https://growwithowl.com/packs/${slug}`,
      siteName: 'OwlPrep by Grow With Owl',
      locale: 'bn_BD',
      type: 'article',
      images: [
        {
          url: `https://growwithowl.com/api/og/pack/${slug}`,
          width: 1200,
          height: 630,
          alt: (pack as any).titleBn,
        },
      ],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function PackDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await connectDb();

  const pack: any = await Pack.findOne({ slug }).lean();
  if (!pack) notFound();

  const docs = await QuestionBankItem.find({
    sourceId: { $in: pack.sourceIds || [] },
    isPublished: true,
    stale: { $ne: true },
  }).lean();
  const byId = new Map((docs as any[]).map((d) => [d.sourceId, d]));
  const questions = (pack.sourceIds || [])
    .map((id: string) => byId.get(id))
    .filter(Boolean)
    .map((q: any) => toPracticeQuestion(withQuestionLabels(q)));

  const nextPack: any =
    (await Pack.findOne({ series: pack.series, number: { $gt: pack.number } })
      .sort({ number: 1 })
      .lean()) ||
    (await Pack.findOne({ series: pack.series, number: 1 }).lean());

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <section className="bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 text-white pt-8 pb-14 px-4">
        <div className="max-w-3xl mx-auto space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider bg-white/10 border border-white/20 rounded-full px-3 py-1 text-emerald-200">
              <FireOutlined /> রিপিট রাডার
            </span>
            <span className="text-[10px] font-bold text-emerald-300">
              {toBnDigits(questions.length)}টা প্রশ্ন
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black m-0 tracking-tight leading-snug">
            {pack.titleBn}
          </h1>
          <p className="text-emerald-200 text-xs sm:text-sm m-0 leading-relaxed">
            {pack.descriptionBn}
          </p>
        </div>
      </section>

      <main className="max-w-3xl mx-auto px-4 -mt-8 space-y-4 relative z-10">
        {questions.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
            <ReadOutlined className="text-3xl text-gray-300" />
            <p className="text-sm font-black text-gray-800 mt-3 mb-0">
              এই প্যাকের প্রশ্ন এখন পাওয়া যাচ্ছে না
            </p>
          </div>
        ) : (
          questions.map((q: any, i: number) => (
            <PyQuestionCard key={q.sourceId || i} question={q} index={i} />
          ))
        )}

        <section className="bg-gradient-to-r from-amber-50 to-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-black text-gray-900 m-0 flex items-center gap-1.5">
              <TrophyOutlined className="text-amber-500" /> আজকের ১০ চ্যালেঞ্জ
            </p>
            <p className="text-[11px] text-gray-600 m-0 mt-1">
              সবার জন্য একই ১০টা প্রশ্ন — স্কোর, স্ট্রিক ও লিডারবোর্ড।
            </p>
          </div>
          <Link
            href="/daily-10"
            className="text-xs font-black text-white bg-emerald-700 hover:bg-emerald-600 rounded-full px-4 py-2"
          >
            খেলো
          </Link>
        </section>

        {nextPack ? (
          <Link
            href={`/packs/${nextPack.slug}`}
            className="flex items-center justify-between gap-3 bg-white rounded-2xl border border-gray-200 p-4 hover:border-emerald-400 transition"
          >
            <span>
              <span className="block text-[10px] font-black uppercase tracking-wider text-gray-400">
                পরের প্যাক
              </span>
              <span className="block text-sm font-black text-gray-900 mt-0.5">
                {nextPack.titleBn}
              </span>
            </span>
            <ArrowRightOutlined className="text-emerald-700" />
          </Link>
        ) : null}

        <div className="pb-4 text-center">
          <Link href="/packs" className="text-xs font-bold text-emerald-800 hover:underline">
            সব প্যাক দেখো
          </Link>
        </div>
      </main>
    </div>
  );
}
