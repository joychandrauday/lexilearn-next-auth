import Link from 'next/link';
import { auth } from '../../../../lib/auth';
import EditorialPanel from '../../../../components/prepare/EditorialPanel';

export const dynamic = 'force-dynamic';

/** Editorial workspace (Phase 5): topic notes, practice-question queue, explanation backfill. */
export default async function EditorialPage() {
  const session = await auth().catch(() => null);
  if (!session?.user?.email) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-3">
        <h1 className="text-lg font-black text-slate-900 m-0">এই পেজটি দেখতে লগইন করুন</h1>
        <p className="text-sm text-slate-600 m-0">সম্পাদনা প্যানেল শুধু সম্পাদকদের জন্য।</p>
        <Link href="/login?callbackUrl=/admin/prepare/editorial" className="inline-block text-sm font-bold text-[#0F766E] hover:underline">
          লগইন করুন
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-5">
      <header>
        <p className="m-0 text-xs font-bold text-slate-400">
          <Link href="/admin/prepare" className="hover:text-[#0F766E]">Prepare admin</Link> › সম্পাদনা
        </p>
        <h1 className="m-0 mt-1 text-2xl font-black text-slate-900">নোট ও প্রশ্ন সম্পাদনা</h1>
        <p className="m-0 mt-1 text-sm text-slate-600 leading-relaxed max-w-2xl">
          লেখার ক্রম বৈশ্বিক ফ্রিকোয়েন্সি অনুযায়ী। ড্রাফট সবার কাছে যায় না; প্রকাশিত নোট টপিক হাবে দেখা যাবে।
          অনুশীলনী প্রশ্ন ব্যাখ্যা ও রিভিউ ছাড়া প্রকাশ হবে না, আর তাতে কখনো exam tag যুক্ত হবে না।
        </p>
      </header>
      <EditorialPanel />
    </div>
  );
}
